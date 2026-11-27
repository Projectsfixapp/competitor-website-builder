import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  analysisResults,
  competitorUrls,
  generatedWebsites,
  projects,
  users,
  websiteRevisions,
} from "../drizzle/schema";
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
  uploadedLogoUrl: string | null;
  uploadedImageUrls: string[] | null;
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
    uploadedLogoUrl: input.uploadedLogoUrl,
    uploadedImageUrls: input.uploadedImageUrls,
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

export async function insertCompetitorUrls(projectId: number, urls: string[]) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  for (const url of urls) {
    await db.insert(competitorUrls).values({ projectId, url });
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
