/**
 * Integrationstest gegen ECHTES MySQL (B1: Positivkontrolle für SQL, das sonst nur gemockt ist).
 * Läuft nur mit `INTEGRATION_DATABASE_URL` (Wegwerf-Datenbank!), sonst übersprungen.
 *   INTEGRATION_DATABASE_URL=mysql://root:pw@127.0.0.1:3307/cwb_it npx vitest run server/integration
 */
import { describe, expect, it, beforeAll } from "vitest";

const URL = process.env.INTEGRATION_DATABASE_URL;
const run = URL ? describe : describe.skip;

run("MySQL-Integration", () => {
  // Dynamisch importieren, damit DATABASE_URL vor dem ersten getDb() gesetzt ist.
  let db: typeof import("../db");
  let projectId: number;

  beforeAll(async () => {
    process.env.DATABASE_URL = URL;
    const { drizzle } = await import("drizzle-orm/mysql2");
    const { migrate } = await import("drizzle-orm/mysql2/migrator");
    await migrate(drizzle(URL!), { migrationsFolder: "./drizzle" });
    db = await import("../db");
    projectId = await db.createProject({
      userId: null,
      anonymousId: "it-anon",
      name: "IT-Projekt",
      llmProvider: "claude",
      colorMode: "manual",
      backgroundColor: null,
      accentColors: null,
      ownSiteUrl: null,
      uploadedLogoUrl: null,
      uploadedImageUrls: null,
    } as never);
  }, 120_000);

  it("P1-05 Claim: pending gewinnt genau einmal, done nie, verwaister Lauf wieder startbar", async () => {
    const [a, b] = await Promise.all([db.claimProjectForAnalysis(projectId), db.claimProjectForAnalysis(projectId)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await db.claimProjectForAnalysis(projectId)).toBe(false); // läuft (scraping), nicht verwaist

    const conn = await (await db.getDb())!;
    const { sql } = await import("drizzle-orm");
    await conn.execute(sql`UPDATE projects SET updatedAt = NOW() - INTERVAL 20 MINUTE WHERE id = ${projectId}`);
    expect(await db.claimProjectForAnalysis(projectId)).toBe(true); // verwaist -> Neustart erlaubt

    await db.updateProjectStatus(projectId, "done");
    expect(await db.claimProjectForAnalysis(projectId)).toBe(false);
    await db.updateProjectStatus(projectId, "error", "x");
    expect(await db.claimProjectForAnalysis(projectId)).toBe(true);
  });

  it("P1-03 Revisionen: Vorversion gesichert, identisch ohne Revision, Wiederherstellen", async () => {
    await db.upsertGeneratedWebsite(projectId, "<html>v1</html>", { v: 1 });
    expect(await db.listWebsiteRevisions(projectId)).toHaveLength(0);

    await db.upsertGeneratedWebsite(projectId, "<html>v2</html>", { v: 2 }, "chat_revision");
    await db.upsertGeneratedWebsite(projectId, "<html>v2</html>", { v: 2 }, "chat_revision"); // identisch
    const revs = await db.listWebsiteRevisions(projectId);
    expect(revs).toHaveLength(1);
    expect(revs[0]).toMatchObject({ replacedBy: "chat_revision" });
    expect(Number(revs[0]!.size)).toBe("<html>v1</html>".length);

    await db.updateGeneratedWebsiteHtml(projectId, "<html>manuell</html>");
    expect((await db.getGeneratedWebsite(projectId))!.configJson).toEqual({ v: 2 }); // config bleibt

    const restored = await db.restoreWebsiteRevision(projectId, revs[0]!.id);
    expect(restored?.htmlContent).toBe("<html>v1</html>");
    expect((await db.getGeneratedWebsite(projectId))!.htmlContent).toBe("<html>v1</html>");
    expect(await db.listWebsiteRevisions(projectId)).toHaveLength(3);
  });

  it("P1-03 Revisionen: höchstens 20 je Projekt", async () => {
    for (let i = 0; i < 25; i++) await db.upsertGeneratedWebsite(projectId, `<html>n${i}</html>`, {}, "manual_edit");
    expect(await db.listWebsiteRevisions(projectId)).toHaveLength(20);
  });

  it("Strang B: Build idempotent über Hash, Stripe-Event genau einmal, Widerruf hält gegen Replay", async () => {
    const { makeFixtureArtifact } = await import("../preview/fixture");
    const art = makeFixtureArtifact("b".repeat(64));
    const b1 = await db.saveSiteBuild(projectId, art);
    const b2 = await db.saveSiteBuild(projectId, art);
    expect(b2!.id).toBe(b1!.id);
    expect((await db.getLatestSiteBuild(projectId))!.id).toBe(b1!.id);

    const userId = 4242;
    const grant = {
      op: "grant" as const,
      entitlement: {
        projectId,
        userId,
        buildId: b1!.id,
        buildHash: art.buildHash,
        kind: "download" as const,
        stripeSessionId: "cs_test_it_1",
        stripePaymentIntentId: "pi_test_it_1",
        stripeSubscriptionId: null,
        stripeCustomerId: null,
      },
    };
    expect(await db.applyStripeEvent({ id: "evt_it_1", type: "checkout.session.completed" }, [grant])).toBe("processed");
    expect(await db.applyStripeEvent({ id: "evt_it_1", type: "checkout.session.completed" }, [grant])).toBe("duplicate");
    expect(await db.getActiveEntitlement(projectId, userId, "download")).toBeTruthy();

    await db.applyStripeEvent({ id: "evt_it_2", type: "charge.refunded" }, [
      { op: "revokeByPaymentIntent", paymentIntentId: "pi_test_it_1", kind: "download" },
    ]);
    expect(await db.getActiveEntitlement(projectId, userId, "download")).toBeUndefined();
    // anderes Event, gleiche Session (Replay über neuen Event-Typ) reaktiviert NICHT
    await db.applyStripeEvent({ id: "evt_it_3", type: "checkout.session.async_payment_succeeded" }, [grant]);
    expect(await db.getActiveEntitlement(projectId, userId, "download")).toBeUndefined();
  });

  it("Demo-Kontingent: atomar, nie über das Limit, auch parallel", async () => {
    await db.resetUsage("it_runs");
    const results = await Promise.all(Array.from({ length: 6 }, () => db.consumeUsage("it_runs", 2)));
    expect(results.filter(Boolean)).toHaveLength(2);
    expect(await db.getUsage("it_runs")).toBe(2);
    await db.refundUsage("it_runs");
    expect(await db.getUsage("it_runs")).toBe(1);
    expect(await db.consumeUsage("it_runs", 2)).toBe(true);
    expect(await db.consumeUsage("it_runs", 2)).toBe(false);
  });
});
