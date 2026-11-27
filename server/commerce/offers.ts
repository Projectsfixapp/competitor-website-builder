import type Stripe from "stripe";
import { getCommerceConfig, getStripe } from "./stripeClient";
import type { OfferKind } from "./types";

export interface OfferView {
  kind: OfferKind;
  available: boolean;
  /** Betrag in der kleinsten Währungseinheit (Stripe unit_amount); Formatierung im Client. */
  amount: number | null;
  currency: string | null;
  /** Nur bei Betreuung. */
  interval: string | null;
  intervalCount: number | null;
  /** "inclusive" | "exclusive" | "unspecified" laut Stripe-Price; null, wenn unbekannt. */
  taxBehavior: string | null;
}

export type OffersResult =
  | { connected: false; offers: [] }
  | { connected: true; offers: OfferView[] };

const TTL_MS = 60_000;
const priceCache = new Map<string, { at: number; view: Omit<OfferView, "kind"> }>();

const EMPTY: Omit<OfferView, "kind"> = {
  available: false,
  amount: null,
  currency: null,
  interval: null,
  intervalCount: null,
  taxBehavior: null,
};

export function clearOfferCache() {
  priceCache.clear();
}

async function loadPrice(stripe: Stripe, priceId: string): Promise<Omit<OfferView, "kind">> {
  const hit = priceCache.get(priceId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.view;
  let view: Omit<OfferView, "kind">;
  try {
    const price = await stripe.prices.retrieve(priceId);
    view = {
      // inaktive Preise oder Preise ohne feste Summe (custom_unit_amount) sind nicht kaufbar
      available: price.active && price.unit_amount !== null,
      amount: price.unit_amount,
      currency: price.currency,
      interval: price.recurring?.interval ?? null,
      intervalCount: price.recurring?.interval_count ?? null,
      taxBehavior: price.tax_behavior ?? null,
    };
  } catch (err) {
    console.error("[commerce] Preis konnte nicht geladen werden:", err instanceof Error ? err.message : err);
    return EMPTY; // nicht cachen: nächster Aufruf versucht es erneut
  }
  priceCache.set(priceId, { at: Date.now(), view });
  return view;
}

/** Beträge kommen live aus Stripe; nichts ist hartkodiert. Ohne Schlüssel: connected=false. */
export async function getOffers(stripe: Stripe | null = getStripe(), config = getCommerceConfig()): Promise<OffersResult> {
  if (!stripe) return { connected: false, offers: [] };
  const kinds: OfferKind[] = ["onetime", "care"];
  const offers = await Promise.all(
    kinds.map(async (kind): Promise<OfferView> => {
      const id = config.priceIds[kind];
      if (!id) return { kind, ...EMPTY };
      return { kind, ...(await loadPrice(stripe, id)) };
    })
  );
  return { connected: true, offers };
}
