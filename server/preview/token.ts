import { createHmac, timingSafeEqual } from "crypto";
import { ENV } from "../_core/env";

/**
 * Kurzlebiger, signierter Preview-Zugriff (MASTER_BUILD_ORDER §9: "kurzlebige signierte Zugriffe").
 * Format: base64url(JSON) "." base64url(HMAC-SHA256). Der Token ist ein Bearer-Recht auf genau einen Build
 * (oder die Legacy-Fassung) und ersetzt Cookies: das Preview-iframe läuft ohne allow-same-origin.
 */
export const PREVIEW_TOKEN_TTL_MS = 30 * 60 * 1000;

export interface PreviewTokenPayload {
  /** Build-ID; bei kind "legacy" immer 0. */
  b: number;
  k: "build" | "legacy";
  p: number;
  /** Eingeloggter Nutzer, sonst null (anonyme Gratis-Vorschau). */
  u: number | null;
  /** Ablauf, ms seit Epoch. */
  exp: number;
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

function resolveSecret(secret?: string): string {
  const s = secret ?? ENV.cookieSecret;
  if (!s || s.length < 16) throw new Error("JWT_SECRET fehlt oder ist zu kurz für Preview-Token");
  return s;
}

function mac(data: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(data).digest();
}

export function signPreviewToken(
  input: Omit<PreviewTokenPayload, "exp"> & { ttlMs?: number; now?: number },
  secret?: string
): string {
  const { ttlMs, now, ...rest } = input;
  const payload: PreviewTokenPayload = { ...rest, exp: (now ?? Date.now()) + (ttlMs ?? PREVIEW_TOKEN_TTL_MS) };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${b64url(mac(body, resolveSecret(secret)))}`;
}

/** Liefert die Payload oder null (manipuliert, abgelaufen, kaputt). Vergleich timing-safe. */
export function verifyPreviewToken(token: string, opts: { secret?: string; now?: number } = {}): PreviewTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = mac(body, resolveSecret(opts.secret));
    const given = Buffer.from(sig, "base64url");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PreviewTokenPayload;
    if (
      !payload ||
      typeof payload.exp !== "number" ||
      typeof payload.p !== "number" ||
      typeof payload.b !== "number" ||
      (payload.k !== "build" && payload.k !== "legacy")
    ) {
      return null;
    }
    if ((opts.now ?? Date.now()) >= payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
