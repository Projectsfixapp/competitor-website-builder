import { describe, expect, it } from "vitest";
import { buildTheme, contrastRatio, ensureContrast, ensureSurfaceForText, hexToRgb, relativeLuminance } from "./color";

describe("Kontrast", () => {
  it("berechnet WCAG-Referenzwerte", () => {
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 3);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  it("lässt ausreichenden Kontrast unverändert", () => {
    expect(ensureContrast("#0f172a", "#ffffff")).toBe("#0f172a");
  });

  it("dunkelt zu hellen Text auf hellem Grund ab, bis AA erreicht ist", () => {
    const out = ensureContrast("#f59e0b", "#ffffff", 4.5);
    expect(out).not.toBe("#f59e0b");
    expect(contrastRatio(out, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("hellt dunklen Text auf dunklem Grund auf", () => {
    const out = ensureContrast("#333333", "#111111", 4.5);
    expect(contrastRatio(out, "#111111")).toBeGreaterThanOrEqual(4.5);
    expect(relativeLuminance(out)).toBeGreaterThan(relativeLuminance("#333333"));
  });

  it("passt Buttonflächen so an, dass die Schrift AA erreicht", () => {
    const { surface, text } = ensureSurfaceForText("#7a7a7a", 4.5);
    expect(contrastRatio(surface, text)).toBeGreaterThanOrEqual(4.5);
  });

  it("lehnt ungültige Hex-Werte ab", () => {
    expect(() => hexToRgb("rot")).toThrow();
  });

  it("buildTheme erfüllt AA für alle Text/Hintergrund-Paare, auch bei schwierigen Markenfarben", () => {
    const palettes = [
      { primary: "#0b57d0", accent: "#f59e0b", background: "#ffffff", text: "#0f172a" },
      { primary: "#ffe14d", accent: "#ffd1dc", background: "#fffef5", text: "#aaaaaa" },
      { primary: "#22304a", accent: "#7dd3fc", background: "#0b1118", text: "#cbd5e1" },
      { primary: "#888888", accent: "#999999", background: "#eeeeee", text: "#777777" },
    ];
    for (const c of palettes) {
      const t = buildTheme(c);
      const pairs: Array<[string, string, string]> = [
        ["text/bg", t.text, t.bg],
        ["text/surface", t.text, t.surface],
        ["muted/bg", t.muted, t.bg],
        ["muted/surface2", t.muted, t.surface2],
        ["link/bg", t.link, t.bg],
        ["link/surface2", t.link, t.surface2],
        ["accentInk/bg", t.accentInk, t.bg],
        ["onPrimary/primary", t.onPrimary, t.primary],
        ["onDark/dark", t.onDark, t.dark],
        ["onDarkMuted/dark", t.onDarkMuted, t.dark],
        ["accentOnDark/dark", t.accentOnDark, t.dark],
      ];
      for (const [name, fg, bg] of pairs) {
        expect(contrastRatio(fg, bg), `${name} bei ${JSON.stringify(c)}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
