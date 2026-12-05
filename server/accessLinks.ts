/**
 * Zugangslinks (D-012): je Link ein eigenes Lauf-Kontingent, damit ein Test-Link nicht das
 * Kontingent anderer Testkunden aufbraucht.
 *
 *   ACCESS_LINKS="<code>:<läufe>,<code>:<läufe>"   (Code 16–40 Zeichen, [A-Za-z0-9_-])
 *   Link: <PUBLIC_APP_URL>/z/<code>  → setzt Cookie, leitet auf /new
 *
 * Ohne gültigen Code gilt weiter das globale Kontingent (DEMO_RUN_LIMIT). Die globale
 * KI-Aufruf-Sperre (LLM_CALL_LIMIT) bleibt zusätzlich bestehen.
 */
import type { Express } from "express";
import { parse as parseCookieHeader } from "cookie";
import { getSessionCookieOptions } from "./_core/cookies";

export const ACCESS_COOKIE = "cwb_zugang";
const CODE_RE = /^[A-Za-z0-9_-]{16,40}$/;
const COOKIE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/** Liest ACCESS_LINKS bei jedem Aufruf (Env-Änderung wirkt nach Neustart, Tests können setzen). */
export function accessLinks(): Map<string, number> {
  const out = new Map<string, number>();
  for (const part of (process.env.ACCESS_LINKS ?? "").split(",")) {
    const [code, raw] = part.trim().split(":");
    if (!code || !CODE_RE.test(code)) continue;
    const n = Number(raw);
    // ungültige Zahl => 0 Läufe (sperren statt öffnen)
    out.set(code, Number.isInteger(n) && n >= 0 ? n : 0);
  }
  return out;
}

/** Gültiger Zugangscode aus dem Cookie-Header, sonst null. */
export function accessCodeFromCookies(cookieHeader: string | undefined): string | null {
  const code = parseCookieHeader(cookieHeader ?? "")[ACCESS_COOKIE];
  return code && accessLinks().has(code) ? code : null;
}

export function registerAccessLinkRoute(app: Express): void {
  app.get("/z/:code", (req, res) => {
    const code = req.params.code ?? "";
    if (!CODE_RE.test(code) || !accessLinks().has(code)) {
      res.redirect(302, "/");
      return;
    }
    res.cookie(ACCESS_COOKIE, code, { ...getSessionCookieOptions(req), maxAge: COOKIE_MAX_AGE_MS });
    res.redirect(302, "/new");
  });
}
