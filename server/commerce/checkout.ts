import type Stripe from "stripe";
import { getCommerceConfig } from "./stripeClient";
import type { OfferKind } from "./types";

export interface CheckoutInput {
  offer: OfferKind;
  userId: number;
  userEmail: string | null;
  projectId: number;
  buildId: number;
  buildHash: string;
  /** Bereits aufgelöste Basis-URL der App (ohne abschließenden Schrägstrich). */
  appUrl: string;
}

export class CheckoutConfigError extends Error {}

/**
 * Erzeugt die Checkout Session serverseitig. Der Preis kommt AUSSCHLIESSLICH aus der Umgebung
 * (STRIPE_PRICE_ONETIME / STRIPE_PRICE_CARE); es gibt keinen Eingabeweg für Beträge oder Preis-IDs vom Client.
 * Metadaten (projectId, buildId, buildHash, userId, offer) liegen auf Session UND PaymentIntent bzw. Subscription,
 * damit Refund-/Kündigungs-Events zugeordnet werden können.
 */
export async function createCheckoutSession(stripe: Stripe, input: CheckoutInput, config = getCommerceConfig()) {
  const priceId = config.priceIds[input.offer];
  if (!priceId) throw new CheckoutConfigError("Für dieses Angebot ist kein Preis konfiguriert.");

  const metadata = {
    projectId: String(input.projectId),
    buildId: String(input.buildId),
    buildHash: input.buildHash,
    userId: String(input.userId),
    offer: input.offer,
  };
  const successUrl = `${input.appUrl}/project/${input.projectId}/preview?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${input.appUrl}/project/${input.projectId}/preview?checkout=cancel`;

  const base = {
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: String(input.userId),
    ...(input.userEmail ? { customer_email: input.userEmail } : {}),
    metadata,
  };

  const session =
    input.offer === "onetime"
      ? await stripe.checkout.sessions.create({ ...base, mode: "payment", payment_intent_data: { metadata } })
      : await stripe.checkout.sessions.create({ ...base, mode: "subscription", subscription_data: { metadata } });

  if (!session.url) throw new Error("Stripe lieferte keine Checkout-URL.");
  return { url: session.url, sessionId: session.id };
}
