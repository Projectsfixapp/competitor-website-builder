import { describe, expect, it } from "vitest";
import type { Block, SiteModel } from "../../shared/siteModel";
import { siteModelSchema } from "../../shared/siteModel";
import { GRID_COLUMNS, gridClass, gridRows, gridSpans } from "./blocks/grid";
import { autoGalleryImages, toneSequence } from "./blocks";
import { compileSite, validateStructure } from "./compiler";
import { normalizeModel, type GenerateSiteInput } from "./contentGenerator";
import { ensureHomeFaq, ensureHomeHeroImage, ensureHomeScrollStory, questionHeadings } from "./enhance";
import { elektroModel } from "./fixtures/elektro";
import { GEIL_IMAGE_URLS, geilstekerzeModel, geilstekerzeModelRaw } from "./fixtures/geilstekerze";
import { RODLOFF_IMAGE_URLS, rodloffModel, rodloffModelRaw } from "./fixtures/rodloff";
import { SITE_JS } from "./js";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const html = (m: SiteModel, path = "index.html") => {
  const f = compileSite(m).files.find((x) => x.path === path);
  if (!f) throw new Error(path);
  return f.content;
};
const css = (m: SiteModel) => compileSite(m).files.find((x) => x.path === "assets/site.css")!.content;
const stripScripts = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, "");

describe("Raster ohne verwaiste Einzelkarten", () => {
  it("jede Reihe füllt das 12er-Raster exakt, für 1 bis 9 Karten", () => {
    for (let n = 1; n <= 9; n++) {
      const spans = gridSpans(n);
      expect(spans, `n=${n}`).toHaveLength(n);
      for (const row of gridRows(n)) expect(row.reduce((a, b) => a + b, 0), `n=${n}`).toBe(GRID_COLUMNS);
    }
  });

  it("keine Einzelkarte in der letzten Reihe, außer bei genau einer Karte", () => {
    for (let n = 2; n <= 9; n++) {
      const rows = gridRows(n);
      expect(rows[rows.length - 1].length, `n=${n}`).toBeGreaterThan(1);
    }
  });

  it("konkrete Muster: 4 → 2×2, 5 → 3+2, 6 → 3×2, 7 → 4+3", () => {
    expect(gridRows(4).map((r) => r.length)).toEqual([2, 2]);
    expect(gridRows(5).map((r) => r.length)).toEqual([3, 2]);
    expect(gridRows(6).map((r) => r.length)).toEqual([3, 3]);
    expect(gridRows(7).map((r) => r.length)).toEqual([4, 3]);
  });

  it("HTML und CSS nutzen dieselbe Logik (Klasse je Anzahl, Span-Regeln im CSS)", () => {
    expect(gridClass(5)).toBe("grid grid--n5");
    expect(html(rodloffModel)).toContain('class="grid grid--n5 grid--cards"');
    const c = css(rodloffModel);
    expect(c).toContain(".grid--n5>:is(:nth-child(1),:nth-child(2),:nth-child(3)){grid-column:span 4}");
    expect(c).toContain(".grid--n5>:is(:nth-child(4),:nth-child(5)){grid-column:span 6}");
  });

  it("Tablet: ungerade Anzahl bekommt vollbreites letztes Element", () => {
    expect(css(rodloffModel)).toContain(".grid>:last-child:nth-child(odd){grid-column:1/-1}");
  });
});

