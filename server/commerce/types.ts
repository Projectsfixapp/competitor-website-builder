/** Gemeinsame Typen für Commerce (kein Import von db.ts, damit db.ts sie nutzen kann). */
export type OfferKind = "onetime" | "care";
export type EntitlementKind = "download" | "care";

export interface GrantInput {
  projectId: number;
  userId: number;
  buildId: number;
  buildHash: string;
  kind: EntitlementKind;
  stripeSessionId: string;
  stripePaymentIntentId: string | null;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
}

/** Datenbeschreibung einer Rechteänderung; wird zusammen mit der Event-Deduplizierung in EINER Transaktion angewandt. */
export type EntitlementOp =
  | { op: "grant"; entitlement: GrantInput }
  | { op: "revokeBySubscription"; subscriptionId: string }
  | { op: "revokeByPaymentIntent"; paymentIntentId: string; kind: EntitlementKind };

export const OFFER_TO_KIND: Record<OfferKind, EntitlementKind> = { onetime: "download", care: "care" };
