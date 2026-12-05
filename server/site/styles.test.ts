import { describe, expect, it } from "vitest";
import { DESIGN_STYLE_IDS, DESIGN_STYLES, designStyleInfo, fallbackStyleFor } from "../../shared/designStyles";
import { siteModelSchema } from "../../shared/siteModel";
import { buildTheme, contrastRatio } from "./color";
import { compileSite } from "./compiler";
import { buildCss } from "./css";
import { elektroModel } from "./fixtures/elektro";
import { buildStyleCss, styleColors } from "./styles";

const css = (m: typeof elektroModel) => compileSite(m).files.find((f) => f.path === "assets/site.css")!.content;
const withStyle = (style: (typeof DESIGN_STYLE_IDS)[number]) => ({ ...elektroModel, brand: { ...elektroModel.brand, style } });

describe("Designstile (D-011)", () => {
  it("ohne Stil: site.css ist exakt die Basis-CSS (Altbestand unverändert)", () => {
    expect(elektroModel.brand.style).toBeUndefined();
    expect(css(elektroModel)).toBe(buildCss(buildTheme(elektroModel.brand.colors)));
    expect(buildStyleCss(undefined)).toBe("");
  });

  it("jeder Stil hängt seine eigene Ebene an und ändert den Build", () => {
    const base = compileSite(elektroModel).buildHash;
    const hashes = new Set<string>();
    for (const id of DESIGN_STYLE_IDS) {
      const c = css(withStyle(id));
      expect(c).toContain(`/* Designstil: ${id} (D-011) */`);
      const h = compileSite(withStyle(id)).buildHash;
      expect(h).not.toBe(base);
      hashes.add(h);
    }
    expect(hashes.size).toBe(DESIGN_STYLE_IDS.length);
  });

  it("Stil ist deterministisch (gleiche Eingabe, gleicher Hash)", () => {
    expect(compileSite(withStyle("glass-extreme")).buildHash).toBe(compileSite(withStyle("glass-extreme")).buildHash);
  });

  it("dunkle Stile: dunkler Grund, Text >= 7:1, Akzent-/Linkfarbe >= 4.5:1", () => {
    const dark = DESIGN_STYLES.filter((s) => s.dark);
    expect(dark.map((s) => s.id).sort()).toEqual(["ai-dark", "futuristic", "glass-extreme"]);
    for (const s of dark) {
      const t = buildTheme(styleColors(elektroModel.brand.colors, s.id));
      expect(contrastRatio(t.bg, "#000000")).toBeLessThan(1.3);
      expect(contrastRatio(t.text, t.bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(t.link, t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.muted, t.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("dunkle Stile heben eine zu dunkle Markenfarbe auf mind. 3:1 gegen den Grund (Buttons sichtbar)", () => {
    const colors = { primary: "#111111", accent: "#1a1a2e", background: "#ffffff", text: "#111827" };
    for (const id of ["ai-dark", "futuristic", "glass-extreme"] as const) {
      const c = styleColors(colors, id);
      expect(contrastRatio(c.primary, c.background)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.accent, c.background)).toBeGreaterThanOrEqual(3);
    }
  });

  it("helle Stile übernehmen die Kundenfarben unverändert", () => {
    for (const s of DESIGN_STYLES.filter((x) => !x.dark)) {
      expect(styleColors(elektroModel.brand.colors, s.id)).toEqual(elektroModel.brand.colors);
    }
  });

  it("Schema: unbekannter Stil wird abgelehnt, fehlender Stil bleibt undefined", () => {
    expect(siteModelSchema.safeParse({ ...elektroModel, brand: { ...elektroModel.brand, style: "neon" } }).success).toBe(false);
    expect(siteModelSchema.parse(elektroModel).brand.style).toBeUndefined();
  });

  it("Stil-CSS lädt keine Fremdressourcen (keine Fonts/URLs von Dritten)", () => {
    for (const id of DESIGN_STYLE_IDS) {
      const layer = buildStyleCss(id);
      expect(layer).not.toMatch(/@import|url\(|https?:\/\//i);
    }
  });

  it("Stichwort-Rückfall: KI-Firmen dunkel, Kinderarzt nicht (Wortgrenze), Default minimal", () => {
    expect(fallbackStyleFor("KI-Beratung für den Mittelstand")).toBe("ai-dark");
    expect(fallbackStyleFor("Kinderarztpraxis in Gießen")).not.toBe("ai-dark");
    expect(fallbackStyleFor("Photovoltaik und Solaranlagen")).toBe("futuristic");
    expect(fallbackStyleFor("Juwelier am Markt")).toBe("luxury");
    expect(fallbackStyleFor("Steuerberatung")).toBe("minimal");
    expect(designStyleInfo("brutalism").label).toBe("Brutalism");
  });
});
