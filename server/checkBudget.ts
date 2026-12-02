/**
 * Drossel für die URL-Vorabprüfung (projects.checkUrls). Die Prüfung ruft fremde Seiten ab, ohne Kontingent;
 * ohne Drossel ließe sie sich als Abruf-Werkzeug missbrauchen. Prozesslokal (eine App-Instanz), Fenster 10 min.
 */
const WINDOW_MS = 10 * 60 * 1000;
export const PER_CLIENT_LIMIT = 40; // URL-Prüfungen je Besucher und Fenster
export const GLOBAL_LIMIT = 600; // URL-Prüfungen insgesamt je Fenster

type Bucket = { start: number; used: number };
const buckets = new Map<string, Bucket>();

function take(key: string, n: number, limit: number, now: number): boolean {
  const b = buckets.get(key);
  if (!b || now - b.start >= WINDOW_MS) {
    if (n > limit) return false;
    buckets.set(key, { start: now, used: n });
    return true;
  }
  if (b.used + n > limit) return false;
  b.used += n;
  return true;
}

/** Bucht `n` Prüfungen für alle übergebenen Schlüssel (Besucher, IP) und das Gesamtbudget, oder keine. */
export function takeCheckBudget(keys: string[], n: number, now = Date.now()): boolean {
  if (buckets.size > 10_000) {
    for (const [k, b] of Array.from(buckets)) if (now - b.start >= WINDOW_MS) buckets.delete(k);
  }
  const all = [...keys.map((k) => ({ k, limit: PER_CLIENT_LIMIT })), { k: "__global__", limit: GLOBAL_LIMIT }];
  // Erst prüfen, dann buchen: kein Teilverbrauch, wenn ein Schlüssel voll ist.
  for (const { k, limit } of all) {
    const b = buckets.get(k);
    const used = b && now - b.start < WINDOW_MS ? b.used : 0;
    if (used + n > limit) return false;
  }
  for (const { k, limit } of all) take(k, n, limit, now);
  return true;
}

/** Nur für Tests. */
export function resetCheckBudget(): void {
  buckets.clear();
}

/**
 * Client-IP hinter Caddy: Caddy hängt die echte Adresse als LETZTEN Eintrag an X-Forwarded-For an;
 * vordere Einträge kann der Client selbst setzen und zählen deshalb nicht.
 */
export function clientIp(headers: Record<string, string | string[] | undefined>, fallback?: string): string {
  const raw = headers["x-forwarded-for"];
  const xff = Array.isArray(raw) ? raw.join(",") : raw;
  const last = xff?.split(",").map((s) => s.trim()).filter(Boolean).pop();
  return last || fallback || "?";
}
