// Ticket P1-04: Base64-Bilder nie in Prompts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InlineImageStash } from "./inlineImages";

const ONE_MB_IMAGE = (seed: string) => `data:image/png;base64,${seed}${"A".repeat(1024 * 1024)}`;

describe("InlineImageStash", () => {
  it("ersetzt data:-URLs durch kurze Platzhalter und stellt sie exakt wieder her", () => {
    const stash = new InlineImageStash();
    const a = ONE_MB_IMAGE("x");
    const b = ONE_MB_IMAGE("y");
    const html = `<img src="${a}"><div style="background:url(${b})"></div><img src="${a}">`;
    const stashed = stash.stashIn(html);
    expect(stashed).toBe('<img src="__INLINE_IMAGE_0__"><div style="background:url(__INLINE_IMAGE_1__)"></div><img src="__INLINE_IMAGE_0__">');
    expect(stash.size).toBe(2);
    expect(stash.restore(stashed)).toBe(html);
  });

  it("lässt normale URLs unverändert", () => {
    const stash = new InlineImageStash();
    expect(stash.tokenFor("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
    expect(stash.stashIn('<img src="https://example.com/a.jpg">')).toBe('<img src="https://example.com/a.jpg">');
    expect(stash.size).toBe(0);
  });
});

const callLLMMock = vi.fn();
vi.mock("./llmAdapter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./llmAdapter")>()),
  callLLM: (...args: unknown[]) => callLLMMock(...args),
}));
const generateImageMock = vi.fn();
vi.mock("./geminiImages", () => ({
  generateImageWithGemini: (...args: unknown[]) => generateImageMock(...args),
}));

const { generateWebsite, reviseWebsiteViaChat } = await import("./pipeline");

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

function promptLength(): number {
  const messages = callLLMMock.mock.calls[0]![0].messages as Array<{ content: string }>;
  return messages.reduce((n, m) => n + m.content.length, 0);
}

describe("P1-04 Abnahmetest: zwei 1-MB-Bilder", () => {
  beforeEach(() => {
    callLLMMock.mockReset();
    generateImageMock.mockReset();
  });

  it("Generierung: Prompt bleibt unter 20 000 Zeichen, Bilder landen in der fertigen Seite", async () => {
    const img1 = ONE_MB_IMAGE("h");
    const img2 = ONE_MB_IMAGE("s");
    generateImageMock.mockResolvedValueOnce({ dataUrl: img1 }).mockResolvedValueOnce({ dataUrl: img2 });
    callLLMMock.mockResolvedValue(
      '<!DOCTYPE html><html><body><img src="__INLINE_IMAGE_0__"><img src="__INLINE_IMAGE_1__"></body></html>'
    );
    const theme = { backgroundColor: "#FAFAF9", accentColors: ["#C8A96E"], logoUrl: null, images: [] };
    const result = await generateWebsite(insights, [{ title: "T", url: "https://e.com" } as never], "claude", theme);

    expect(promptLength()).toBeLessThan(20000);
    expect(result.htmlContent).toContain(`src="${img1}"`);
    expect(result.htmlContent).toContain(`src="${img2}"`);
    expect(result.htmlContent).not.toContain("__INLINE_IMAGE_");
  });

  it("Chat-Revision: eingebettete Bilder gehen nicht an das Modell, bleiben aber in der Seite", async () => {
    const img = ONE_MB_IMAGE("r");
    const current = `<!DOCTYPE html><html><body><img src="${img}"><button style="color:blue">B</button></body></html>`;
    callLLMMock.mockResolvedValue(
      'REPLY: Rot.\n---HTML---\n<!DOCTYPE html><html><body><img src="__INLINE_IMAGE_0__"><button style="color:red">B</button></body></html>'
    );
    const result = await reviseWebsiteViaChat(current, "Button rot", "claude");

    expect(promptLength()).toBeLessThan(20000);
    expect(result.htmlContent).toContain(`src="${img}"`);
    expect(result.htmlContent).toContain("color:red");
  });
});
