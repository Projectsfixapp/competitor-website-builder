import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { makeFixtureArtifact } from "../preview/fixture";
import { verifyPreviewToken } from "../preview/token";

const stripeMock = vi.hoisted(() => ({
  sessionsCreate: vi.fn(),
  pricesRetrieve: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    checkout = { sessions: { create: stripeMock.sessionsCreate } };
    prices = { retrieve: stripeMock.pricesRetrieve };
    webhooks = { constructEvent: vi.fn() };
  },
}));

const artifact = makeFixtureArtifact();
const dbMock = vi.hoisted(() => ({
  getProjectById: vi.fn(),
  getLatestSiteBuild: vi.fn(),
  getGeneratedWebsite: vi.fn(),
  getActiveEntitlement: vi.fn(),
}));
vi.mock("../db", () => dbMock);

import { clearOfferCache } from "./offers";
import { siteRouter } from "./siteRouter";

const ownerProject = { id: 7, userId: 3, anonymousId: null, name: "Meine Seite" };
const build = { id: 5, projectId: 7, buildHash: artifact.buildHash, artifact: JSON.stringify(artifact), status: "draft" };
const ctxFor = (user: { id: number; email?: string } | null, anonymousId = "anon-1"): TrpcContext =>
  ({
    user: user ? { id: user.id, email: user.email ?? "k@example.de" } : null,
    anonymousId,
    req: { protocol: "https", get: () => "app.example.de" },
    res: {},
  }) as unknown as TrpcContext;

beforeEach(() => {
  vi.restoreAllMocks();
  for (const f of Object.values(dbMock)) f.mockReset();
  stripeMock.sessionsCreate.mockReset();
  stripeMock.pricesRetrieve.mockReset();
  clearOfferCache();
  process.env.JWT_SECRET = "";
  process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
  process.env.STRIPE_PRICE_ONETIME = "price_ENV_ONETIME";
  process.env.STRIPE_PRICE_CARE = "price_ENV_CARE";
  process.env.PUBLIC_APP_URL = "";
  dbMock.getProjectById.mockResolvedValue(ownerProject);
  dbMock.getLatestSiteBuild.mockResolvedValue(build);
  dbMock.getActiveEntitlement.mockResolvedValue(undefined);
});

