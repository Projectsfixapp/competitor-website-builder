import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  analysisResults,
  competitorUrls,
  entitlements,
  generatedWebsites,
  projects,
  siteBuilds,
  stripeEvents,
  users,
  websiteRevisions,
  usageCounters,
  benchmarks,
} from "../drizzle/schema";
import type { SiteArtifact } from "@shared/siteModel";
import type { BenchmarkResult } from "./benchmark/types";
import type { EntitlementKind, EntitlementOp } from "./commerce/types";
import { ENV } from "./_core/env";
import { saveWebsiteWithRevision, type RevisionReason, type RevisionStore } from "./revisions";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function createUser(user: InsertUser): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const isOwner =
    ENV.ownerEmail.length > 0 && user.email?.toLowerCase() === ENV.ownerEmail.toLowerCase();
  const result = await db.insert(users).values({
    ...user,
    role: isOwner ? "admin" : "user",
    lastSignedIn: new Date(),
  });
  return result[0].insertId as number;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

export async function touchLastSignedIn(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, id));
}

/** Copies a claimed project's own-site brand assets onto the user record, for reuse by future modules. */
export async function saveBrandAssetsToUser(
  userId: number,
  assets: {
    logoUrl: string | null;
    brandColors: string[] | null;
    aboutText: string | null;
    servicesText: string | null;
    contactInfo: Record<string, string> | null;
  }
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({
      brandLogoUrl: assets.logoUrl,
      brandColors: assets.brandColors,
      brandAboutText: assets.aboutText,
      brandServicesText: assets.servicesText,
      brandContactInfo: assets.contactInfo,
    })
    .where(eq(users.id, userId));
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export type CreateProjectInput = {
  userId: number | null;
  anonymousId: string | null;
  name: string;
  llmProvider: "gemini" | "claude";
  colorMode: "manual" | "extract";
  backgroundColor: string | null;
  accentColors: string[] | null;
  ownSiteUrl: string | null;
  ownSiteManualContent?: string | null;
  uploadedLogoUrl: string | null;
  uploadedImageUrls: string[] | null;
  customerBrief?: string | null;
  designStyle?: string | null;
};

export async function createProject(input: CreateProjectInput) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(projects).values({
    userId: input.userId,
    anonymousId: input.anonymousId,
    name: input.name,
    status: "pending",
    llmProvider: input.llmProvider,
    colorMode: input.colorMode,
    backgroundColor: input.backgroundColor,
    accentColors: input.accentColors,
    ownSiteUrl: input.ownSiteUrl,
    ownSiteManualContent: input.ownSiteManualContent ?? null,
    uploadedLogoUrl: input.uploadedLogoUrl,
    uploadedImageUrls: input.uploadedImageUrls,
    customerBrief: input.customerBrief ?? null,
    designStyle: input.designStyle ?? null,
  });
  return result[0].insertId as number;
}

export async function getProjectsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(projects).where(eq(projects.userId, userId));
}

export async function getProjectById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return result[0];
}

/** One free, unclaimed analysis per anonymous visitor — additional ones require an account. */
export async function countUnclaimedAnonymousProjects(anonymousId: string): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(and(eq(projects.anonymousId, anonymousId), isNull(projects.userId)));
  return Number(result[0]?.count ?? 0);
}

/** Attaches any unclaimed anonymous projects to a newly registered/logged-in user, returning what was claimed. */
export async function claimAnonymousProjects(anonymousId: string, userId: number) {
  const db = await getDb();
  if (!db) return [];
  const unclaimed = await db
    .select()
    .from(projects)
    .where(and(eq(projects.anonymousId, anonymousId), isNull(projects.userId)));
  if (unclaimed.length === 0) return [];
  await db
    .update(projects)
    .set({ userId, anonymousId: null })
    .where(and(eq(projects.anonymousId, anonymousId), isNull(projects.userId)));
  return unclaimed;
}

export async function updateProjectOwnSiteData(
  id: number,
  ownSiteData: {
    title: string;
    logoUrl: string | null;
    brandColors: string[];
    aboutText: string | null;
    servicesText: string | null;
    contactInfo: Record<string, string> | null;
  }
) {
  const db = await getDb();
  if (!db) return;
  await db.update(projects).set({ ownSiteData }).where(eq(projects.id, id));
}

/** Laufende Jobs, die länger als diese Frist nicht vorangekommen sind, gelten als verwaist (Absturz/Neustart). */
export const STALE_ANALYSIS_MINUTES = 15;

