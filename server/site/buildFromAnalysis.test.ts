// Durchstich Analyse → KI-SiteModel (gemockt) → echter Generator-Nachlauf → echter Compiler.
import { beforeEach, describe, expect, it, vi } from "vitest";

const callLLMMock = vi.fn();
vi.mock("../llmAdapter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../llmAdapter")>()),
  callLLM: (...args: unknown[]) => callLLMMock(...args),
}));

import { brandColorsFromTheme, buildSiteFromAnalysis, siteUrlFromOwnSite, usableImageUrls } from "./buildFromAnalysis";
import { elektroModel } from "./fixtures/elektro";

const insights = {
  usps: ["Festpreis"],
  keywords: ["elektriker"],
  toneOfVoice: "sachlich",
  structurePatterns: [],
  ctaPatterns: [],
  targetAudience: "Hausbesitzer",
  competitorSummaries: [],
  scores: [],
};
const theme = {
  backgroundColor: "#ffffff",
  accentColors: ["#1d4ed8", "#f59e0b"],
  logoUrl: "data:image/png;base64,AAAA",
  images: ["https://example.com/a.jpg", "data:image/png;base64,BBBB", "https://example.com/a.jpg"],
};

describe("Hilfsfunktionen", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
  });
  it("Farben aus Theme, Fallbacks bei ungültigen Werten", () => {
    expect(brandColorsFromTheme(theme)).toEqual({ primary: "#1d4ed8", accent: "#f59e0b", background: "#ffffff", text: "#111827" });
    expect(brandColorsFromTheme({ ...theme, accentColors: ["rot"], backgroundColor: "weiß" })).toMatchObject({
      primary: "#1d4ed8",
      background: "#ffffff",
    });
  });
  it("nur eigene/hochgeladene https-Bilder, Upload zuerst, ohne Dubletten", () => {
    expect(usableImageUrls(["https://up.example/u.jpg", "data:image/png;base64,X"], ["https://own.example/o.jpg", "https://up.example/u.jpg"])).toEqual([
      "https://up.example/u.jpg",
      "https://own.example/o.jpg",
    ]);
    expect(usableImageUrls(null, undefined)).toEqual([]);
  });

  it("Wettbewerberbilder aus dem Theme landen nie im Prompt", async () => {
    callLLMMock.mockResolvedValue(JSON.stringify(elektroModel));
    await buildSiteFromAnalysis({
      projectName: "X",
      ownSiteUrl: null,
      ownSite: null,
      insights,
      theme: { ...theme, images: ["https://wettbewerber.example/foto.jpg"] },
      provider: "claude",
    });
    expect(JSON.stringify(callLLMMock.mock.calls[0]![0].messages)).not.toContain("wettbewerber.example/foto.jpg");
  });
});

describe("buildSiteFromAnalysis", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
  });

  it("liefert ein mehrseitiges, kompiliertes Artefakt; data:-Logo geht nicht an die KI", async () => {
    callLLMMock.mockResolvedValue(JSON.stringify(elektroModel));
    const result = await buildSiteFromAnalysis({
      projectName: "Voltwerk Muster",
      ownSiteUrl: null,
      ownSite: null,
      insights,
      theme,
      provider: "claude",
    });

    expect(result.artifact.routes.length).toBeGreaterThanOrEqual(6);
    const paths = result.artifact.files.map((f) => f.path);
    expect(paths).toContain("index.html");
    expect(paths).toContain("assets/site.js");
    expect(paths).toContain("robots.txt");
    expect(paths).toContain("llms.txt");
    const prompt = JSON.stringify(callLLMMock.mock.calls[0]![0].messages);
    expect(prompt).not.toContain("base64,AAAA");
    expect(prompt).not.toContain("base64,BBBB");
    // auslieferbares Produkt: kein Preview-noindex im Artefakt selbst
    const home = result.artifact.files.find((f) => f.path === "index.html")!.content;
    expect(home).not.toMatch(/noindex/);
  });
});

describe("siteUrlFromOwnSite", () => {
  it("https-Origin der Kunden-Domain, sonst null", () => {
    expect(siteUrlFromOwnSite("https://www.beispiel.de/pfad?x=1")).toBe("https://www.beispiel.de");
    expect(siteUrlFromOwnSite("http://unsicher.de")).toBeNull();
    expect(siteUrlFromOwnSite(null)).toBeNull();
    expect(siteUrlFromOwnSite("kaputt")).toBeNull();
  });
});
