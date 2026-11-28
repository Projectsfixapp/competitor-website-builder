/**
 * Demo-/Pitch-Kontingent. Zwei unabhängige Sperren (Defense in Depth):
 *  1. DEMO_RUN_LIMIT  – maximale Anzahl gestarteter Analyse-Läufe (Route /api/analyze).
 *  2. LLM_CALL_LIMIT  – maximale Anzahl KI-Aufrufe insgesamt, direkt am LLM-Adapter.
 *     Greift auch bei Chat-Änderungen oder anderen Pfaden, die die Lauf-Sperre umgehen würden.
 * Ohne gesetzte Variable gibt es keine Grenze. Ist eine Grenze gesetzt und die DB nicht
 * erreichbar, wird blockiert (fail closed).
 */
import { consumeUsage, getUsage, refundUsage } from "./db";

export const RUN_COUNTER = "analysis_runs";
export const LLM_COUNTER = "llm_calls";

export class QuotaExceededError extends Error {
  constructor(public readonly counter: string) {
    super("Das Kontingent dieser Demo ist ausgeschöpft.");
    this.name = "QuotaExceededError";
  }
}

function limitFromEnv(name: string): number | null {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 0; // ungültig gesetzt => sperren statt öffnen
}

export const runLimit = () => limitFromEnv("DEMO_RUN_LIMIT");
export const llmCallLimit = () => limitFromEnv("LLM_CALL_LIMIT");

async function consumeOrDeny(counter: string, limit: number): Promise<boolean> {
  try {
    return await consumeUsage(counter, limit);
  } catch (err) {
    console.error(`[Usage] Zähler ${counter} nicht prüfbar, blockiere:`, err);
    return false;
  }
}

/** Vor jedem KI-Aufruf. Wirft QuotaExceededError, wenn das Budget erreicht ist. */
export async function enforceLlmCallBudget(): Promise<void> {
  const limit = llmCallLimit();
  if (limit === null) return;
  if (!(await consumeOrDeny(LLM_COUNTER, limit))) throw new QuotaExceededError(LLM_COUNTER);
}

/** Reserviert einen Analyse-Lauf. true = darf starten. */
export async function reserveAnalysisRun(): Promise<boolean> {
  const limit = runLimit();
  if (limit === null) return true;
  return consumeOrDeny(RUN_COUNTER, limit);
}

/** Gibt eine Reservierung zurück, wenn der Lauf doch nicht startet (z. B. 409). */
export async function releaseAnalysisRun(): Promise<void> {
  if (runLimit() === null) return;
  await refundUsage(RUN_COUNTER).catch((err) => console.error("[Usage] Rückgabe fehlgeschlagen:", err));
}

export interface DemoQuota {
  limited: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
}

export async function demoQuota(): Promise<DemoQuota> {
  const limit = runLimit();
  if (limit === null) return { limited: false, used: 0, limit: null, remaining: null };
  let used = limit; // fail closed
  try {
    used = await getUsage(RUN_COUNTER);
  } catch {
    // bleibt "ausgeschöpft"
  }
  return { limited: true, used, limit, remaining: Math.max(0, limit - used) };
}
