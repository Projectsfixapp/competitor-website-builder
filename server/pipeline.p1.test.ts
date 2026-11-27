// Tickets P1-01 (abgeschnittene Ausgaben) und P1-02 (keine erfundenen Kundenstimmen/Kennzahlen).
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScrapedPage } from "./scraper";

const callLLMMock = vi.fn();
vi.mock("./llmAdapter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./llmAdapter")>()),
  callLLM: (...args: unknown[]) => callLLMMock(...args),
}));
vi.mock("./geminiImages", () => ({
  generateImageWithGemini: vi.fn().mockRejectedValue(new Error("kein Key im Test")),
}));

import { LLMTruncatedError } from "./llmAdapter";
import {
  GENERATION_MAX_TOKENS,
  generateWebsite,
  isCompleteHtmlDocument,
  reviseWebsiteViaChat,
} from "./pipeline";

const insights = {
  usps: [],
  keywords: [],
  toneOfVoice: "Professionell",
  structurePatterns: [],
  ctaPatterns: [],
  targetAudience: "KMU",
  competitorSummaries: [],
  scores: [],
};
const theme = { backgroundColor: "#FAFAF9", accentColors: ["#C8A96E"], logoUrl: null, images: ["https://example.com/a.jpg"] };
const page = { title: "Elektro Muster", url: "https://example.com" } as unknown as ScrapedPage;
const FULL = "<!DOCTYPE html><html><body>OK</body></html>";

describe("isCompleteHtmlDocument", () => {
  it("akzeptiert vollständige Dokumente", () => {
    expect(isCompleteHtmlDocument(FULL)).toBe(true);
    expect(isCompleteHtmlDocument('<html lang="de"><body></body></html>\n')).toBe(true);
  });
  it("lehnt abgeschnittene Ausgabe ab (Fehlerbild vom 06.08.: Ende mitten im CSS)", () => {
    expect(isCompleteHtmlDocument("<!DOCTYPE html><html><head><style>.hero{color:")).toBe(false);
  });
  it("lehnt Fragmente ohne Dokumentrahmen ab", () => {
    expect(isCompleteHtmlDocument("<div>nur ein Stück</div>")).toBe(false);
    expect(isCompleteHtmlDocument("<html-ish></html>")).toBe(false);
  });
});

describe("generateWebsite – P1-01", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
  });

  it("fordert genug Ausgabe-Token für vollständige Seiten an", async () => {
    callLLMMock.mockResolvedValue(FULL);
    await generateWebsite(insights, [page], "claude", theme);
    expect(callLLMMock.mock.calls[0]![0].maxTokens).toBe(GENERATION_MAX_TOKENS);
    expect(GENERATION_MAX_TOKENS).toBeGreaterThan(8192);
  });

  it("wirft bei abgeschnittenem HTML statt es einzupacken", async () => {
    callLLMMock.mockResolvedValue("<!DOCTYPE html><html><head><style>.a{");
    await expect(generateWebsite(insights, [page], "claude", theme)).rejects.toThrow(/unvollständig/);
  });

  it("reicht einen Token-Limit-Abbruch des Providers als Fehler durch", async () => {
    callLLMMock.mockRejectedValue(new LLMTruncatedError("claude", 32000));
    await expect(generateWebsite(insights, [page], "claude", theme)).rejects.toMatchObject({ name: "LLMTruncatedError" });
  });
});

describe("generateWebsite – P1-02 keine erfundenen Belege", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
    callLLMMock.mockResolvedValue(FULL);
  });

  it("verlangt keine Testimonials oder Stat-Boxen mehr", async () => {
    await generateWebsite(insights, [page], "claude", theme);
    const system = callLLMMock.mock.calls[0]![0].messages[0].content as string;
    expect(system).not.toMatch(/Testimonials:\s*3 Karten/);
    expect(system).not.toMatch(/3 Stat-Boxen/);
    expect(system).not.toContain("SEITENSTRUKTUR (PFLICHT)");
  });

  it("verbietet erfundene Kundenstimmen und Kennzahlen ausdrücklich", async () => {
    await generateWebsite(insights, [page], "claude", theme);
    const system = callLLMMock.mock.calls[0]![0].messages[0].content as string;
    expect(system).toContain("Erfinde NIEMALS Kundenstimmen");
    expect(system).toContain("Erfinde NIEMALS Kennzahlen");
  });
});

describe("reviseWebsiteViaChat – Schutz der gespeicherten Seite", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
  });

  it("behält die Vorversion, wenn der Provider am Token-Limit abbricht", async () => {
    callLLMMock.mockRejectedValue(new LLMTruncatedError("claude", 32000));
    const result = await reviseWebsiteViaChat(FULL, "mach es rot", "claude");
    expect(result.htmlContent).toBe(FULL);
    expect(result.reply).toMatch(/unverändert/);
  });

  it("behält die Vorversion bei abgeschnittener Antwort (besteht DOCTYPE-Prüfung, aber ohne </html>)", async () => {
    callLLMMock.mockResolvedValue("REPLY: ok\n---HTML---\n<!DOCTYPE html><html><body><div>halb");
    const result = await reviseWebsiteViaChat(FULL, "mach es rot", "claude");
    expect(result.htmlContent).toBe(FULL);
  });
});
