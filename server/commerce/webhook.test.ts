import express from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import type Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { EntitlementOp } from "./types";
import { createWebhookHandler, processStripeEvent, type WebhookDeps } from "./webhook";

// In-Memory-Nachbau von db.applyStripeEvent (Dedup + Rechte) für Verhaltenstests
interface Ent {
  sessionId: string;
  kind: string;
  status: "active" | "revoked";
  pi: string | null;
  sub: string | null;
}
let seen: Set<string>;
let ents: Map<string, Ent>;
const applyStripeEvent = vi.fn(async (event: { id: string; type: string }, ops: EntitlementOp[]) => {
  if (seen.has(event.id)) return "duplicate" as const;
  seen.add(event.id);
  for (const op of ops) {
    if (op.op === "grant") {
      const e = op.entitlement;
      if (!ents.has(e.stripeSessionId)) {
        ents.set(e.stripeSessionId, { sessionId: e.stripeSessionId, kind: e.kind, status: "active", pi: e.stripePaymentIntentId, sub: e.stripeSubscriptionId });
      }
    } else if (op.op === "revokeBySubscription") {
      for (const e of ents.values()) if (e.sub === op.subscriptionId) e.status = "revoked";
    } else {
      for (const e of ents.values()) if (e.pi === op.paymentIntentId && e.kind === op.kind) e.status = "revoked";
    }
  }
  return "processed" as const;
});

const deps: WebhookDeps = {
  applyStripeEvent,
  getSiteBuild: async id => (id === 5 ? { id: 5, projectId: 7, buildHash: "h".repeat(64) } : undefined),
  getProjectById: async id => (id === 7 ? { id: 7, userId: 3 } : undefined),
};

const metadata = (over: Record<string, string> = {}) => ({
  projectId: "7",
  buildId: "5",
  buildHash: "h".repeat(64),
  userId: "3",
  offer: "onetime",
  ...over,
});
const session = (over: Partial<Stripe.Checkout.Session> = {}) =>
  ({
    id: "cs_test_1",
    object: "checkout.session",
    mode: "payment",
    payment_status: "paid",
    payment_intent: "pi_1",
    subscription: null,
    customer: "cus_1",
    metadata: metadata(),
    ...over,
  }) as unknown as Stripe.Checkout.Session;
const event = (type: string, object: unknown, id = `evt_${type}_${Math.random()}`) =>
  ({ id, type, data: { object } }) as unknown as Stripe.Event;