/**
 * P1-05: Atomarer Start-Claim. Genau ein Aufruf gewinnt — per bedingtem UPDATE, kein Lesen-dann-Schreiben.
 * Startbar: `pending`, `error` (Erneut versuchen) oder ein verwaister laufender Job. `done` nie.
 */
export async function claimProjectForAnalysis(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db
    .update(projects)
    .set({ status: "scraping", errorMessage: null })
    .where(
      and(
        eq(projects.id, id),
        or(
          inArray(projects.status, ["pending", "error"]),
          and(
            inArray(projects.status, ["scraping", "analyzing", "generating"]),
            lt(projects.updatedAt, sql`NOW() - INTERVAL ${sql.raw(String(STALE_ANALYSIS_MINUTES))} MINUTE`)
          )
        )
      )
    );
  return (result[0] as { affectedRows?: number }).affectedRows === 1;
}

export async function updateProjectStatus(
  id: number,
  status: "pending" | "scraping" | "analyzing" | "generating" | "done" | "error",
  errorMessage?: string
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(projects)
    .set({ status, errorMessage: errorMessage ?? null })
    .where(eq(projects.id, id));
}

export async function deleteProject(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(competitorUrls).where(eq(competitorUrls.projectId, id));
  await db.delete(analysisResults).where(eq(analysisResults.projectId, id));
  await db.delete(generatedWebsites).where(eq(generatedWebsites.projectId, id));
  await db.delete(projects).where(eq(projects.id, id));
}

// ─── Competitor URLs ──────────────────────────────────────────────────────────

export async function insertCompetitorUrls(
  projectId: number,
  urls: string[],
  manualContent: Record<string, string> = {}
) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  for (const url of urls) {
    await db.insert(competitorUrls).values({ projectId, url, manualContent: manualContent[url] ?? null });
  }
}

export async function getCompetitorUrlsByProject(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(competitorUrls).where(eq(competitorUrls.projectId, projectId));
}

export async function updateCompetitorUrlScraped(
  id: number,
  title: string,
  scrapedContent: string
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(competitorUrls)
    .set({ title, scrapedContent, scrapedAt: new Date() })
    .where(eq(competitorUrls.id, id));
}

// ─── Analysis Results ─────────────────────────────────────────────────────────

export async function upsertAnalysisResult(
  projectId: number,
  data: {
    usps: string[];
    keywords: string[];
    toneOfVoice: string;
    structurePatterns: string[];
    ctaPatterns: string[];
    targetAudience: string;
    competitorSummaries: Array<{ url: string; title: string; summary: string; usps: string[] }>;
    scores: Array<{
      url: string;
      title: string;
      rank: number;
      overallScore: number;
      breakdown: { content: number; seo: number; structure: number; conversion: number };
      summary: string;
      strengths: string[];
      weaknesses: string[];
    }>;
  }
) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const existing = await db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.projectId, projectId))
    .limit(1);
  if (existing.length > 0) {
    await db.update(analysisResults).set(data).where(eq(analysisResults.projectId, projectId));
  } else {
    await db.insert(analysisResults).values({ projectId, ...data });
  }
}

export async function getAnalysisResult(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.projectId, projectId))
    .limit(1);
  return result[0];
}

// ─── Generated Websites ───────────────────────────────────────────────────────

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** RevisionStore auf einer laufenden Transaktion; die Zeile wird für die Dauer gesperrt. */
function revisionStore(tx: Tx): RevisionStore {
  return {
    async getCurrent(projectId) {
      const rows = await tx
        .select({ htmlContent: generatedWebsites.htmlContent, configJson: generatedWebsites.configJson })
        .from(generatedWebsites)
        .where(eq(generatedWebsites.projectId, projectId))
        .limit(1)
        .for("update");
      const row = rows[0];
      return row ? { htmlContent: row.htmlContent, configJson: row.configJson ?? null } : undefined;
    },
    async insertRevision(projectId, snapshot, replacedBy) {
      await tx.insert(websiteRevisions).values({
        projectId,
        htmlContent: snapshot.htmlContent,
        configJson: snapshot.configJson,
        replacedBy,
      });
    },
    async writeCurrent(projectId, next, exists) {
      if (exists) {
        await tx
          .update(generatedWebsites)
          .set({ htmlContent: next.htmlContent, configJson: next.configJson })
          .where(eq(generatedWebsites.projectId, projectId));
      } else {
        await tx
          .insert(generatedWebsites)
          .values({ projectId, htmlContent: next.htmlContent, configJson: next.configJson });
      }
    },
    async pruneRevisions(projectId, keep) {
      const stale = await tx
        .select({ id: websiteRevisions.id })
        .from(websiteRevisions)
        .where(eq(websiteRevisions.projectId, projectId))
        .orderBy(desc(websiteRevisions.id))
        .limit(1000)
        .offset(keep);
      if (stale.length > 0) {
        await tx.delete(websiteRevisions).where(inArray(websiteRevisions.id, stale.map((r) => r.id)));
      }
    },
  };
}

