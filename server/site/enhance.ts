/**
 * Deterministische Absicherung im Nachlauf der Inhaltsgenerierung (nichts wird erfunden):
 * Fehlt auf der Startseite eine Scroll-Story, entsteht sie aus vorhandenem Text (steps, sonst features)
 * und den vorhandenen Kundenbildern. Die Texte werden 1:1 übernommen; nur die Darstellung ändert sich.
 */
import type { Block, SiteModel } from "../../shared/siteModel";
import { isSafeImageSrc } from "./blocks/context";

type Scene = Extract<Block, { type: "scrollStory" }>["scenes"][number];
type Img = NonNullable<Scene["image"]>;

function imageIndex(model: SiteModel): Map<string, Img> {
  const idx = new Map<string, Img>();
  const add = (i: Img | undefined) => {
    if (i && !idx.has(i.src)) idx.set(i.src, i);
  };
  for (const p of model.pages) {
    for (const b of p.blocks) {
      if (b.type === "hero" || b.type === "textMedia") add(b.image);
      else if (b.type === "scrollStory") b.scenes.forEach((s) => add(s.image));
      else if (b.type === "gallery") b.images.forEach(add);
    }
  }
  return idx;
}

/** Wählt für `count` Szenen Bilder: unbenutzte der Startseite zuerst, dann der Rest. Weniger als 2 verschiedene → keine Bilder. */
export function pickStoryImages(model: SiteModel, imageUrls: string[], count: number): Array<Img | undefined> {
  const home = model.pages.find((p) => p.slug === "");
  const usedOnHome = new Set<string>();
  for (const b of home?.blocks ?? []) {
    if ((b.type === "hero" || b.type === "textMedia") && b.image) usedOnHome.add(b.image.src);
  }
  const known = imageIndex(model);
  const urls = Array.from(new Set(imageUrls.filter((u) => isSafeImageSrc(u))));
  if (urls.length < 2) return Array.from({ length: count }, () => undefined);
  const ordered = [...urls.filter((u) => !usedOnHome.has(u)), ...urls.filter((u) => usedOnHome.has(u))];
  return Array.from({ length: count }, (_, i) => {
    const src = ordered[i % ordered.length];
    const k = known.get(src);
    return { src, alt: k?.alt ?? "", width: k?.width ?? null, height: k?.height ?? null };
  });
}

export interface StoryResult {
  model: SiteModel;
  /** Protokollzeile, wenn eine Story erzeugt wurde. */
  note: string | null;
}

/** Startseite MUSS eine scrollStory haben; sonst aus steps (2–6 Einträge) bzw. dem ersten features-Block (3–6) ableiten. */
export function ensureHomeScrollStory(model: SiteModel, imageUrls: string[]): StoryResult {
  const homeIdx = model.pages.findIndex((p) => p.slug === "");
  if (homeIdx < 0) return { model, note: null };
  const home = model.pages[homeIdx];
  if (home.blocks.some((b) => b.type === "scrollStory")) return { model, note: null };

  let at = home.blocks.findIndex((b) => b.type === "steps" && b.items.length >= 2 && b.items.length <= 6);
  let source: "steps" | "features" = "steps";
  if (at < 0) {
    at = home.blocks.findIndex((b) => b.type === "features" && b.items.length >= 3 && b.items.length <= 6);
    source = "features";
  }
  if (at < 0) return { model, note: "Startseite ohne Scroll-Story: weder steps noch features als Quelle vorhanden" };

  const src = home.blocks[at] as Extract<Block, { type: "steps" | "features" }>;
  const images = pickStoryImages(model, imageUrls, src.items.length);
  const story: Block = {
    type: "scrollStory",
    heading: src.heading.trim() || home.navLabel,
    scenes: src.items.map((it, i) => ({ title: it.title, text: it.text, ...(images[i] ? { image: images[i] } : {}) })),
  };
  const blocks = home.blocks.map((b, i) => (i === at ? story : b));
  const pages = model.pages.map((p, i) => (i === homeIdx ? { ...home, blocks } : p));
  return { model: { ...model, pages }, note: `Startseite: Scroll-Story fehlte, aus ${source}-Block ${at} erzeugt (${src.items.length} Szenen)` };
}

