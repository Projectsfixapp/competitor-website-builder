import {
  index,
  int,
  json,
  longtext,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  // Brand assets captured once (from a customer's own-site scrape at project
  // creation, copied here when an anonymous project is claimed) so future
  // modules (CI, Druckdateien, Marketing, AI-Tools) can reuse them without
  // re-asking the customer for their URL.
  brandLogoUrl: varchar("brandLogoUrl", { length: 2048 }),
  brandColors: json("brandColors").$type<string[]>(),
  brandAboutText: text("brandAboutText"),
  brandServicesText: text("brandServicesText"),
  brandContactInfo: json("brandContactInfo").$type<Record<string, string>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Projects ────────────────────────────────────────────────────────────────

export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  // Nullable: anonymous (not-yet-signed-up) visitors can create one free
  // preview project, identified by anonymousId instead. See claimAnonymousProjects.
  userId: int("userId"),
  anonymousId: varchar("anonymousId", { length: 64 }),
  name: varchar("name", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["pending", "scraping", "analyzing", "generating", "done", "error"])
    .default("pending")
    .notNull(),
  llmProvider: mysqlEnum("llmProvider", ["gemini", "claude"])
    .default("claude")
    .notNull(),
  colorMode: mysqlEnum("colorMode", ["manual", "extract"]).default("manual").notNull(),
  backgroundColor: varchar("backgroundColor", { length: 16 }),
  accentColors: json("accentColors").$type<string[]>(),
  // Customer's own website — kept separate from competitorUrls (which are
  // always competitors now). Scraped independently so real Über-uns/Leistungen/
  // Impressum content can be reused in the generated site instead of invented.
  ownSiteUrl: varchar("ownSiteUrl", { length: 2048 }),
  ownSiteData: json("ownSiteData").$type<{
    title: string;
    logoUrl: string | null;
    brandColors: string[];
    aboutText: string | null;
    servicesText: string | null;
    contactInfo: Record<string, string> | null;
  }>(),
  // Vom Kunden eingefügter Inhalt der eigenen Seite, wenn sie automatische Abrufe blockt (Bot-Schutz).
  ownSiteManualContent: mediumtext("ownSiteManualContent"),
  uploadedLogoUrl: varchar("uploadedLogoUrl", { length: 2048 }),
  uploadedImageUrls: json("uploadedImageUrls").$type<string[]>(),
  // D-011: Freitext-Briefing des Kunden und gewählter Designstil ("auto" = Claude entscheidet). null = Altbestand.
  customerBrief: text("customerBrief"),
  designStyle: varchar("designStyle", { length: 32 }),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

// ─── Competitor URLs ──────────────────────────────────────────────────────────

export const competitorUrls = mysqlTable("competitor_urls", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  url: text("url").notNull(),
  title: text("title"),
  scrapedContent: text("scrapedContent"),
  // Vom Kunden eingefügter Inhalt, wenn die Seite automatische Abrufe blockt (Bot-Schutz). Ersetzt den Abruf.
  manualContent: mediumtext("manualContent"),
  scrapedAt: timestamp("scrapedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CompetitorUrl = typeof competitorUrls.$inferSelect;
export type InsertCompetitorUrl = typeof competitorUrls.$inferInsert;

// ─── Analysis Results ─────────────────────────────────────────────────────────

export const analysisResults = mysqlTable("analysis_results", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().unique(),
  usps: json("usps").$type<string[]>(),
  keywords: json("keywords").$type<string[]>(),
  toneOfVoice: text("toneOfVoice"),
  structurePatterns: json("structurePatterns").$type<string[]>(),
  ctaPatterns: json("ctaPatterns").$type<string[]>(),
  targetAudience: text("targetAudience"),
  competitorSummaries: json("competitorSummaries").$type<
    Array<{ url: string; title: string; summary: string; usps: string[] }>
  >(),
  scores: json("scores").$type<
    Array<{
      url: string;
      title: string;
      rank: number;
      overallScore: number;
      breakdown: { content: number; seo: number; structure: number; conversion: number };
      summary: string;
      strengths: string[];
      weaknesses: string[];
    }>
  >(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AnalysisResult = typeof analysisResults.$inferSelect;
export type InsertAnalysisResult = typeof analysisResults.$inferInsert;

// ─── Generated Websites ───────────────────────────────────────────────────────

export const generatedWebsites = mysqlTable("generated_websites", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().unique(),
  // longtext, not text: a full HTML5 doc with inline CSS/JS (and later inline
  // base64 images) easily exceeds the 64KB TEXT limit, which MySQL truncates
  // silently rather than erroring.
  htmlContent: longtext("htmlContent").notNull(),
  configJson: json("configJson").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type GeneratedWebsite = typeof generatedWebsites.$inferSelect;
export type InsertGeneratedWebsite = typeof generatedWebsites.$inferInsert;

// ─── Website Revisions (P1-03) ────────────────────────────────────────────────
// Snapshot der VORHERIGEN Fassung vor jedem Überschreiben von generated_websites.
// Erlaubt Wiederherstellung nach kaputten KI-Änderungen oder Fehlbedienung.

export const websiteRevisions = mysqlTable("website_revisions", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  htmlContent: longtext("htmlContent").notNull(),
  configJson: json("configJson").$type<Record<string, unknown>>(),
  /** Was die gesicherte Fassung ersetzt hat. */
  replacedBy: mysqlEnum("replacedBy", ["generated", "manual_edit", "chat_revision", "restore"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [index("website_revisions_project_idx").on(t.projectId)]);

export type WebsiteRevision = typeof websiteRevisions.$inferSelect;

// ─── Site Builds (Preview/Commerce) ───────────────────────────────────────────
// Unveränderlicher Compiler-Output (SiteArtifact als JSON). Vorschau und Bestellung
// referenzieren genau einen Build (id + buildHash). MASTER_BUILD_ORDER §9.

export const siteBuilds = mysqlTable("site_builds", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  buildHash: varchar("buildHash", { length: 64 }).notNull(),
  modelVersion: int("modelVersion").notNull(),
  /** JSON.stringify(SiteArtifact). longtext: Bilder/CSS/JS können 64 KB weit überschreiten. */
  artifact: longtext("artifact").notNull(),
  status: mysqlEnum("status", ["draft", "ready"]).default("draft").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [uniqueIndex("site_builds_project_hash_uq").on(t.projectId, t.buildHash)]);

export type SiteBuildRow = typeof siteBuilds.$inferSelect;

// ─── Stripe Events (Deduplizierung) ───────────────────────────────────────────

export const stripeEvents = mysqlTable("stripe_events", {
  id: int("id").autoincrement().primaryKey(),
  eventId: varchar("eventId", { length: 255 }).notNull(),
  type: varchar("type", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [uniqueIndex("stripe_events_event_uq").on(t.eventId)]);

// ─── Entitlements (Rechte aus verifizierter Zahlung) ──────────────────────────

export const entitlements = mysqlTable("entitlements", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  userId: int("userId").notNull(),
  buildId: int("buildId").notNull(),
  buildHash: varchar("buildHash", { length: 64 }).notNull(),
  kind: mysqlEnum("kind", ["download", "care"]).notNull(),
  status: mysqlEnum("status", ["active", "revoked"]).default("active").notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 255 }).notNull(),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 255 }),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  uniqueIndex("entitlements_session_uq").on(t.stripeSessionId),
  index("entitlements_project_user_idx").on(t.projectId, t.userId),
  index("entitlements_pi_idx").on(t.stripePaymentIntentId),
  index("entitlements_sub_idx").on(t.stripeSubscriptionId),
]);

export type Entitlement = typeof entitlements.$inferSelect;

// ─── Nutzungszähler (Demo-/Pitch-Kontingent) ──────────────────────────────────
// Atomare Zähler, z. B. "analysis_runs" und "llm_calls". Grenzen kommen aus der Umgebung
// (DEMO_RUN_LIMIT, LLM_CALL_LIMIT); ohne gesetzte Grenze wird nichts gezählt.
export const usageCounters = mysqlTable("usage_counters", {
  name: varchar("name", { length: 64 }).primaryKey(),
  count: int("count").notNull().default(0),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Benchmark (SEO-/GEO-Readiness-Vergleich Vorher/Nachher) ──────────────────
// Ein Ergebnis je Projekt (die Analyse läuft je Projekt genau einmal). `result` = JSON.stringify(BenchmarkResult):
// nur Befunde und Scores, nie HTML. Keine KI-Aufrufe beteiligt.

export const benchmarks = mysqlTable("benchmarks", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  buildHash: varchar("buildHash", { length: 64 }).notNull(),
  result: longtext("result").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [uniqueIndex("benchmarks_project_uq").on(t.projectId)]);

export type BenchmarkRow = typeof benchmarks.$inferSelect;
