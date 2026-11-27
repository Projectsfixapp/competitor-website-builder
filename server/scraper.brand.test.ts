// Markenname und Icon-Filter (Befund Echtlauf 28.11.: Titel als Marke, Facebook-Icon als Logo).
import { describe, expect, it } from "vitest";
import { deriveBrandName, isIconLike } from "./scraper";

describe("deriveBrandName", () => {
  it("nimmt das zur Domain passende Titelsegment", () => {
    expect(deriveBrandName("Bio-Duftkerzen mit Spruch, handgemacht | geilstekerze.de", "https://geilstekerze.de/")).toBe("geilstekerze");
    expect(deriveBrandName("HAPPYSOY – Duftkerzen mit Spruch & persönliche Geschenke – Happysoy®", "https://happysoy.de")).toBe("HAPPYSOY");
  });
  it("ohne Treffer: kürzestes sinnvolles Segment, sonst Hostname", () => {
    expect(deriveBrandName("Elektro Meier GmbH | Ihr Elektriker in Fulda", "https://www.example.de")).toBe("Elektro Meier GmbH");
    expect(deriveBrandName("", "https://www.voltwerk.de")).toBe("voltwerk");
  });
});

describe("isIconLike", () => {
  it("erkennt Social-/Zahlungs-Icons und SVGs", () => {
    expect(isIconLike("https://geilstekerze.de/cdn/shop/t/264/assets/gk-neo-ic-social-facebook.webp?v=1")).toBe(true);
    expect(isIconLike("https://x.de/img/paypal.png")).toBe(true);
    expect(isIconLike("https://x.de/logo.svg")).toBe(true);
  });
  it("lässt Produkt- und Logofotos durch", () => {
    expect(isIconLike("https://geilstekerze.de/cdn/shop/files/kerze-spruch-01.jpg?v=2&width=800")).toBe(false);
    expect(isIconLike("https://x.de/images/geilstekerze-logo.png")).toBe(false);
  });
});
