import Stripe from "stripe";
import type { OfferKind } from "./types";

/**
 * Stripe-Konfiguration ausschließlich aus der Umgebung (zur Aufrufzeit gelesen, testbar):
 *   STRIPE_SECRET_KEY        sk_test_… (Live-Schlüssel werden abgelehnt, außer STRIPE_ALLOW_LIVE=true)
 *   STRIPE_WEBHOOK_SECRET    whsec_…
 *   STRIPE_PRICE_ONETIME     price_… (Einmalpreis mit Download)
 *   STRIPE_PRICE_CARE        price_… (Betreuung, wiederkehrend)
 *   PUBLIC_APP_URL           https://app.example.de (Basis für success/cancel-URLs)
 */
export interface CommerceConfig {
  secretKey: string;
  webhookSecret: string;
  priceIds: Record<OfferKind, string>;
  appUrl: string;
  /** true, wenn ein Schlüssel gesetzt ist, der verwendet werden darf (Testmode, oder Live ausdrücklich erlaubt). */
  usable: boolean;
  /** Warum nicht nutzbar (für Logs, nie Schlüssel enthalten). */
  reason: "ok" | "no_key" | "live_key_blocked";
}

export function getCommerceConfig(env: NodeJS.ProcessEnv = process.env): CommerceConfig {
  const secretKey = (env.STRIPE_SECRET_KEY ?? "").trim();
  const isLive = /^(sk|rk)_live_/.test(secretKey);
  const allowLive = env.STRIPE_ALLOW_LIVE === "true";
  let reason: CommerceConfig["reason"] = "ok";
  if (!secretKey) reason = "no_key";
  else if (isLive && !allowLive) reason = "live_key_blocked";
  return {
    secretKey,
    webhookSecret: (env.STRIPE_WEBHOOK_SECRET ?? "").trim(),
    priceIds: {
      onetime: (env.STRIPE_PRICE_ONETIME ?? "").trim(),
      care: (env.STRIPE_PRICE_CARE ?? "").trim(),
    },
    appUrl: (env.PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, ""),
    usable: reason === "ok",
    reason,
  };
}

let cached: { key: string; client: Stripe } | null = null;

/** Stripe-Client oder null, wenn nicht verbunden. API-Version: Standard des installierten SDK (nicht überschrieben). */
export function getStripe(config = getCommerceConfig()): Stripe | null {
  if (!config.usable) return null;
  if (!cached || cached.key !== config.secretKey) {
    cached = { key: config.secretKey, client: new Stripe(config.secretKey, { maxNetworkRetries: 2 }) };
  }
  return cached.client;
}
