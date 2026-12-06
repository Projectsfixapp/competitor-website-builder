import { describe, expect, it } from "vitest";
import type { DesignStyleId } from "../../shared/designStyles";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GLASS_NAV_JS } from "./blocks/glassNav";
import { buildGlasLeisteReferenz } from "./blocks/glassNavReferenz";
import { compileSite } from "./compiler";
import { elektroModel } from "./fixtures/elektro";
import { SITE_JS } from "./js";

const withStyle = (style: DesignStyleId | undefined) => ({ ...elektroModel, brand: { ...elektroModel.brand, style } });
const files = (style: DesignStyleId | undefined) => compileSite(withStyle(style)).files;
const get = (style: DesignStyleId | undefined, path: string) => files(style).find((f) => f.path === path)!.content;

describe("Glas-Leiste (D-016)", () => {
  it("nur die Glas-Stile bekommen Leiste, CSS und JS; alle anderen bleiben unberührt", () => {
    for (const style of ["glass", "glass-extreme"] as const) {
      expect(get(style, "index.html")).toContain("data-gnav");
      expect(get(style, "assets/site.css")).toContain("/* Glas-Leiste (D-016) */");
      expect(get(style, "assets/site.js")).toBe(SITE_JS + GLASS_NAV_JS);
    }
    for (const style of [undefined, "minimal", "luxury", "ai-dark", "brutalism"] as const) {
      expect(get(style, "index.html")).not.toContain("gnav");
      expect(get(style, "index.html")).toContain('id="site-nav"');
      expect(get(style, "assets/site.css")).not.toContain("gnav");
      expect(get(style, "assets/site.js")).toBe(SITE_JS);
    }
  });

  it("genau eine Hauptnavigation, aktuelle Seite markiert, Menüknopf steuert die Leiste", () => {
    for (const f of files("glass").filter((x) => x.path.endsWith("index.html"))) {
      const html = f.content;
      expect(html.match(/aria-label="Hauptnavigation"/g), f.path).toHaveLength(1);
      expect(html, f.path).toContain('aria-controls="gnav" data-gnav-open');
      expect(html, f.path).not.toContain('id="site-nav"');
      const legal = ["impressum/index.html", "datenschutz/index.html"].includes(f.path);
      expect(html.match(/class="gnav__item[^"]*" href="[^"]*" aria-current="page"/g) ?? [], f.path).toHaveLength(legal ? 0 : 1);
    }
  });

  it("mehrere Leistungen werden zur Gruppe mit echter Anzahl, nichts Erfundenes", () => {
    const html = get("glass", "index.html");
    const services = elektroModel.pages.filter((p) => p.kind === "service");
    expect(services.length).toBeGreaterThan(1);
    expect(html).toContain(`<span class="gnav__badge" aria-label="${services.length} Seiten">${services.length}</span>`);
    for (const s of services) expect(html).toContain(`<span class="gnav__txt">${s.navLabel}</span>`);
    expect(html).not.toMatch(/Suche|Nachtmodus|Night mode|type="search"/);
  });

  it("Kontakt verwandelt die Leiste: Fenster mit echten Kontaktdaten, anfangs inert", () => {
    const html = get("glass", "index.html");
    expect(html).toContain("data-gnav-go");
    expect(html).toMatch(/id="gnav-kontakt" data-gnav-view="kontakt" aria-hidden="true" inert/);
    expect(html).toContain(`tel:${elektroModel.business.phone!.replace(/[^\d+]/g, "")}`);
    expect(html).toContain(`mailto:${elektroModel.business.email}`);
  });

  it("ohne Kontaktdaten: kein Kontakt-Fenster, Fußknopf führt zur Kontaktseite statt zu tel:/mailto:", () => {
    const m = { ...withStyle("glass"), business: { ...elektroModel.business, phone: null, email: null, street: null, postalCode: null, city: null } };
    const html = compileSite(m).files.find((f) => f.path === "index.html")!.content;
    expect(html).not.toContain("gnav-kontakt");
    expect(html).toMatch(/<a class="gnav__cta" href="\.\/kontakt\/">/);
    expect(html).not.toMatch(/gnav__cta" href="(tel|mailto):/);
  });

  it("Skript ist gültig und site.js bleibt im Budget (< 12 KB)", () => {
    expect(() => new Function(GLASS_NAV_JS)).not.toThrow();
    expect(Buffer.byteLength(get("glass-extreme", "assets/site.js"), "utf8")).toBeLessThan(12 * 1024);
  });

  it("Motor-Referenz deploy/motor/glas-leiste.html ist aktuell (sonst: npx tsx scripts/glasLeisteReferenz.ts)", () => {
    const datei = readFileSync(join(process.cwd(), "deploy", "motor", "glas-leiste.html"), "utf8");
    expect(datei).toBe(buildGlasLeisteReferenz());
  });

  it("Bewegung nur ohne reduzierte Bewegung", () => {
    expect(get("glass", "assets/site.css")).toContain("@media (prefers-reduced-motion:reduce){.gnav,.gnav *,.gnav__scrim{transition:none!important;animation:none!important}}");
  });
});