describe("site.checkout", () => {
  it("nutzt den Preis aus der Umgebung, nie einen Client-Preis (Einmalkauf ⇒ mode payment)", async () => {
    stripeMock.sessionsCreate.mockResolvedValue({ id: "cs_test_1", url: "https://checkout.stripe.test/c/1" });
    const caller = siteRouter.createCaller(ctxFor({ id: 3 }));
    // Der Client versucht, einen eigenen Preis einzuschleusen: Zod-Schema kennt das Feld nicht, es wird verworfen.
    const out = await caller.checkout({ projectId: 7, offer: "onetime", priceId: "price_HACK", amount: 1 } as never);
    expect(out.url).toBe("https://checkout.stripe.test/c/1");
    const params = stripeMock.sessionsCreate.mock.calls[0][0];
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_ENV_ONETIME", quantity: 1 }]);
    expect(JSON.stringify(params)).not.toContain("price_HACK");
    expect(params.metadata).toEqual({ projectId: "7", buildId: "5", buildHash: artifact.buildHash, userId: "3", offer: "onetime" });
    expect(params.payment_intent_data.metadata).toEqual(params.metadata);
    expect(params.success_url).toBe("https://app.example.de/project/7/preview?checkout=success&session_id={CHECKOUT_SESSION_ID}");
    expect(params.cancel_url).toBe("https://app.example.de/project/7/preview?checkout=cancel");
    expect(params.client_reference_id).toBe("3");
  });

  it("Betreuung ⇒ mode subscription mit Env-Preis und Metadaten an der Subscription", async () => {
    stripeMock.sessionsCreate.mockResolvedValue({ id: "cs_test_2", url: "https://checkout.stripe.test/c/2" });
    await siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "care" });
    const params = stripeMock.sessionsCreate.mock.calls[0][0];
    expect(params.mode).toBe("subscription");
    expect(params.line_items[0].price).toBe("price_ENV_CARE");
    expect(params.subscription_data.metadata.offer).toBe("care");
  });

  it("ohne Stripe-Schlüssel ⇒ PRECONDITION_FAILED 'Zahlung nicht verbunden'", async () => {
    process.env.STRIPE_SECRET_KEY = "";
    await expect(siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message: "Zahlung nicht verbunden.",
    });
    expect(stripeMock.sessionsCreate).not.toHaveBeenCalled();
  });

  it("lehnt Live-Schlüssel ab (nur Testmode)", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_dummy";
    delete process.env.STRIPE_ALLOW_LIVE;
    await expect(siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(stripeMock.sessionsCreate).not.toHaveBeenCalled();
  });

  it("fehlende Preis-ID, fremdes Projekt, ohne Build, bereits gekauft, nicht angemeldet", async () => {
    process.env.STRIPE_PRICE_ONETIME = "";
    await expect(siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    process.env.STRIPE_PRICE_ONETIME = "price_ENV_ONETIME";
    await expect(siteRouter.createCaller(ctxFor({ id: 4 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    dbMock.getLatestSiteBuild.mockResolvedValueOnce(undefined);
    await expect(siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    dbMock.getActiveEntitlement.mockResolvedValueOnce({ id: 1 });
    await expect(siteRouter.createCaller(ctxFor({ id: 3 })).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(siteRouter.createCaller(ctxFor(null)).checkout({ projectId: 7, offer: "onetime" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(stripeMock.sessionsCreate).not.toHaveBeenCalled();
  });
});

describe("site.offers", () => {
  it("ohne Schlüssel ⇒ { connected: false }", async () => {
    process.env.STRIPE_SECRET_KEY = "";
    expect(await siteRouter.createCaller(ctxFor(null)).offers()).toEqual({ connected: false, offers: [] });
  });

  it("liest Beträge live aus Stripe (nichts hartkodiert)", async () => {
    stripeMock.pricesRetrieve.mockImplementation(async (id: string) =>
      id === "price_ENV_ONETIME"
        ? { active: true, unit_amount: 123400, currency: "eur", recurring: null, tax_behavior: "exclusive" }
        : { active: true, unit_amount: 5500, currency: "eur", recurring: { interval: "month", interval_count: 1 }, tax_behavior: "unspecified" }
    );
    const out = await siteRouter.createCaller(ctxFor(null)).offers();
    expect(out.connected).toBe(true);
    expect(out.offers).toEqual([
      { kind: "onetime", available: true, amount: 123400, currency: "eur", interval: null, intervalCount: null, taxBehavior: "exclusive" },
      { kind: "care", available: true, amount: 5500, currency: "eur", interval: "month", intervalCount: 1, taxBehavior: "unspecified" },
    ]);
  });

  it("Stripe-Fehler beim Preisabruf ⇒ Angebot nicht verfügbar, kein Absturz", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stripeMock.pricesRetrieve.mockRejectedValue(new Error("boom"));
    const out = await siteRouter.createCaller(ctxFor(null)).offers();
    expect(out.connected && out.offers.every(o => !o.available)).toBe(true);
  });
});

describe("site.previewUrl / site.entitlements", () => {
  it("liefert URL mit frischem, an Build+Projekt+Nutzer gebundenem Token und die Routen", async () => {
    process.env.JWT_SECRET = "";
    // ENV.cookieSecret wird beim Import gelesen; für den Test signiert siteRouter mit dem importierten ENV-Wert.
    const { ENV } = await import("../_core/env");
    (ENV as { cookieSecret: string }).cookieSecret = "ein-test-secret-mit-ausreichender-laenge";
    const out = await siteRouter.createCaller(ctxFor({ id: 3 })).previewUrl({ projectId: 7 });
    if (out.kind !== "build") throw new Error("erwartet build");
    expect(out.routes).toEqual(["", "leistungen"]);
    const token = /^\/preview\/([^/]+)\/$/.exec(out.url)![1];
    expect(verifyPreviewToken(token)).toMatchObject({ b: 5, p: 7, u: 3, k: "build" });
    expect(out.expiresAt).toBeGreaterThan(Date.now());
  });

  it("Projekt ohne Build, aber mit Legacy-HTML ⇒ legacy-Token; ohne beides ⇒ none; fremdes Projekt ⇒ NOT_FOUND", async () => {
    const { ENV } = await import("../_core/env");
    (ENV as { cookieSecret: string }).cookieSecret = "ein-test-secret-mit-ausreichender-laenge";
    dbMock.getLatestSiteBuild.mockResolvedValue(undefined);
    dbMock.getGeneratedWebsite.mockResolvedValue({ id: 1 });
    const legacy = await siteRouter.createCaller(ctxFor({ id: 3 })).previewUrl({ projectId: 7 });
    expect(legacy.kind).toBe("legacy");
    dbMock.getGeneratedWebsite.mockResolvedValue(undefined);
    expect((await siteRouter.createCaller(ctxFor({ id: 3 })).previewUrl({ projectId: 7 })).kind).toBe("none");
    await expect(siteRouter.createCaller(ctxFor({ id: 99 })).previewUrl({ projectId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("entitlements: anonym ⇒ nichts; Käufer ⇒ download true", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 7, userId: null, anonymousId: "anon-1", name: "x" });
    expect(await siteRouter.createCaller(ctxFor(null, "anon-1")).entitlements({ projectId: 7 })).toEqual({ download: false, care: false, purchasedBuildHash: null });
    dbMock.getProjectById.mockResolvedValue(ownerProject);
    dbMock.getActiveEntitlement.mockImplementation(async (_p: number, _u: number, kind: string) => (kind === "download" ? { buildHash: "abc" } : undefined));
    expect(await siteRouter.createCaller(ctxFor({ id: 3 })).entitlements({ projectId: 7 })).toEqual({ download: true, care: false, purchasedBuildHash: "abc" });
  });
});
