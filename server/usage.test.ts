// Harte Kostensperre am LLM-Adapter (Pitch: max. Aufrufe, danach keine Verbindung zu Claude).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dbMock = vi.hoisted(() => ({
  consumeUsage: vi.fn(),
  refundUsage: vi.fn(),
  getUsage: vi.fn(),
}));
vi.mock("./db", () => dbMock);

import { callLLM } from "./llmAdapter";
import { demoQuota, enforceLlmCallBudget, QuotaExceededError } from "./usage";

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
