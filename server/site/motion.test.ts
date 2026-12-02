import { describe, expect, it } from "vitest";
import type { SiteModel } from "../../shared/siteModel";
import { splitWords } from "./blocks/hero";
import { compileSite } from "./compiler";
import { elektroModel } from "./fixtures/elektro";
import { geilstekerzeModel } from "./fixtures/geilstekerze";
import { rodloffModel } from "./fixtures/rodloff";
import { icon } from "./icons";
import { SITE_JS } from "./js";
import { detectMotif, motifSvg } from "./motif";

const file = (m: SiteModel, p: string) => compileSite(m).files.find((f) => f.path === p)!.content;
const textOf = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

describe("Gewerk-Motiv", () => {
  it("erkennt das Gewerk aus den Modelltexten (Abdichtung, Kerzen, Elektro)", () => {
    expect(detectMotif(rodloffModel)).toBe("water");
    expect(detectMotif(geilstekerzeModel)).toBe("flame");
    expect(detectMotif(elektroModel)).toBe("electric");
  });

  it("ohne passende Begriffe neutral (aurora), Marke zählt stärker als Fließtext", () => {
    const m = structuredClone(rodloffModel);
    m.brand.name = "Muster GmbH";
    m.brand.tagline = "Ihr Partner";
    m.pages = m.pages.map((p) => ({ ...p, title: "Startseite der Muster GmbH", h1: "Willkommen", navLabel: "Start", keywords: [], primaryIntent: "" }));
    expect(detectMotif(m)).toBe("aurora");
  });

  it("deterministisch: gleiche Eingabe ergibt gleiche Bytes und gleichen buildHash", () => {
    expect(motifSvg("water", "hero", "A")).toBe(motifSvg("water", "hero", "A"));
    expect(motifSvg("water", "hero", "A")).not.toBe(motifSvg("water", "hero", "B"));
    expect(compileSite(rodloffModel).buildHash).toBe(compileSite(rodloffModel).buildHash);
  });

  it("jedes Motiv ist dekoratives SVG ohne Text, Links oder externe Quellen", () => {
    for (const k of ["water", "electric", "flame", "build", "green", "aurora"] as const) {
      for (const layer of ["hero", "bg"] as const) {
        const svg = motifSvg(k, layer, "Test");
        expect(svg).toMatch(/^<svg class="mf mf--[a-z]+"[^>]*aria-hidden="true" focusable="false">/);
        expect(svg).not.toMatch(/<(text|a|image|use|script|foreignObject)\b|href=|https?:/);
        expect(svg).not.toMatch(/NaN|undefined/);
      }
    }
  });

  it("Seite trägt Motiv-Ebenen: Hintergrund, Hero, Fortschritt; alles aria-hidden", () => {
    const h = file(rodloffModel, "index.html");
    expect(h).toContain('<html lang="de-DE" data-motif="water">');
    expect(h).toMatch(/<div class="bgfx" aria-hidden="true" data-bgfx><svg class="mf mf--water"/);
    expect(h).toMatch(/<div class="hero__motif" aria-hidden="true" data-motif-layer><svg class="mf mf--water"/);
    expect(h).toContain('<div class="progress" aria-hidden="true" data-progress></div>');
  });
});

describe("Hero-Überschrift Wort für Wort", () => {
  it("Text bleibt 1:1 lesbar, genau eine H1, jedes Wort escaped", () => {
    const h = file(rodloffModel, "index.html");
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h)![1];
    const hero = rodloffModel.pages.find((p) => p.slug === "")!.blocks[0] as { heading: string };
    expect(textOf(h1)).toBe(hero.heading);
    expect((h.match(/<h1[\s>]/g) ?? []).length).toBe(1);
    expect(splitWords('<b>Hallo</b> "Welt"')).toBe(
      '<span class="w"><span class="w__i" style="--w:0">&lt;b&gt;Hallo&lt;/b&gt;</span></span> <span class="w"><span class="w__i" style="--w:1">&quot;Welt&quot;</span></span>'
    );
  });

  it("Verzögerung ist gedeckelt (lange Überschriften warten nicht ewig)", () => {
    const s = splitWords(Array.from({ length: 20 }, (_, i) => `w${i}`).join(" "));
    expect(s).not.toMatch(/--w:1[3-9]/);
    expect(s).toContain("--w:12");
  });
});

describe("Animationen: Barrierefreiheit und Leistung", () => {
  const css = file(rodloffModel, "assets/site.css");

  it("alle Dauer-Animationen nur bei prefers-reduced-motion: no-preference", () => {
    // Jede animation-Deklaration muss innerhalb eines no-preference-Blocks stehen (Klammern werden gezählt,
    // weil die Blöcke verschachtelte @keyframes enthalten).
    const marker = "@media (prefers-reduced-motion:no-preference){";
    let outside = "";
    let i = 0;
    while (i < css.length) {
      const at = css.indexOf(marker, i);
      if (at < 0) {
        outside += css.slice(i);
        break;
      }
      outside += css.slice(i, at);
      let depth = 1;
      let j = at + marker.length;
      for (; j < css.length && depth > 0; j++) depth += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
      i = j;
    }
    expect(outside.length).toBeGreaterThan(1000);
    expect(outside).not.toMatch(/[{;]animation:/);
  });

  it("Bewegung nur über transform/opacity/clip-path/stroke-dashoffset, keine Layout-Eigenschaften in Keyframes", () => {
    const frames = css.match(/@keyframes [\w-]+\{(?:[^{}]|\{[^{}]*\})*\}/g) ?? [];
    expect(frames.length).toBeGreaterThan(10);
    for (const f of frames) expect(f, f.slice(0, 40)).not.toMatch(/\b(width|height|top|left|margin|padding)\s*:/);
  });

  it("Icons zeichnen sich (pathLength=1), bleiben aber dekorativ", () => {
    const svg = icon("shield");
    expect(svg).toContain('aria-hidden="true"');
    expect(svg.match(/pathLength="1"/g)?.length).toBe(2);
  });

  it("Zeiger-Effekte nur bei feinem Zeiger und ohne reduced motion", () => {
    expect(SITE_JS).toContain('mq("(hover: hover) and (pointer: fine)")');
    expect(SITE_JS).toContain("if(reduce.matches||!fine.matches)return;");
  });

  it("Druckansicht ohne Deko-Ebenen", () => {
    expect(css).toMatch(/@media print\{[^}]*\.bgfx[^}]*\.hero__motif/);
  });
});