describe("Skip-Link", () => {
  const c = css(elektroModel);
  const rule = (sel: string) => {
    const m = new RegExp(`${sel.replace(/[.:()]/g, "\\$&")}\\{([^}]*)\\}`).exec(c);
    return m ? m[1] : "";
  };
  it("ist ohne Fokus unsichtbar (visibility:hidden, aus dem Viewport, nicht klickbar)", () => {
    const base = rule(".skip-link");
    expect(base).toContain("visibility:hidden");
    expect(base).toContain("opacity:0");
    expect(base).toContain("translateY(-300%)");
    expect(base).toContain("pointer-events:none");
  });
  it("wird nur bei :focus bzw. :focus-visible sichtbar", () => {
    const focus = rule(".skip-link:focus,.skip-link:focus-visible");
    expect(focus).toContain("visibility:visible");
    expect(focus).toContain("opacity:1");
    expect(c.match(/\.skip-link[^{]*\{[^}]*visibility:visible/g)?.length).toBe(1);
  });
});

describe("Scroll-Story-Absicherung", () => {
  it("Startseite ohne Story: aus steps erzeugt, Texte 1:1, Block ersetzt an gleicher Stelle", () => {
    const home = rodloffModelRaw.pages[0];
    expect(home.blocks.some((b) => b.type === "scrollStory")).toBe(false);
    const r = ensureHomeScrollStory(rodloffModelRaw, RODLOFF_IMAGE_URLS);
    const homeAfter = r.model.pages[0];
    const story = homeAfter.blocks.find((b) => b.type === "scrollStory") as Extract<Block, { type: "scrollStory" }>;
    const steps = home.blocks.find((b) => b.type === "steps") as Extract<Block, { type: "steps" }>;
    expect(story.scenes.length).toBe(steps.items.length);
    expect(story.scenes.length).toBeGreaterThanOrEqual(3);
    expect(story.scenes.length).toBeLessThanOrEqual(4);
    story.scenes.forEach((s, i) => {
      expect(s.title).toBe(steps.items[i].title);
      expect(s.text).toBe(steps.items[i].text);
    });
    expect(homeAfter.blocks.findIndex((b) => b.type === "scrollStory")).toBe(home.blocks.findIndex((b) => b.type === "steps"));
    expect(homeAfter.blocks.some((b) => b.type === "steps")).toBe(false);
    expect(r.note).toMatch(/steps-Block/);
    expect(siteModelSchema.safeParse(r.model).success).toBe(true);
  });

  it("ohne steps: erster features-Block mit 3 bis 6 Einträgen wird zur Story", () => {
    const r = ensureHomeScrollStory(geilstekerzeModelRaw, GEIL_IMAGE_URLS);
    const story = r.model.pages[0].blocks.find((b) => b.type === "scrollStory") as Extract<Block, { type: "scrollStory" }>;
    expect(story.heading).toBe("Was macht unsere Kerzen besonders?");
    expect(story.scenes.map((s) => s.title)).toEqual(["Handgegossen", "Veganes Bio-Sojawachs", "Spruch oder eigener Text", "30 Tage Geld zurück"]);
    expect(r.model.pages[0].blocks.filter((b) => b.type === "features")).toHaveLength(1);
  });

  it("Bilder stammen nur aus der erlaubten Liste; unter 2 verschiedenen Bildern gibt es keine Szenenbilder", () => {
    const r = ensureHomeScrollStory(rodloffModelRaw, RODLOFF_IMAGE_URLS);
    const story = r.model.pages[0].blocks.find((b) => b.type === "scrollStory") as Extract<Block, { type: "scrollStory" }>;
    for (const s of story.scenes) if (s.image) expect(RODLOFF_IMAGE_URLS).toContain(s.image.src);
    // Hero-/Textbild der Startseite werden nur genutzt, wenn nichts anderes frei ist
    expect(story.scenes[0].image?.src).not.toBe(rodloffModelRaw.pages[0].blocks[0].type === "hero" ? (rodloffModelRaw.pages[0].blocks[0] as { image?: { src: string } }).image?.src : "");
    const one = ensureHomeScrollStory(rodloffModelRaw, [RODLOFF_IMAGE_URLS[0]]);
    const s1 = one.model.pages[0].blocks.find((b) => b.type === "scrollStory") as Extract<Block, { type: "scrollStory" }>;
    expect(s1.scenes.every((s) => !s.image)).toBe(true);
  });

  it("vorhandene Story bleibt unangetastet; fehlt jede Quelle, wird nichts erfunden", () => {
    const keep = ensureHomeScrollStory(elektroModel, []);
    expect(keep.model).toBe(elektroModel);
    expect(keep.note).toBeNull();
    const m = clone(rodloffModelRaw);
    m.pages[0].blocks = m.pages[0].blocks.filter((b) => b.type !== "steps" && b.type !== "features");
    const r = ensureHomeScrollStory(m, RODLOFF_IMAGE_URLS);
    expect(r.model.pages[0].blocks.some((b) => b.type === "scrollStory")).toBe(false);
    expect(r.note).toMatch(/ohne Scroll-Story/);
  });

  it("normalizeModel (Generator-Nachlauf) setzt die Story ein und protokolliert es", () => {
    const input = { ownSiteUrl: null, ownSite: null, insights: null, brand: { name: "x", colors: rodloffModelRaw.brand.colors }, imageUrls: RODLOFF_IMAGE_URLS } as GenerateSiteInput;
    const { model, notes } = normalizeModel(clone(rodloffModelRaw), input);
    expect(model.pages[0].blocks.some((b) => b.type === "scrollStory")).toBe(true);
    expect(notes.join("\n")).toMatch(/Scroll-Story fehlte/);
    expect(notes.join("\n")).toMatch(/H1 länger als 60 Zeichen/);
    expect(validateStructure(model)).toEqual([]);
  });

  it("Hero ohne Bild bekommt das erste Kundenbild", () => {
    const m = clone(rodloffModelRaw);
    (m.pages[0].blocks[0] as { image?: unknown }).image = undefined;
    const r = ensureHomeHeroImage(m, RODLOFF_IMAGE_URLS);
    expect((r.model.pages[0].blocks[0] as { image?: { src: string } }).image?.src).toBe(RODLOFF_IMAGE_URLS[0]);
  });

  it("gerenderte Story enthält alle Szenentexte als HTML", () => {
    const h = html(rodloffModel);
    for (const t of ["Schaden schildern", "Ursache analysieren", "Verfahren festlegen", "Gezielt abdichten"]) expect(h).toContain(`<h3 class="story__title">${t}</h3>`);
  });
});

describe("Hero-Varianten", () => {
  it("Startseite immersiv (Bild eager, Verlauf), Unterseite split", () => {
    const h = html(rodloffModel);
    expect(h).toContain("hero--immersive hero--img");
    expect(h).toMatch(/<img class="hero__bgimg"[^>]*loading="eager"/);
    expect(h).toContain("hero__shade");
    const sub = html(rodloffModel, "horizontalsperre/index.html");
    expect(sub).toContain("hero--split");
    expect(sub).not.toContain("hero--immersive");
  });

  it("Startseite ohne Bild: Markenverlauf statt Bild", () => {
    const m = clone(rodloffModel);
    (m.pages[0].blocks[0] as { image?: unknown }).image = undefined;
    const h = html(m);
    expect(h).toContain("hero--plain");
    expect(h).toContain("hero__bg--brand");
  });

  it("lange H1 bekommt Begrenzungsklassen, genau eine H1 je Seite", () => {
    expect(html(rodloffModel)).toContain("hero--long");
    for (const m of [rodloffModel, geilstekerzeModel]) {
      for (const f of compileSite(m).files.filter((x) => x.path.endsWith("index.html"))) {
        expect((stripScripts(f.content).match(/<h1[\s>]/g) ?? []).length, f.path).toBe(1);
      }
    }
  });
});

describe("Galerie", () => {
  it("automatisch auf der Startseite aus den verwendeten Bildern, vor dem letzten CTA, ohne Logo und Duplikate", () => {
    const imgs = autoGalleryImages(rodloffModel, rodloffModel.pages[0]);
    expect(imgs.length).toBeGreaterThanOrEqual(3);
    expect(imgs.length).toBeLessThanOrEqual(8);
    expect(new Set(imgs.map((i) => i.src)).size).toBe(imgs.length);
    expect(imgs.some((i) => i.src === rodloffModel.brand.logo?.src)).toBe(false);
    const h = html(rodloffModel);
    expect(h).toContain('id="galerie"');
    expect(h.indexOf('id="galerie"')).toBeLessThan(h.indexOf('class="section cta"'));
    const gal = /<section class="gallery"[\s\S]*?<\/section>/.exec(h)![0];
    expect(gal).toContain('loading="lazy"');
    expect(gal).toContain('decoding="async"');
    expect(gal).toMatch(/width="1200" height="800"/);
    expect(html(rodloffModel, "kellerabdichtung/index.html")).not.toContain('id="galerie"');
  });

  it("keine Galerie bei weniger als drei Bildern; explizit gesetzter gallery-Block verhindert die automatische", () => {
    const m = clone(rodloffModel);
    for (const p of m.pages) for (const b of p.blocks) if (b.type === "hero" || b.type === "textMedia") b.image = undefined;
    for (const p of m.pages) for (const b of p.blocks) if (b.type === "scrollStory") b.scenes.forEach((s) => (s.image = undefined));
    expect(html(m)).not.toContain('data-gallery');
    const g = clone(rodloffModel);
    const imgs = autoGalleryImages(g, g.pages[0]);
    g.pages[0].blocks.splice(g.pages[0].blocks.length - 1, 0, { type: "gallery", heading: "Einblicke", images: imgs.slice(0, 3) });
    const h = html(g);
    expect(h.match(/data-gallery(?!-)/g)).toHaveLength(1);
    expect(h).toContain("Einblicke");
  });

  it("escaped Alt-Texte; unsichere Bildquellen werden abgelehnt", () => {
    const g = clone(rodloffModel);
    const imgs = autoGalleryImages(g, g.pages[0]).slice(0, 3).map((i) => ({ ...i, alt: '"><script>alert(1)</script>' }));
    g.pages[0].blocks.splice(1, 0, { type: "gallery", images: imgs });
    expect(stripScripts(html(g))).not.toContain("<script>alert(1)");
    expect(html(g)).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    const bad = clone(g);
    (bad.pages[0].blocks[1] as { images: Array<{ src: string }> }).images[0].src = "javascript:alert(1)";
    expect(() => compileSite(bad)).toThrow();
  });

  it("Vertrag: Modelle ohne gallery-Block validieren weiter, Version bleibt 1", () => {
    expect(siteModelSchema.safeParse(elektroModel).success).toBe(true);
    expect(elektroModel.version).toBe(1);
  });
});

describe("Rhythmus, Kennzahlen, Logo", () => {
  it("tonale Blöcke wechseln hell/getönt, dunkle Blöcke setzen zurück", () => {
    const b = (type: string) => ({ type }) as unknown as Block;
    expect(toneSequence([b("hero"), b("features"), b("textMedia"), b("faq")])).toEqual(["plain", "plain", "tint", "plain"]);
    expect(toneSequence([b("features"), b("scrollStory"), b("features")])).toEqual(["plain", "plain", "plain"]);
    expect(toneSequence([b("hero"), b("scrollStory"), b("stats")], false)).toEqual(["plain", "plain", "tint"]);
  });

  it("stats: Wert bleibt exakt als Text, Zähler nur per data-Attribut; reduced-motion = JS zählt nicht", () => {
    const h = html(geilstekerzeModel);
    expect(h).toContain('<span class="stat__value" data-count>80 Stunden</span>');
    expect(h).toContain('<span class="stat__value" data-count>100 %</span>');
    expect(SITE_JS).toContain("cnt.length&&!reduce.matches");
    expect(SITE_JS).toContain("el.textContent=k<1?m[1]+v+m[3]:orig");
    expect(SITE_JS).not.toMatch(/localStorage|document\.cookie/);
  });

  it("Parallax, Galerie-Drift und Zähler nur bei erlaubter Bewegung (CSS und JS)", () => {
    const c = css(rodloffModel);
    const idx = c.indexOf("html.js [data-parallax] img{");
    expect(idx).toBeGreaterThan(-1);
    expect(c.lastIndexOf("@media (prefers-reduced-motion:no-preference)", idx)).toBeGreaterThan(c.lastIndexOf("}\n", idx - 2) - 400);
    const g = c.indexOf(".gallery--live .gallery__track{");
    expect(c.slice(c.lastIndexOf("@media", g), g)).toContain("no-preference");
    expect(SITE_JS).toContain("!reduce.matches&&(par.length||gals.length||prog||bgfx||hero)");
    expect(SITE_JS).toContain('"tabindex","0"');
  });

  it("Logo: Header 52 px (schrumpft beim Scrollen), Footer mit Logo auf hellem Chip", () => {
    const c = css(rodloffModel);
    expect(c).toContain(".brand__logo{height:52px");
    expect(c).toContain(".is-scrolled .brand__logo{height:42px}");
    expect(c).toContain(".footer__logo{display:inline-block");
    const h = html(rodloffModel);
    expect(h).toContain('<span class="footer__logo"><img class="footer__logoimg"');
  });

  it("Fixtures: Linkprüfung der Struktur grün, deterministisch", () => {
    for (const m of [rodloffModel, geilstekerzeModel]) {
      expect(validateStructure(m)).toEqual([]);
      expect(compileSite(m).buildHash).toBe(compileSite(clone(m)).buildHash);
    }
  });
});

describe("Startseite: FAQ, Fragen-Überschriften, Textumfang (SEO/GEO)", () => {
  const ldTypes = (h: string) =>
    Array.from(h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).flatMap((m) => {
      const j = JSON.parse(m[1]);
      return (Array.isArray(j["@graph"]) ? j["@graph"] : [j]).map((n: { "@type": string }) => n["@type"]);
    });

  it("fehlende Start-FAQ wird aus der FAQ-Seite übernommen (4-6 Fragen, Wortlaut unverändert, vor dem letzten CTA)", () => {
    const m = clone(rodloffModel);
    m.pages[0].blocks = m.pages[0].blocks.filter((b) => b.type !== "faq");
    const r = ensureHomeFaq(m);
    const blocks = r.model.pages[0].blocks;
    const faq = blocks.find((b) => b.type === "faq") as Extract<Block, { type: "faq" }>;
    expect(faq.items.length).toBeGreaterThanOrEqual(4);
    expect(faq.items.length).toBeLessThanOrEqual(6);
    const src = (m.pages.find((p) => p.kind === "faq")!.blocks[0] as Extract<Block, { type: "faq" }>).items;
    faq.items.forEach((it, i) => expect(it).toEqual({ question: src[i].question, answer: src[i].answer }));
    expect(blocks.findIndex((b) => b.type === "faq")).toBe(blocks.length - 2);
    expect(blocks[blocks.length - 1].type).toBe("cta");
    expect(r.note).toMatch(/FAQ fehlte/);
    expect(validateStructure(r.model)).toEqual([]);
  });

  it("vorhandene Start-FAQ bleibt; ohne Quelle wird nichts erfunden", () => {
    const keep = ensureHomeFaq(rodloffModel);
    expect(keep.model).toBe(rodloffModel);
    const m = clone(rodloffModelRaw);
    m.pages = m.pages.map((p) => ({ ...p, blocks: p.blocks.filter((b) => b.type !== "faq") })).filter((p) => p.blocks.length > 0);
    const r = ensureHomeFaq(m);
    expect(r.model.pages[0].blocks.some((b) => b.type === "faq")).toBe(false);
  });

  it("normalizeModel setzt die Start-FAQ ein", () => {
    const input = { ownSiteUrl: null, ownSite: null, insights: null, brand: { name: "x", colors: rodloffModelRaw.brand.colors }, imageUrls: RODLOFF_IMAGE_URLS } as GenerateSiteInput;
    const { model, notes } = normalizeModel(clone(rodloffModelRaw), input);
    expect(model.pages[0].blocks.some((b) => b.type === "faq")).toBe(true);
    expect(notes.join(" ")).toMatch(/FAQ fehlte/);
  });

  for (const [name, m] of [["rodloff", rodloffModel], ["geilstekerze", geilstekerzeModel]] as const) {
    it(`${name}: Startseite hat sichtbare FAQ (4-6) und FAQPage-JSON-LD`, () => {
      const h = html(m);
      const n = (h.match(/<details class="faq__item"/g) ?? []).length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(6);
      expect(ldTypes(h)).toContain("FAQPage");
    });

    it(`${name}: mindestens 3 H2 der Startseite sind Nutzerfragen`, () => {
      expect(questionHeadings(m).length).toBeGreaterThanOrEqual(3);
      const h2 = Array.from(stripScripts(html(m)).matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)).map((x) => x[1]);
      expect(h2.filter((t) => t.trim().endsWith("?")).length).toBeGreaterThanOrEqual(3);
    });

    it(`${name}: Startseite hat mindestens 150 Wörter sichtbaren Text im Roh-HTML`, () => {
      const body = /<main[\s\S]*?<\/main>/.exec(stripScripts(html(m)))![0].replace(/<style[\s\S]*?<\/style>/g, "");
      const words = body.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").split(/\s+/).filter((w) => /\p{L}|\d/u.test(w));
      expect(words.length).toBeGreaterThanOrEqual(150);
    });
  }
});
