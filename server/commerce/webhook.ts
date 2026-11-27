import express, { type Express, type Request, type Response } from "express";
import type Stripe from "stripe";
import { getCommerceConfig, getStripe } from "./stripeClient";
import type { EntitlementOp, OfferKind } from "./types";
import { OFFER_TO_KIND } from "./types";

export interface WebhookDeps {
  applyStripeEvent(event: { id: string; type: string }, ops: EntitlementOp[]): Promise<"processed" | "duplicate">;
  getSiteBuild(id: number): Promise<{ id: number; projectId: number; buildHash: string } | undefined>;
  getProjectById(id: number): Promise<{ id: number; userId: number | null } | undefined>;
}

const str = (v: string | { id: string } | null | undefined): string | null =>
  v == null ? null : typeof v === "string" ? v : v.id;

/**
 * Leitet aus einer bereits SIGNATUR-GEPRÜFTEN Checkout Session die Rechte ab. Prüft zusätzlich serverseitig:
 * Metadaten vollständig, Angebot passt zum Session-Modus, Build gehört zum Projekt und Hash stimmt, Projekt gehört dem Nutzer.
 */
async function grantFromSession(session: Stripe.Checkout.Session, deps: WebhookDeps): Promise<EntitlementOp[]> {
  const md = session.metadata ?? {};
  const offer = md.offer as OfferKind | undefined;
  const projectId = Number(md.projectId);
  const buildId = Number(md.buildId);
  const userId = Number(md.userId);
  const reject = (why: string): EntitlementOp[] => {
    // Geld kann geflossen sein, ohne dass ein Recht entsteht -> laut loggen (manuelle Klärung nötig).
    console.error(`[stripe] Checkout ${session.id} bezahlt, aber kein Recht vergeben: ${why}`);
    return [];
  };
  if (offer !== "onetime" && offer !== "care") return reject("offer fehlt/ungültig");
  if (![projectId, buildId, userId].every(Number.isInteger)) return reject("Metadaten unvollständig");
  if ((offer === "onetime") !== (session.mode === "payment") || (offer === "care") !== (session.mode === "subscription")) {
    return reject("offer passt nicht zum Session-Modus");
  }
  const build = await deps.getSiteBuild(buildId);
  if (!build || build.projectId !== projectId || build.buildHash !== md.buildHash) return reject("Build passt nicht");
  const project = await deps.getProjectById(projectId);
  if (!project || project.userId !== userId) return reject("Projekt gehört nicht dem Käufer");

  return [
    {
      op: "grant",
      entitlement: {
        projectId,
        userId,
        buildId,
        buildHash: build.buildHash,
        kind: OFFER_TO_KIND[offer],
        stripeSessionId: session.id,
        stripePaymentIntentId: str(session.payment_intent),
        stripeSubscriptionId: str(session.subscription),
        stripeCustomerId: str(session.customer),
      },
    },
  ];
}

/** Zahlung gilt erst als erfolgt, wenn Stripe es sagt: payment=paid; Abo=paid bzw. no_payment_required (z. B. Testphase). */
function isSettled(session: Stripe.Checkout.Session): boolean {
  if (session.payment_status === "paid") return true;
  return session.mode === "subscription" && session.payment_status === "no_payment_required";
}

export async function processStripeEvent(
  event: Stripe.Event,
  deps: WebhookDeps
): Promise<"processed" | "duplicate" | "ignored"> {
  let ops: EntitlementOp[];
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      // completed + unpaid = asynchrone Zahlart (z. B. Überweisung), wartet auf async_payment_succeeded
      ops = isSettled(session) ? await grantFromSession(session, deps) : [];
      break;
    }
    case "checkout.session.async_payment_failed":
      ops = [];
      break;
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      ops = [{ op: "revokeBySubscription", subscriptionId: sub.id }];
      break;
    }
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      if (sub.status === "canceled" || sub.status === "unpaid" || sub.status === "incomplete_expired") {
        ops = [{ op: "revokeBySubscription", subscriptionId: sub.id }];
      } else {
        return "ignored";
      }
      break;
    }
    case "charge.refunded": {
      const charge = event.data.object as Stripe.Charge;
      const pi = str(charge.payment_intent);
      // charge.refunded === true heißt VOLLSTÄNDIG erstattet; Teilerstattungen entziehen nichts.
      if (!charge.refunded || !pi) return "ignored";
      ops = [{ op: "revokeByPaymentIntent", paymentIntentId: pi, kind: "download" }];
      break;
    }
    default:
      return "ignored";
  }
  return deps.applyStripeEvent({ id: event.id, type: event.type }, ops);
}

export function createWebhookHandler(deps: WebhookDeps, stripeOverride?: Stripe | null) {
  return async function webhookHandler(req: Request, res: Response) {
    const config = getCommerceConfig();
    const stripe = stripeOverride === undefined ? getStripe(config) : stripeOverride;
    if (!stripe || !config.webhookSecret) {
      res.status(503).json({ error: "Zahlung nicht verbunden" });
      return;
    }
    const signature = req.header("stripe-signature");
    if (!signature || !Buffer.isBuffer(req.body)) {
      res.status(400).json({ error: "Signatur fehlt" });
      return;
    }
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, signature, config.webhookSecret);
    } catch {
      res.status(400).json({ error: "Signatur ungültig" });
      return;
    }
    try {
      const result = await processStripeEvent(event, deps);
      res.status(200).json({ received: true, result });
    } catch (err) {
      console.error("[stripe] Verarbeitung fehlgeschlagen:", event.id, err instanceof Error ? err.message : err);
      res.status(500).json({ error: "Verarbeitung fehlgeschlagen" }); // Stripe wiederholt
    }
  };
}

/** MUSS vor express.json() registriert werden: constructEvent braucht den unveränderten Raw Body. */
export function registerStripeWebhook(app: Express, deps?: WebhookDeps) {
  const resolved: WebhookDeps =
    deps ??
    {
      async applyStripeEvent(event, ops) {
        const { applyStripeEvent } = await import("../db");
        return applyStripeEvent(event, ops);
      },
      async getSiteBuild(id) {
        const { getSiteBuild } = await import("../db");
        return getSiteBuild(id);
      },
      async getProjectById(id) {
        const { getProjectById } = await import("../db");
        return getProjectById(id);
      },
    };
  app.post("/api/stripe/webhook", express.raw({ type: "application/json", limit: "1mb" }), createWebhookHandler(resolved));
}