describe("processStripeEvent", () => {
  beforeEach(() => {
    seen = new Set();
    ents = new Map();
    applyStripeEvent.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("checkout.session.completed + paid ⇒ download-Recht", async () => {
    expect(await processStripeEvent(event("checkout.session.completed", session()), deps)).toBe("processed");
    expect([...ents.values()]).toEqual([{ sessionId: "cs_test_1", kind: "download", status: "active", pi: "pi_1", sub: null }]);
  });

  it("Duplikat (gleiche event.id) wird nur einmal verarbeitet", async () => {
    const e = event("checkout.session.completed", session(), "evt_dup");
    expect(await processStripeEvent(e, deps)).toBe("processed");
    expect(await processStripeEvent(e, deps)).toBe("duplicate");
    expect(ents.size).toBe(1);
  });

  it("unbezahlte asynchrone Session schaltet nichts frei; async_payment_succeeded schon", async () => {
    const pending = session({ payment_status: "unpaid" });
    await processStripeEvent(event("checkout.session.completed", pending), deps);
    expect(ents.size).toBe(0);
    await processStripeEvent(event("checkout.session.async_payment_succeeded", session()), deps);
    expect(ents.size).toBe(1);
    expect([...ents.values()][0].status).toBe("active");
  });

  it("async_payment_failed gewährt nichts", async () => {
    await processStripeEvent(event("checkout.session.async_payment_failed", session({ payment_status: "unpaid" })), deps);
    expect(ents.size).toBe(0);
  });

  it("Abo: completed ⇒ care; customer.subscription.deleted ⇒ care revoked", async () => {
    const sub = session({
      id: "cs_test_sub",
      mode: "subscription",
      payment_intent: null,
      subscription: "sub_1",
      metadata: metadata({ offer: "care" }),
    });
    await processStripeEvent(event("checkout.session.completed", sub), deps);
    expect([...ents.values()][0]).toMatchObject({ kind: "care", status: "active", sub: "sub_1" });
    await processStripeEvent(event("customer.subscription.deleted", { id: "sub_1" }), deps);
    expect([...ents.values()][0].status).toBe("revoked");
  });

  it("subscription.updated nur bei canceled/unpaid/incomplete_expired widerrufen", async () => {
    const sub = session({ id: "cs_s2", mode: "subscription", payment_intent: null, subscription: "sub_2", metadata: metadata({ offer: "care" }) });
    await processStripeEvent(event("checkout.session.completed", sub), deps);
    expect(await processStripeEvent(event("customer.subscription.updated", { id: "sub_2", status: "active" }), deps)).toBe("ignored");
    expect([...ents.values()][0].status).toBe("active");
    await processStripeEvent(event("customer.subscription.updated", { id: "sub_2", status: "unpaid" }), deps);
    expect([...ents.values()][0].status).toBe("revoked");
  });

  it("charge.refunded (vollständig) widerruft download; Teilerstattung nicht", async () => {
    await processStripeEvent(event("checkout.session.completed", session()), deps);
    const partial = { id: "ch_1", payment_intent: "pi_1", refunded: false, amount_refunded: 500 };
    expect(await processStripeEvent(event("charge.refunded", partial), deps)).toBe("ignored");
    expect([...ents.values()][0].status).toBe("active");
    await processStripeEvent(event("charge.refunded", { ...partial, refunded: true }), deps);
    expect([...ents.values()][0].status).toBe("revoked");
  });

  it("Refund eines anderen PaymentIntents lässt das Recht unberührt", async () => {
    await processStripeEvent(event("checkout.session.completed", session()), deps);
    await processStripeEvent(event("charge.refunded", { id: "ch_x", payment_intent: "pi_OTHER", refunded: true }), deps);
    expect([...ents.values()][0].status).toBe("active");
  });

  it.each([
    ["fremder Käufer", { userId: "99" }],
    ["falscher Build-Hash", { buildHash: "x".repeat(64) }],
    ["Build eines anderen Projekts", { projectId: "8" }],
    ["unbekanntes Angebot", { offer: "gratis" }],
    ["Angebot passt nicht zum Modus", { offer: "care" }],
    ["Metadaten kaputt", { buildId: "abc" }],
  ])("vergibt kein Recht bei %s", async (_n, over) => {
    await processStripeEvent(event("checkout.session.completed", session({ metadata: metadata(over) })), deps);
    expect(ents.size).toBe(0);
    expect(console.error).toHaveBeenCalled();
  });

  it("ignoriert irrelevante Event-Typen ohne DB-Zugriff", async () => {
    expect(await processStripeEvent(event("invoice.paid", {}), deps)).toBe("ignored");
    expect(applyStripeEvent).not.toHaveBeenCalled();
  });
});

describe("Webhook-Route (HTTP)", () => {
  let server: Server;
  let url = "";
  const stripeMock = {
    webhooks: {
      constructEvent: (payload: Buffer, sig: string) => {
        if (sig !== "t=1,v1=gut") throw new Error("No signatures found matching the expected signature");
        return JSON.parse(payload.toString("utf8"));
      },
    },
  } as unknown as Stripe;

  beforeAll(async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_dummy";
    seen = new Set();
    ents = new Map();
    const app = express();
    // wie in index.ts: raw VOR json
    app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), createWebhookHandler(deps, stripeMock));
    app.use(express.json());
    await new Promise<void>(r => {
      server = app.listen(0, "127.0.0.1", () => r());
    });
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/stripe/webhook`;
  });
  afterAll(() => new Promise<void>(r => server.close(() => r())));

  const post = (body: unknown, sig?: string) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json", ...(sig ? { "stripe-signature": sig } : {}) }, body: JSON.stringify(body) });

  it("falsche oder fehlende Signatur ⇒ 400 und keine Verarbeitung", async () => {
    const e = event("checkout.session.completed", session());
    expect((await post(e, "t=1,v1=schlecht")).status).toBe(400);
    expect((await post(e)).status).toBe(400);
    expect(ents.size).toBe(0);
  });

  it("gültige Signatur ⇒ 200 und Recht; Wiederholung ⇒ 200 duplicate", async () => {
    const e = event("checkout.session.completed", session({ id: "cs_http" }), "evt_http_1");
    const r1 = await post(e, "t=1,v1=gut");
    expect(r1.status).toBe(200);
    expect((await r1.json()).result).toBe("processed");
    const r2 = await post(e, "t=1,v1=gut");
    expect((await r2.json()).result).toBe("duplicate");
    expect(ents.get("cs_http")?.status).toBe("active");
  });

  it("DB-Fehler ⇒ 500, damit Stripe wiederholt", async () => {
    applyStripeEvent.mockRejectedValueOnce(new Error("db down"));
    const res = await post(event("customer.subscription.deleted", { id: "sub_z" }, "evt_err"), "t=1,v1=gut");
    expect(res.status).toBe(500);
  });

  it("ohne Stripe-Konfiguration ⇒ 503", async () => {
    const app = express();
    app.post("/w", express.raw({ type: "application/json" }), createWebhookHandler(deps, null));
    const s = await new Promise<Server>(r => {
      const srv = app.listen(0, "127.0.0.1", () => r(srv));
    });
    const res = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/w`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(res.status).toBe(503);
    await new Promise<void>(r => s.close(() => r()));
  });
});
