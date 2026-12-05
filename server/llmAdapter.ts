/**
 * Universal LLM Adapter
 * Supports Google Gemini and Anthropic Claude.
 * Provider is selected per-request via the `provider` parameter.
 */

import { enforceLlmCallBudget, recordTokenUsage } from "./usage";

export type LLMProvider = "gemini" | "claude";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMOptions {
  provider: LLMProvider;
  messages: LLMMessage[];
  responseFormat?: "json" | "text";
  /** Output-Token-Obergrenze für diesen Aufruf. Standard: LLM_MAX_TOKENS bzw. 8192. */
  maxTokens?: number;
}

/** Ausgabe wurde vom Provider wegen des Token-Limits abgeschnitten — nie als gültiges Ergebnis verwenden. */
export class LLMTruncatedError extends Error {
  constructor(
    public readonly provider: LLMProvider,
    public readonly maxTokens: number
  ) {
    super(`LLM-Antwort (${provider}) am Token-Limit ${maxTokens} abgeschnitten`);
    this.name = "LLMTruncatedError";
  }
}

/** Prüft über den Namen statt instanceof — robust auch bei doppelt geladenen Modulen (Bundles, Test-Mocks). */
export function isLLMTruncatedError(err: unknown): err is LLMTruncatedError {
  return err instanceof Error && err.name === "LLMTruncatedError";
}

const DEFAULT_MAX_TOKENS = 8192;

export function resolveMaxTokens(requested?: number): number {
  const fromEnv = Number(process.env.LLM_MAX_TOKENS);
  const value = requested ?? (Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_MAX_TOKENS);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`Ungültiges maxTokens: ${value}`);
  return value;
}

/** Modellnamen kommen aus der Umgebung; die Fallbacks entsprechen dem bisherigen Verhalten. */
export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}
export function claudeModel(): string {
  return process.env.CLAUDE_MODEL || "claude-sonnet-4-5";
}

// ─── Google Gemini ────────────────────────────────────────────────────────────

async function callGemini(messages: LLMMessage[], responseFormat: "json" | "text", maxTokens: number): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY nicht gesetzt");

  // Separate system prompt from conversation
  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages.filter((m) => m.role !== "system");

  const body: Record<string, unknown> = {
    contents: userMessages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: maxTokens,
      ...(responseFormat === "json" ? { responseMimeType: "application/json" } : {}),
    },
  };

  if (systemMsg) {
    body.systemInstruction = { parts: [{ text: systemMsg.content }] };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel())}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API Fehler ${res.status}: ${err.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  };
  await recordTokenUsage("gemini", {
    input: data.usageMetadata?.promptTokenCount,
    output: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
  });
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === "MAX_TOKENS") throw new LLMTruncatedError("gemini", maxTokens);
  return (candidate?.content?.parts ?? []).map((p) => p.text ?? "").join("");
}

// ─── Anthropic Claude ─────────────────────────────────────────────────────────

async function callClaude(messages: LLMMessage[], responseFormat: "json" | "text", maxTokens: number): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY nicht gesetzt");

  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages.filter((m) => m.role !== "system");

  const systemPrompt = responseFormat === "json"
    ? `${systemMsg?.content ?? ""}\n\nAntworte AUSSCHLIESSLICH mit validem JSON – kein Markdown, keine Erklärungen.`
    : (systemMsg?.content ?? "");

  const body = {
    model: claudeModel(),
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: userMessages.map((m) => ({ role: m.role, content: m.content })),
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Claude API Fehler ${res.status}: ${err.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    stop_reason?: string;
    content?: Array<{ type: string; text?: string }>;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
    };
  };
  // Vor der Abbruchprüfung: auch abgeschnittene Antworten werden berechnet.
  await recordTokenUsage(body.model, {
    input: data.usage?.input_tokens,
    output: data.usage?.output_tokens,
    cacheRead: data.usage?.cache_read_input_tokens,
    cacheWrite: data.usage?.cache_creation_input_tokens,
  });
  if (data.stop_reason === "max_tokens") throw new LLMTruncatedError("claude", maxTokens);
  return (data.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
}

// ─── Universal Dispatcher ─────────────────────────────────────────────────────

export async function callLLM(opts: LLMOptions): Promise<string> {
  // Harte Kostensperre (Demo/Pitch): ohne Budget kein Aufruf an den Anbieter.
  await enforceLlmCallBudget();
  const { provider, messages, responseFormat = "text" } = opts;
  const maxTokens = resolveMaxTokens(opts.maxTokens);

  let raw: string;
  switch (provider) {
    case "gemini":
      raw = await callGemini(messages, responseFormat, maxTokens);
      break;
    default:
      raw = await callClaude(messages, responseFormat, maxTokens);
  }

  // Strip markdown code fences if present
  return raw
    .replace(/^```(?:json|html)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

// ─── Provider Labels ──────────────────────────────────────────────────────────

export const PROVIDER_LABELS: Record<LLMProvider, string> = {
  gemini: "Google Gemini 2.5 Flash",
  claude: "Anthropic Claude",
};

export const PROVIDER_DESCRIPTIONS: Record<LLMProvider, string> = {
  gemini: "Schnell & günstig. Benötigt GEMINI_API_KEY.",
  claude: "Bester HTML-Output. Benötigt ANTHROPIC_API_KEY.",
};
