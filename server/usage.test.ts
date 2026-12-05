// Harte Kostensperre am LLM-Adapter (Pitch: max. Aufrufe, danach keine Verbindung zu Claude).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dbMock = vi.hoisted(() => ({
  consumeUsage: vi.fn(),
  refundUsage: vi.fn(),
  getUsage: vi.fn(),
  addUsage: vi.fn(),
}));
vi.mock("./db", () => dbMock);

import { callLLM } from "./llmAdapter";
import { accessCodeFromCookies, accessLinks } from "./accessLinks";
import { demoQuota, enforceLlmCallBudget, QuotaExceededError, releaseAnalysisRun, reserveAnalysisRun } from "./usage";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  process.env.ANTHROPIC_API_KEY = "test";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.LLM_CALL_LIMIT;
  delete process.env.DEMO_RUN_LIMIT;
  delete process.env.ACCESS_LINKS;
});

describe("LLM-Budget", () => {
  it("ohne LLM_CALL_LIMIT: keine Zählung", async () => {
    await enforceLlmCallBudget();
    expect(dbMock.consumeUsage).not.toHaveBeenCalled();
  });

  it("Budget erschöpft: callLLM ruft den Anbieter NICHT auf", async () => {
    process.env.LLM_CALL_LIMIT = "8";
    dbMock.consumeUsage.mockResolvedValue(false);
    await expect(callLLM({ provider: "claude", messages: [{ role: "user", content: "x" }] })).rejects.toBeInstanceOf(
      QuotaExceededError
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbMock.consumeUsage).toHaveBeenCalledWith("llm_calls", 8);
  });

  it("Zähler nicht erreichbar: blockiert (fail closed)", async () => {
    process.env.LLM_CALL_LIMIT = "8";
    dbMock.consumeUsage.mockRejectedValue(new Error("DB weg"));
    await expect(enforceLlmCallBudget()).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it("ungültiger Grenzwert sperrt statt zu öffnen", async () => {
    process.env.LLM_CALL_LIMIT = "abc";
    dbMock.consumeUsage.mockResolvedValue(false);
    await expect(enforceLlmCallBudget()).rejects.toBeInstanceOf(QuotaExceededError);
    expect(dbMock.consumeUsage).toHaveBeenCalledWith("llm_calls", 0);
  });
});

describe("demoQuota", () => {
  it("meldet verbleibende Läufe", async () => {
    process.env.DEMO_RUN_LIMIT = "2";
    dbMock.getUsage.mockResolvedValue(1);
    await expect(demoQuota()).resolves.toEqual({ limited: true, used: 1, limit: 2, remaining: 1 });
  });
  it("ohne Grenze unbegrenzt", async () => {
    await expect(demoQuota()).resolves.toMatchObject({ limited: false });
  });
});

describe("Zugangslinks (D-012)", () => {
  const CODE = "testlink_ABCDEFGH1234";

  it("gültiger Code: eigener Zähler und eigene Grenze, globales Kontingent bleibt unberührt", async () => {
    process.env.DEMO_RUN_LIMIT = "15";
    process.env.ACCESS_LINKS = `${CODE}:15`;
    dbMock.consumeUsage.mockResolvedValue(true);
    expect(await reserveAnalysisRun(CODE)).toBe(true);
    expect(dbMock.consumeUsage).toHaveBeenCalledWith(`analysis_runs:${CODE}`, 15);
    dbMock.refundUsage.mockResolvedValue(undefined);
    await releaseAnalysisRun(CODE);
    expect(dbMock.refundUsage).toHaveBeenCalledWith(`analysis_runs:${CODE}`);
    dbMock.getUsage.mockResolvedValue(3);
    expect(await demoQuota(CODE)).toEqual({ limited: true, used: 3, limit: 15, remaining: 12 });
    expect(dbMock.getUsage).toHaveBeenCalledWith(`analysis_runs:${CODE}`);
  });

  it("ohne/unbekannter Code: globaler Zähler (Positivkontrolle)", async () => {
    process.env.DEMO_RUN_LIMIT = "15";
    process.env.ACCESS_LINKS = `${CODE}:15`;
    dbMock.consumeUsage.mockResolvedValue(true);
    await reserveAnalysisRun(null);
    await reserveAnalysisRun("unbekannt_ABCDEFGH12345");
    expect(dbMock.consumeUsage).toHaveBeenNthCalledWith(1, "analysis_runs", 15);
    expect(dbMock.consumeUsage).toHaveBeenNthCalledWith(2, "analysis_runs", 15);
  });

  it("Parser: zu kurze/ungültige Codes ignoriert, kaputte Zahl sperrt (0)", () => {
    process.env.ACCESS_LINKS = `kurz:15, ${CODE}:abc ,bad code!xxxxxxxxxxxx:5`;
    const m = accessLinks();
    expect([...m.keys()]).toEqual([CODE]);
    expect(m.get(CODE)).toBe(0);
  });

  it("Cookie: nur gültige Codes werden anerkannt", () => {
    process.env.ACCESS_LINKS = `${CODE}:15`;
    expect(accessCodeFromCookies(`a=1; cwb_zugang=${CODE}`)).toBe(CODE);
    expect(accessCodeFromCookies("cwb_zugang=gefaelscht_ABCDEFGH1234")).toBeNull();
    expect(accessCodeFromCookies(undefined)).toBeNull();
  });
});

describe("Tokenstatistik (Kostenauswertung)", () => {
  it("Claude-Antwort: Ein-/Ausgabe-Tokens werden je Modell gezählt, auch ohne Budget", async () => {
    process.env.CLAUDE_MODEL = "claude-opus-5-5";
    dbMock.addUsage.mockResolvedValue(undefined);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1200, output_tokens: 340 } }),
    });
    await callLLM({ provider: "claude", messages: [{ role: "user", content: "x" }] });
    expect(dbMock.addUsage).toHaveBeenCalledWith("tok_in:claude-opus-5-5", 1200);
    expect(dbMock.addUsage).toHaveBeenCalledWith("tok_out:claude-opus-5-5", 340);
    delete process.env.CLAUDE_MODEL;
  });

  it("DB-Fehler bei der Statistik bricht den Lauf nicht ab", async () => {
    dbMock.addUsage.mockRejectedValue(new Error("DB weg"));
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 5, output_tokens: 5 } }),
    });
    await expect(callLLM({ provider: "claude", messages: [{ role: "user", content: "x" }] })).resolves.toBe("ok");
  });
});