export async function upsertGeneratedWebsite(
  projectId: number,
  htmlContent: string,
  configJson: Record<string, unknown>,
  reason: RevisionReason = "generated"
) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.transaction((tx) =>
    saveWebsiteWithRevision(revisionStore(tx), projectId, { htmlContent, configJson }, reason)
  );
}

export async function getGeneratedWebsite(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(generatedWebsites)
    .where(eq(generatedWebsites.projectId, projectId))
    .limit(1);
  return result[0];
}

export async function updateGeneratedWebsiteHtml(projectId: number, htmlContent: string) {
  const db = await getDb();
  if (!db) return;
  await db.transaction(async (tx) => {
    const store = revisionStore(tx);
    const current = await store.getCurrent(projectId);
    if (!current) return; // bisheriges Verhalten: ohne generierte Website nichts schreiben
    await saveWebsiteWithRevision(store, projectId, { htmlContent, configJson: current.configJson }, "manual_edit");
  });
}

export async function listWebsiteRevisions(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: websiteRevisions.id,
      replacedBy: websiteRevisions.replacedBy,
      createdAt: websiteRevisions.createdAt,
      size: sql<number>`CHAR_LENGTH(${websiteRevisions.htmlContent})`,
    })
    .from(websiteRevisions)
    .where(eq(websiteRevisions.projectId, projectId))
    .orderBy(desc(websiteRevisions.id));
}

export async function getWebsiteRevision(projectId: number, revisionId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(websiteRevisions)
    .where(and(eq(websiteRevisions.projectId, projectId), eq(websiteRevisions.id, revisionId)))
    .limit(1);
  return rows[0];
}

/** Stellt eine Revision wieder her; die aktuelle Fassung wird dabei selbst als Revision gesichert. */
export async function restoreWebsiteRevision(projectId: number, revisionId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(websiteRevisions)
      .where(and(eq(websiteRevisions.projectId, projectId), eq(websiteRevisions.id, revisionId)))
      .limit(1);
    const revision = rows[0];
    if (!revision) return undefined;
    const next = { htmlContent: revision.htmlContent, configJson: revision.configJson ?? null };
    await saveWebsiteWithRevision(revisionStore(tx), projectId, next, "restore");
    return next;
  });
}

// ─── Site Builds (Preview/Commerce) ───────────────────────────────────────────

/** Speichert einen Build idempotent über (projectId, buildHash); gleicher Hash liefert die bestehende Zeile. */
export async function saveSiteBuild(projectId: number, artifact: SiteArtifact) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db
    .insert(siteBuilds)
    .values({
      projectId,
      buildHash: artifact.buildHash,
      modelVersion: artifact.modelVersion,
      artifact: JSON.stringify(artifact),
    })
    .onDuplicateKeyUpdate({ set: { id: sql`${siteBuilds.id}` } });
  const rows = await db
    .select()
    .from(siteBuilds)
    .where(and(eq(siteBuilds.projectId, projectId), eq(siteBuilds.buildHash, artifact.buildHash)))
    .limit(1);
  return rows[0]!;
}

export async function getLatestSiteBuild(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(siteBuilds)
    .where(eq(siteBuilds.projectId, projectId))
    .orderBy(desc(siteBuilds.createdAt), desc(siteBuilds.id))
    .limit(1);
  return rows[0];
}

export async function getSiteBuild(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(siteBuilds).where(eq(siteBuilds.id, id)).limit(1);
  return rows[0];
}

// ─── Benchmark (SEO-/GEO-Readiness) ───────────────────────────────────────────

/** Speichert/ersetzt das Benchmark-Ergebnis eines Projekts (nur Befunde und Scores, nie HTML). */
export async function saveBenchmark(projectId: number, buildHash: string, result: BenchmarkResult) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const json = JSON.stringify(result);
  await db
    .insert(benchmarks)
    .values({ projectId, buildHash, result: json })
    .onDuplicateKeyUpdate({ set: { buildHash, result: json, createdAt: sql`NOW()` } });
}

