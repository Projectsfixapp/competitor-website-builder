/**
 * Demo-/Pitch-Kontingent. Zwei unabhängige Sperren (Defense in Depth):
 *  1. DEMO_RUN_LIMIT  – maximale Anzahl gestarteter Analyse-Läufe (Route /api/analyze).
 *  2. LLM_CALL_LIMIT  – maximale Anzahl KI-Aufrufe insgesamt, direkt am LLM-Adapter.
 *     Greift auch bei Chat-Änderungen oder anderen Pfaden, die die Lauf-Sperre umgehen würden.
 * Ohne gesetzte Variable gibt es keine Grenze. Ist eine Grenze gesetzt und die DB nicht
 * erreichbar, wird blockiert (fail closed).
 */
import { accessLinks } from "./accessLinks";
import { addUsage, consumeUsage, getUsage, refundUsage } from "./db";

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

/**
 * Tokenstatistik je Modell (für die Kostenauswertung): Zähler tok_in:<modell>, tok_out:<modell>,
 * tok_cache_r:<modell>, tok_cache_w:<modell>. Best effort: ein DB-Fehler bricht keinen Lauf ab.
 */
export async function recordTokenUsage(
  model: string,
  t: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number }
): Promise<void> {
  const m = model.slice(0, 48);
  console.log(`[LLM-Usage] ${JSON.stringify({ model: m, ...t })}`);
  const parts: Array<[string, number | undefined]> = [
    [`tok_in:${m}`, t.input],
    [`tok_out:${m}`, t.output],
    [`tok_cache_r:${m}`, t.cacheRead],
    [`tok_cache_w:${m}`, t.cacheWrite],
  ];
  try {
    await Promise.all(parts.filter(([, n]) => (n ?? 0) > 0).map(([name, n]) => addUsage(name, n as number)));
  } catch (err) {
    console.error("[Usage] Tokenstatistik nicht gespeichert:", err);
  }
}

/** Vor jedem KI-Aufruf. Wirft QuotaExceededError, wenn das Budget erreicht ist. */
export async function enforceLlmCallBudget(): Promise<void> {
  const limit = llmCallLimit();
  if (limit === null) return;
  if (!(await consumeOrDeny(LLM_COUNTER, limit))) throw new QuotaExceededError(LLM_COUNTER);
}

/** Zähler + Grenze: mit gültigem Zugangscode (D-012) dessen eigenes Kontingent, sonst das globale. */
function runBudget(accessCode: string | null | undefined): { counter: string; limit: number | null } {
  if (accessCode) {
    const limit = accessLinks().get(accessCode);
    if (limit !== undefined) return { counter: `${RUN_COUNTER}:${accessCode}`, limit };
  }
  return { counter: RUN_COUNTER, limit: runLimit() };
}

/** Reserviert einen Analyse-Lauf. true = darf starten. */
export async function reserveAnalysisRun(accessCode?: string | null): Promise<boolean> {
  const { counter, limit } = runBudget(accessCode);
  if (limit === null) return true;
  return consumeOrDeny(counter, limit);
}

/** Gibt eine Reservierung zurück, wenn der Lauf doch nicht startet (z. B. 409). */
export async function releaseAnalysisRun(accessCode?: string | null): Promise<void> {
  const { counter, limit } = runBudget(accessCode);
  if (limit === null) return;
  await refundUsage(counter).catch((err) => console.error("[Usage] Rückgabe fehlgeschlagen:", err));
}

export interface DemoQuota {
  limited: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
}

export async function demoQuota(accessCode?: string | null): Promise<DemoQuota> {
  const { counter, limit } = runBudget(accessCode);
  if (limit === null) return { limited: false, used: 0, limit: null, remaining: null };
  let used = limit; // fail closed
  try {
    used = await getUsage(counter);
  } catch {
    // bleibt "ausgeschöpft"
  }
  return { limited: true, used, limit, remaining: Math.max(0, limit - used) };
}
