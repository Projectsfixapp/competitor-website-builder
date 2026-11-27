// Ticket P1-01: Abbruchgrund auswerten, Token-Limit je Aufruf, Modell aus der Umgebung.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callLLM, claudeModel, geminiModel, LLMTruncatedError, resolveMaxTokens } from "./llmAdapter";

const fetchMock = vi.fn();
const ENV_KEYS = ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "LLM_MAX_TOKENS", "CLAUDE_MODEL", "GEMINI_MODEL"] as const;
let savedEnv: Record<string, string | undefined>;

function jsonResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
}
const msgs = [
  { role: "system" as const, content: "sys" },
  { role: "user" as const, content: "hallo" },
];

beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  for (const k of ENV_KEYS) delete process.env[k];
  process.env.ANTHROPIC_API_KEY = "test-claude";
  process.env.GEMINI_API_KEY = "test-gemini";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

describe("Claude", () => {
  it("wirft LLMTruncatedError bei stop_reason=max_tokens", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ stop_reason: "max_tokens", content: [{ type: "text", text: "<html><sty" }] }));
    await expect(callLLM({ provider: "claude", messages: msgs, maxTokens: 100 })).rejects.toBeInstanceOf(LLMTruncatedError);
  });

  it("liefert Text bei end_turn und verbindet mehrere Textblöcke", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ stop_reason: "end_turn", content: [{ type: "text", text: "Teil 1 " }, { type: "text", text: "Teil 2" }] })
    );
    await expect(callLLM({ provider: "claude", messages: msgs })).resolves.toBe("Teil 1 Teil 2");
  });

  it("sendet maxTokens und Modell aus der Umgebung", async () => {
    process.env.CLAUDE_MODEL = "modell-aus-env";
    fetchMock.mockResolvedValue(jsonResponse({ stop_reason: "end_turn", content: [{ type: "text", text: "x" }] }));
    await callLLM({ provider: "claude", messages: msgs, maxTokens: 32000 });
    const body = JSON.parse(fetchMock.mock.calls[0]![1].body as string);
    expect(body.max_tokens).toBe(32000);
    expect(body.model).toBe("modell-aus-env");
  });
});

describe("Gemini", () => {
  it("wirft LLMTruncatedError bei finishReason=MAX_TOKENS", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "<html" }] } }] })
    );
    await expect(callLLM({ provider: "gemini", messages: msgs })).rejects.toBeInstanceOf(LLMTruncatedError);
  });

  it("sendet maxOutputTokens und Modell aus der Umgebung", async () => {
    process.env.GEMINI_MODEL = "gemini-aus-env";
    fetchMock.mockResolvedValue(jsonResponse({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ok" }] } }] }));
    await expect(callLLM({ provider: "gemini", messages: msgs, maxTokens: 32000 })).resolves.toBe("ok");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/models/gemini-aus-env:generateContent");
    expect(JSON.parse(init.body as string).generationConfig.maxOutputTokens).toBe(32000);
  });
});

describe("Konfiguration", () => {
  it("Standard-Token-Limit 8192, per LLM_MAX_TOKENS überschreibbar, ungültige Werte abgelehnt", () => {
    expect(resolveMaxTokens()).toBe(8192);
    process.env.LLM_MAX_TOKENS = "16000";
    expect(resolveMaxTokens()).toBe(16000);
    expect(resolveMaxTokens(500)).toBe(500);
    expect(() => resolveMaxTokens(0)).toThrow();
  });
  it("Modell-Fallbacks entsprechen dem bisherigen Verhalten", () => {
    expect(claudeModel()).toBe("claude-sonnet-4-5");
    expect(geminiModel()).toBe("gemini-2.5-flash");
  });
});