export async function getBenchmark(projectId: number): Promise<BenchmarkResult | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(benchmarks).where(eq(benchmarks.projectId, projectId)).limit(1);
  const row = rows[0];
  if (!row) return null;
  try {
    return JSON.parse(row.result) as BenchmarkResult;
  } catch {
    return null;
  }
}

// ─── Entitlements / Stripe-Events ─────────────────────────────────────────────

/** Aktives Recht (neuestes) für Projekt+Nutzer+Art; sonst undefined. */
export async function getActiveEntitlement(projectId: number, userId: number, kind: EntitlementKind) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(entitlements)
    .where(
      and(
        eq(entitlements.projectId, projectId),
        eq(entitlements.userId, userId),
        eq(entitlements.kind, kind),
        eq(entitlements.status, "active")
      )
    )
    .orderBy(desc(entitlements.id))
    .limit(1);
  return rows[0];
}

/**
 * Wendet ein verifiziertes Stripe-Event genau einmal an: Dedup-Zeile und Rechteänderungen in EINER
 * Transaktion. Schlägt etwas fehl, wird auch die Dedup-Zeile zurückgerollt und Stripe darf erneut senden.
 */
export async function applyStripeEvent(
  event: { id: string; type: string },
  ops: EntitlementOp[]
): Promise<"processed" | "duplicate"> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return db.transaction(async (tx) => {
    const ins = await tx.insert(stripeEvents).ignore().values({ eventId: event.id, type: event.type });
    const affected = (ins as unknown as Array<{ affectedRows?: number }>)[0]?.affectedRows ?? 0;
    if (affected === 0) return "duplicate" as const;
    for (const op of ops) {
      if (op.op === "grant") {
        const e = op.entitlement;
        await tx
          .insert(entitlements)
          .values({ ...e, status: "active" })
          .onDuplicateKeyUpdate({
            set: {
              // Status bewusst NICHT anfassen: ein widerrufenes Recht wird nicht durch Replays reaktiviert.
              stripePaymentIntentId: sql`COALESCE(${entitlements.stripePaymentIntentId}, ${e.stripePaymentIntentId})`,
              stripeSubscriptionId: sql`COALESCE(${entitlements.stripeSubscriptionId}, ${e.stripeSubscriptionId})`,
              stripeCustomerId: sql`COALESCE(${entitlements.stripeCustomerId}, ${e.stripeCustomerId})`,
            },
          });
      } else if (op.op === "revokeBySubscription") {
        await tx
          .update(entitlements)
          .set({ status: "revoked" })
          .where(eq(entitlements.stripeSubscriptionId, op.subscriptionId));
      } else {
        await tx
          .update(entitlements)
          .set({ status: "revoked" })
          .where(
            and(eq(entitlements.stripePaymentIntentId, op.paymentIntentId), eq(entitlements.kind, op.kind))
          );
      }
    }
    return "processed" as const;
  });
}

// ─── Nutzungszähler (Demo-Kontingent) ─────────────────────────────────────────

/** Atomar: erhöht nur, wenn count < limit. true = verbraucht, false = ausgeschöpft. */
export async function consumeUsage(name: string, limit: number): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.insert(usageCounters).ignore().values({ name, count: 0 });
  const result = await db
    .update(usageCounters)
    .set({ count: sql`${usageCounters.count} + 1` })
    .where(and(eq(usageCounters.name, name), lt(usageCounters.count, limit)));
  return (result[0] as { affectedRows?: number }).affectedRows === 1;
}

export async function refundUsage(name: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db
    .update(usageCounters)
    .set({ count: sql`GREATEST(${usageCounters.count} - 1, 0)` })
    .where(eq(usageCounters.name, name));
}

export async function getUsage(name: string): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const rows = await db.select().from(usageCounters).where(eq(usageCounters.name, name)).limit(1);
  return rows[0]?.count ?? 0;
}

/** Addiert n auf einen Zähler (Tokenstatistik, ohne Grenze). */
export async function addUsage(name: string, n: number): Promise<void> {
  if (!Number.isFinite(n) || n <= 0) return;
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.insert(usageCounters).ignore().values({ name, count: 0 });
  await db
    .update(usageCounters)
    .set({ count: sql`${usageCounters.count} + ${Math.round(n)}` })
    .where(eq(usageCounters.name, name));
}

/** Nur für Betreiber-Skript (Reset vor einem Pitch). */
export async function resetUsage(name: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.insert(usageCounters).values({ name, count: 0 }).onDuplicateKeyUpdate({ set: { count: 0 } });
}
