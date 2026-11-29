import type { Block, SiteModel, SitePage } from "../../../shared/siteModel";
import { type BlockCtx, type ImageValue, type RenderCtx, isSafeImageSrc, sectionIdFor } from "./context";
import { renderGallery, renderGalleryHtml } from "./gallery";
import { renderContact } from "./contact";
import { renderCta } from "./cta";
import { renderFaq } from "./faq";
import { renderFeatures } from "./features";
import { renderHero } from "./hero";
import { renderScrollStory } from "./scrollStory";
import { renderStats } from "./stats";
import { renderSteps } from "./steps";
import { renderTestimonials } from "./testimonials";
import { renderTextMedia } from "./textMedia";

export function hasLeadingHero(page: SitePage): boolean {
  return page.blocks[0]?.type === "hero";
}

const TONAL: ReadonlySet<string> = new Set(["features", "textMedia", "steps", "faq", "testimonials"]);

/** Hintergrundrhythmus: tonale Blöcke wechseln hell/getönt; Hero, dunkle Bänder und Galerie setzen den Takt zurück. */
export function toneSequence(blocks: readonly Block[], isHome = false): Array<"plain" | "tint"> {
  let flip = false;
  return blocks.map((b, i) => {
    if (b.type === "stats") {
      // Kennzahlen sind ein dunkles Band; direkt nach einem dunklen Block (Story, Startseiten-Hero) hell, damit kein Dunkel-Block entsteht.
      const prev = blocks[i - 1]?.type;
      flip = false;
      return prev === "scrollStory" || prev === "stats" || (isHome && i === 1 && prev === "hero") ? "tint" : "plain";
    }
    if (!TONAL.has(b.type)) {
      flip = false;
      return "plain";
    }
    const t = flip ? "tint" : "plain";
    flip = !flip;
    return t;
  });
}

/** Alle im Modell verwendeten Inhaltsbilder (ohne Logo), Startseite zuerst, ohne Duplikate. */
export function collectModelImages(model: SiteModel): ImageValue[] {
  const seen = new Set<string>();
  const out: ImageValue[] = [];
  const add = (i: ImageValue | undefined) => {
    if (i && isSafeImageSrc(i.src) && !seen.has(i.src)) {
      seen.add(i.src);
      out.push(i);
    }
  };
  const pages = [...model.pages].sort((a, b) => (a.slug === "" ? -1 : b.slug === "" ? 1 : 0));
  for (const p of pages) {
    for (const b of p.blocks) {
      if (b.type === "hero" || b.type === "textMedia") add(b.image);
      else if (b.type === "scrollStory") b.scenes.forEach((s) => add(s.image));
      else if (b.type === "gallery") b.images.forEach(add);
    }
  }
  return out;
}

/** Bilder für die automatische Galerie der Startseite (leer = keine Galerie). Mindestens 3, höchstens 8. */
export function autoGalleryImages(model: SiteModel, page: SitePage): ImageValue[] {
  if (page.slug !== "" || page.blocks.some((b) => b.type === "gallery")) return [];
  const all = collectModelImages(model);
  const hero = page.blocks[0]?.type === "hero" ? (page.blocks[0] as Extract<Block, { type: "hero" }>).image?.src : undefined;
  const withoutHero = all.filter((i) => i.src !== hero);
  const pick = withoutHero.length >= 3 ? withoutHero : all;
  return pick.length >= 3 ? pick.slice(0, 8) : [];
}

export function renderBlock(block: Block, ctx: RenderCtx, index: number, tone: "plain" | "tint" = "plain"): string {
  const bctx: BlockCtx = {
    ...ctx,
    index,
    sectionId: sectionIdFor(ctx.page, index),
    headingId: `h-${index + 1}`,
    isLeadingHero: index === 0 && block.type === "hero",
    tone,
  };
  switch (block.type) {
    case "hero":
      return renderHero(block, bctx);
    case "features":
      return renderFeatures(block, bctx);
    case "textMedia":
      return renderTextMedia(block, bctx);
    case "steps":
      return renderSteps(block, bctx);
    case "faq":
      return renderFaq(block, bctx);
    case "cta":
      return renderCta(block, bctx);
    case "contact":
      return renderContact(block, bctx);
    case "stats":
      return renderStats(block, bctx);
    case "testimonials":
      return renderTestimonials(block, bctx);
    case "scrollStory":
      return renderScrollStory(block, bctx);
    case "gallery":
      return renderGallery(block, bctx);
    default: {
      const exhaustive: never = block;
      throw new Error(`Unbekannter Block-Typ: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function renderBlocks(ctx: RenderCtx): string {
  const blocks = ctx.page.blocks;
  const tones = toneSequence(blocks, ctx.page.slug === "");
  const html = blocks.map((b, i) => renderBlock(b, ctx, i, tones[i]));
  const auto = autoGalleryImages(ctx.model, ctx.page);
  if (auto.length > 0) {
    // Vor dem letzten CTA (sonst am Ende). Als HTML eingefügt, damit die Anker-IDs der Modell-Blöcke stabil bleiben.
    let at = blocks.length;
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (blocks[i].type === "cta") {
        at = i;
        break;
      }
    }
    html.splice(at, 0, renderGalleryHtml(auto, "galerie", "h-galerie"));
  }
  return html.join("\n");
}