/** Startseiten-Hero ohne Bild bekommt das erste verfügbare Kundenbild (immersive Variante lebt vom Bild). */
export function ensureHomeHeroImage(model: SiteModel, imageUrls: string[]): StoryResult {
  const homeIdx = model.pages.findIndex((p) => p.slug === "");
  const home = model.pages[homeIdx];
  const hero = home?.blocks[0];
  if (!home || !hero || hero.type !== "hero" || hero.image) return { model, note: null };
  const src = imageUrls.find((u) => isSafeImageSrc(u));
  if (!src) return { model, note: null };
  const known = imageIndex(model).get(src);
  const image = { src, alt: known?.alt ?? "", width: known?.width ?? null, height: known?.height ?? null };
  const blocks = home.blocks.map((b, i) => (i === 0 ? { ...hero, image } : b));
  const pages = model.pages.map((p, i) => (i === homeIdx ? { ...home, blocks } : p));
  return { model: { ...model, pages }, note: "Startseiten-Hero ohne Bild: erstes verfügbares Kundenbild gesetzt" };
}

type FaqItem = Extract<Block, { type: "faq" }>["items"][number];

/** Startseite braucht eine sichtbare FAQ (FAQPage-JSON-LD entsteht im Compiler nur aus sichtbaren Fragen). */
export const HOME_FAQ_MIN = 4;
export const HOME_FAQ_MAX = 6;

/**
 * Fehlt auf der Startseite ein faq-Block, werden die ersten 4-6 Fragen der FAQ-Seite übernommen (Wortlaut unverändert).
 * Reichen diese nicht, kommen Fragen aus FAQ-Blöcken anderer Seiten dazu. Weniger als 2 Fragen: nichts wird erzeugt.
 * Eingefügt wird vor dem letzten CTA (sonst am Ende).
 */
export function ensureHomeFaq(model: SiteModel): StoryResult {
  const homeIdx = model.pages.findIndex((p) => p.slug === "");
  if (homeIdx < 0) return { model, note: null };
  const home = model.pages[homeIdx];
  if (home.blocks.some((b) => b.type === "faq")) return { model, note: null };
  if (home.blocks.length >= 14) return { model, note: "Startseite ohne FAQ: Block-Limit erreicht" };

  const ordered = [...model.pages.filter((p) => p.kind === "faq"), ...model.pages.filter((p) => p.kind !== "faq" && p.slug !== "")];
  const seen = new Set<string>();
  const items: FaqItem[] = [];
  let heading = "";
  for (const p of ordered) {
    for (const b of p.blocks) {
      if (b.type !== "faq") continue;
      if (!heading && p.kind === "faq") heading = b.heading;
      for (const it of b.items) {
        const key = it.question.trim().toLowerCase();
        if (!seen.has(key) && items.length < HOME_FAQ_MAX) {
          seen.add(key);
          items.push({ question: it.question, answer: it.answer });
        }
      }
    }
  }
  if (items.length < 2) return { model, note: "Startseite ohne FAQ: zu wenige vorhandene Fragen als Quelle" };

  const faq: Block = { type: "faq", heading: heading || "Häufige Fragen", items };
  let at = home.blocks.length;
  for (let i = home.blocks.length - 1; i >= 0; i--) {
    if (home.blocks[i].type === "cta") {
      at = i;
      break;
    }
  }
  const blocks = [...home.blocks.slice(0, at), faq, ...home.blocks.slice(at)];
  const pages = model.pages.map((p, i) => (i === homeIdx ? { ...home, blocks } : p));
  const short = items.length < HOME_FAQ_MIN ? ` (nur ${items.length} Fragen vorhanden, Ziel ${HOME_FAQ_MIN}-${HOME_FAQ_MAX})` : "";
  return { model: { ...model, pages }, note: `Startseite: FAQ fehlte, ${items.length} Fragen aus vorhandenen FAQ-Inhalten übernommen${short}` };
}

/** Überschriften der Startseite (ohne Hero/H1), die als Nutzerfrage formuliert sind (enden auf Fragezeichen). */
export function questionHeadings(model: SiteModel): string[] {
  const home = model.pages.find((p) => p.slug === "");
  const out: string[] = [];
  for (const b of home?.blocks ?? []) {
    if (b.type === "hero") continue;
    const h = "heading" in b ? (b.heading ?? "") : "";
    if (h.trim().endsWith("?")) out.push(h.trim());
  }
  return out;
}
