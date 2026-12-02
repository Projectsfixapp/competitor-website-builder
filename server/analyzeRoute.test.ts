/**
 * End-to-end test of the SSE analysis route's orchestration (scraping →
 * analysis → generation → done), exercised through handleAnalyzeRequest()
 * with mock req/res — no real Express server, no real network/LLM calls.
 * The underlying functions (scrapePage, analyzeCompetitors, generateWebsite,
 * the SSRF guard) already have their own unit tests; this file verifies the
 * ROUTE'S control flow: event sequencing, status persistence, auth/ownership
 * checks (incl. anonymous/unclaimed projects), and graceful degradation on
 * partial/total failure.
 */
import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import { ANON_COOKIE_NAME, COOKIE_NAME } from "@shared/const";
import type { ScrapedPage } from "./scraper";

const authMock = vi.hoisted(() => ({ authenticateRequest: vi.fn() }));
vi.mock("./_core/auth", () => ({ auth: authMock }));

const scrapePageMock = vi.fn();
const scrapeOwnSiteMock = vi.fn();
const pageFromManualMock = vi.fn();
vi.mock("./scraper", () => ({
  MAX_MANUAL_CONTENT: 200_000,
  checkReachable: vi.fn(),
  scrapePage: (...args: unknown[]) => scrapePageMock(...args),
  scrapeOwnSite: (...args: unknown[]) => scrapeOwnSiteMock(...args),
  pageFromManualContent: (...args: unknown[]) => pageFromManualMock(...args),
}));

const runBenchmarkMock = vi.fn();
vi.mock("./benchmark", () => ({
  runBenchmark: (...args: unknown[]) => runBenchmarkMock(...args),
}));

const analyzeCompetitorsMock = vi.fn();
const generateWebsiteMock = vi.fn(); // Legacy: darf im neuen Pfad nie aufgerufen werden
const buildSiteMock = vi.fn();
vi.mock("./site/buildFromAnalysis", () => ({
  buildSiteFromAnalysis: (...args: unknown[]) => buildSiteMock(...args),
}));
const resolveThemeMock = vi.fn();
vi.mock("./pipeline", async () => {
  const actual = await vi.importActual<typeof import("./pipeline")>("./pipeline");
  return {
    ...actual,
    analyzeCompetitors: (...args: unknown[]) => analyzeCompetitorsMock(...args),
    generateWebsite: (...args: unknown[]) => generateWebsiteMock(...args),
    resolveTheme: (...args: unknown[]) => resolveThemeMock(...args),
  };
});

// vi.mock factories are hoisted above all other top-level code, so the object
// they close over must be created via vi.hoisted() — a plain `const dbMock =
// {...}` declared here would still be in the temporal dead zone when the
// (also-hoisted) factory below actually runs and spreads it.
const dbMock = vi.hoisted(() => ({
  getProjectById: vi.fn(),
  getCompetitorUrlsByProject: vi.fn(),
  updateProjectStatus: vi.fn().mockResolvedValue(undefined),
  updateCompetitorUrlScraped: vi.fn().mockResolvedValue(undefined),
  updateProjectOwnSiteData: vi.fn().mockResolvedValue(undefined),
  upsertAnalysisResult: vi.fn().mockResolvedValue(undefined),
  upsertGeneratedWebsite: vi.fn().mockResolvedValue(undefined),
  claimProjectForAnalysis: vi.fn().mockResolvedValue(true),
  saveSiteBuild: vi.fn().mockResolvedValue({ id: 1 }),
  saveBenchmark: vi.fn().mockResolvedValue(undefined),
  consumeUsage: vi.fn().mockResolvedValue(true),
  refundUsage: vi.fn().mockResolvedValue(undefined),
  getUsage: vi.fn().mockResolvedValue(0),
}));
vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return { ...actual, ...dbMock };
});

import { handleAnalyzeRequest } from "./routers";
import { makeFixtureArtifact } from "./preview/fixture";

const SITE_RESULT = {
  artifact: makeFixtureArtifact(),
  generation: { removed: [], warnings: [], notes: [], attempts: 1 },
  compileWarnings: [],
};

function makePage(overrides: Partial<ScrapedPage> = {}): ScrapedPage {
  return {
    url: "https://example.com",
    title: "Beispiel GmbH",
    metaDescription: "",
    headlines: [],
    headings: [],
    paragraphs: [],
    ctaTexts: [],
    navItems: [],
    images: [],
    seo: {
      canonical: null,
      robots: null,
      ogTitle: null,
      ogDescription: null,
      ogImage: null,
      twitterCard: null,
      viewport: null,
      lang: null,
      jsonLd: [],
    },
    sitemapUrls: [],
    links: [],
    fullText: "",
    brandColors: [],
    logoUrl: null,
    ...overrides,
  };
}

function parseSseEvents(writes: string[]): Array<{ event: string; data: unknown }> {
  return writes.map((chunk) => {
    const match = /^event: (.+)\ndata: (.+)\n\n$/s.exec(chunk);
    if (!match) throw new Error(`Unexpected SSE chunk format: ${chunk}`);
    return { event: match[1]!, data: JSON.parse(match[2]!) };
  });
}

function createMockReqRes(
  opts: { cookie?: string | null; anonymousId?: string | null; projectId?: string } = {}
) {
  const cookieParts: string[] = [];
  if (opts.cookie !== null) {
    cookieParts.push(opts.cookie ?? `${COOKIE_NAME}=valid-session-token`);
  }
  if (opts.anonymousId) {
    cookieParts.push(`${ANON_COOKIE_NAME}=${opts.anonymousId}`);
  }
  const req = {
    headers: { cookie: cookieParts.join("; ") },
    params: { projectId: opts.projectId ?? "1" },
  } as unknown as Request;

  const writes: string[] = [];
  const statusCalls: number[] = [];
  const jsonCalls: unknown[] = [];
  const res = {
    setHeader: vi.fn(),
    flushHeaders: vi.fn(),
    write: vi.fn((chunk: string) => {
      writes.push(chunk);
      return true;
    }),
    end: vi.fn(),
    status: vi.fn((code: number) => {
      statusCalls.push(code);
      return res;
    }),
    json: vi.fn((body: unknown) => {
      jsonCalls.push(body);
      return res;
    }),
  };

  return {
    req,
    res: res as unknown as Response,
    statusCalls,
    jsonCalls,
    getEvents: () => parseSseEvents(writes),
  };
}

const BASE_PROJECT = {
  id: 1,
  userId: 42,
  anonymousId: null,
  name: "Test Projekt",
  status: "pending" as const,
  llmProvider: "claude" as const,
  colorMode: "manual" as const,
  backgroundColor: null,
  accentColors: null,
  ownSiteUrl: null,
  ownSiteData: null,
  uploadedLogoUrl: null,
  uploadedImageUrls: null,
  errorMessage: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

const BENCHMARK_RESULT = {
  version: 1 as const,
  berechnetAm: "2026-01-01T00:00:00.000Z",
  sites: [],
  nurGemeinsameKriterien: false,
  ausgeschlosseneKriterien: [],
  kriterien: [],
  hinweise: [],
  fussnote: "x",
};

const BASE_INSIGHTS = {
  usps: ["Schnell", "Zuverlässig"],
  keywords: ["tiefbau"],
  toneOfVoice: "Professionell",
  structurePatterns: [],
  ctaPatterns: [],
  targetAudience: "KMU",
  competitorSummaries: [],
  scores: [],
};

describe("handleAnalyzeRequest (E2E pipeline orchestration)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.authenticateRequest.mockResolvedValue({ id: 42 });
    dbMock.getProjectById.mockResolvedValue(BASE_PROJECT);
    dbMock.getCompetitorUrlsByProject.mockResolvedValue([
      { id: 1, projectId: 1, url: "https://a.example", title: null, scrapedContent: null, scrapedAt: null, createdAt: new Date() },
      { id: 2, projectId: 1, url: "https://b.example", title: null, scrapedContent: null, scrapedAt: null, createdAt: new Date() },
    ]);
    scrapePageMock.mockImplementation(async (url: string) => makePage({ url, title: `Titel von ${url}` }));
    scrapeOwnSiteMock.mockResolvedValue({
      title: "Eigene Seite",
      logoUrl: null,
      brandColors: [],
      aboutText: null,
      servicesText: null,
      contactInfo: null,
    });
    analyzeCompetitorsMock.mockResolvedValue(BASE_INSIGHTS);
    resolveThemeMock.mockReturnValue({ backgroundColor: "#FAFAF9", accentColors: ["#C8A96E"], logoUrl: null, images: [] });
    buildSiteMock.mockResolvedValue(SITE_RESULT);
    runBenchmarkMock.mockResolvedValue(BENCHMARK_RESULT);
  });

  it("runs the full happy path: scraping → analysis → generation → done, in order", async () => {
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents().map((e) => e.event);
    expect(events).toEqual([
      "status", // starte scraping
      "status", // scrappe a.example
      "scraped", // a.example done
      "status", // scrappe b.example
      "scraped", // b.example done
      "status", // analysiere
      "status", // analysiere mit provider
      "analysis",
      "status", // analyse abgeschlossen
      "status", // generiere
      "status", // Seiten gebaut, speichere
      "status", // messe SEO-/GEO-Bereitschaft
      "benchmark",
      "status", // done
      "done",
    ]);

    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "scraping");
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "analyzing");
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "generating");
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "done");
    expect(dbMock.upsertAnalysisResult).toHaveBeenCalledWith(1, BASE_INSIGHTS);
    expect(dbMock.saveSiteBuild).toHaveBeenCalledWith(1, SITE_RESULT.artifact);
    expect(generateWebsiteMock).not.toHaveBeenCalled(); // kein Legacy-LLM-HTML mehr
    expect(dbMock.upsertGeneratedWebsite).not.toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
    expect(scrapeOwnSiteMock).not.toHaveBeenCalled();
  });

  it("Benchmark: sendet das Ergebnis als SSE-Event, speichert es und ruft keine KI auf", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, ownSiteUrl: "https://own.example" });
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const ev = getEvents().find((e) => e.event === "benchmark");
    expect(ev?.data).toEqual(BENCHMARK_RESULT);
    expect(dbMock.saveBenchmark).toHaveBeenCalledWith(1, SITE_RESULT.artifact.buildHash, BENCHMARK_RESULT);
    const call = runBenchmarkMock.mock.calls[0]![0] as { artifact: unknown; targets: Array<{ rolle: string; url: string }> };
    expect(call.artifact).toBe(SITE_RESULT.artifact);
    expect(call.targets).toEqual([
      expect.objectContaining({ rolle: "eigene", url: "https://own.example" }),
      expect.objectContaining({ rolle: "wettbewerber", url: "https://a.example" }),
      expect.objectContaining({ rolle: "wettbewerber", url: "https://b.example" }),
    ]);
    // Der Benchmark löst keinen zusätzlichen KI-Aufruf aus.
    expect(analyzeCompetitorsMock).toHaveBeenCalledTimes(1);
    expect(buildSiteMock).toHaveBeenCalledTimes(1);
  });

  it("Benchmark-Fehler lässt den Lauf nicht scheitern (Warnung, Projekt wird trotzdem done)", async () => {
    runBenchmarkMock.mockRejectedValue(new Error("Messung kaputt"));
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents();
    expect(events.some((e) => e.event === "benchmark")).toBe(false);
    const warning = events.find(
      (e) => e.event === "warning" && String((e.data as { message: string }).message).includes("SEO-/GEO-Vergleich")
    );
    expect(warning).toBeTruthy();
    expect(events.at(-1)).toMatchObject({ event: "done" });
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "done");
    expect(dbMock.updateProjectStatus).not.toHaveBeenCalledWith(1, "error", expect.anything());
    expect(dbMock.saveBenchmark).not.toHaveBeenCalled();
  });

  it("Speicherfehler des Benchmarks lässt den Lauf nicht scheitern", async () => {
    dbMock.saveBenchmark.mockRejectedValueOnce(new Error("DB weg"));
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(getEvents().at(-1)).toMatchObject({ event: "done" });
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "done");
  });

  it("scrapes the own site separately and passes its URL + content through to theme resolution and generation", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, ownSiteUrl: "https://own.example" });
    const ownSiteContent = {
      title: "Eigene Seite",
      logoUrl: "https://own.example/logo.png",
      brandColors: ["#112233"],
      aboutText: "Wir sind ein Familienbetrieb seit 1990.",
      servicesText: "Tiefbau, Hochbau, Sanierung.",
      contactInfo: { email: "info@own.example" },
    };
    scrapeOwnSiteMock.mockResolvedValue(ownSiteContent);

    const { req, res } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    expect(scrapeOwnSiteMock.mock.calls[0]?.[0]).toBe("https://own.example");
    expect(dbMock.updateProjectOwnSiteData).toHaveBeenCalledWith(1, ownSiteContent);
    expect(resolveThemeMock).toHaveBeenCalledWith(
      expect.objectContaining({ colorMode: "manual" }),
      expect.any(Array),
      "https://own.example"
    );
    expect(buildSiteMock).toHaveBeenCalledWith(
      expect.objectContaining({
        insights: BASE_INSIGHTS,
        provider: "claude",
        ownSite: ownSiteContent,
        ownSiteUrl: "https://own.example",
      })
    );
  });

  it("allows an anonymous (not-yet-signed-up) visitor who owns the project via the anonymousId cookie", async () => {
    authMock.authenticateRequest.mockRejectedValue(new Error("no session"));
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, userId: null, anonymousId: "anon-123" });
    const { req, res, statusCalls } = createMockReqRes({ cookie: null, anonymousId: "anon-123" });
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([]);
  });

  it("rejects an anonymous visitor whose anonymousId doesn't match the project (404)", async () => {
    authMock.authenticateRequest.mockRejectedValue(new Error("no session"));
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, userId: null, anonymousId: "anon-123" });
    const { req, res, statusCalls } = createMockReqRes({ cookie: null, anonymousId: "someone-else" });
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([404]);
  });

  it("rejects a request with neither a valid session nor a matching anonymousId (404)", async () => {
    authMock.authenticateRequest.mockRejectedValue(new Error("invalid token"));
    const { req, res, statusCalls } = createMockReqRes({ cookie: null });
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([404]);
  });

  it("rejects an invalid projectId (400)", async () => {
    const { req, res, statusCalls } = createMockReqRes({ projectId: "not-a-number" });
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([400]);
  });

  it("rejects a project that doesn't belong to the requesting user (404)", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, userId: 999 });
    const { req, res, statusCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([404]);
  });

  it("continues past a single failed scrape and reports it as a warning, not a hard failure", async () => {
    scrapePageMock.mockImplementation(async (url: string) => {
      if (url === "https://a.example") throw new Error("SSRF: Host zeigt auf nicht erlaubte IP-Adresse: 169.254.169.254");
      return makePage({ url });
    });

    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents();
    const warning = events.find((e) => e.event === "warning");
    expect(warning?.data).toMatchObject({ url: "https://a.example" });
    expect((warning?.data as { message: string }).message).toContain("SSRF");
    expect(events.some((e) => e.event === "done")).toBe(true); // still completed overall
    expect(dbMock.updateProjectStatus).not.toHaveBeenCalledWith(1, "error", expect.anything());
  });

  it("nutzt eingefügten Inhalt statt Abruf, wenn die Seite gesperrt ist (Bot-Schutz)", async () => {
    dbMock.getCompetitorUrlsByProject.mockResolvedValue([
      { id: 1, projectId: 1, url: "https://a.example", title: null, scrapedContent: null, manualContent: "Horizontalsperre\nWir sanieren Keller seit 1990 in der ganzen Region.", scrapedAt: null, createdAt: new Date() },
      { id: 2, projectId: 1, url: "https://b.example", title: null, scrapedContent: null, manualContent: null, scrapedAt: null, createdAt: new Date() },
    ]);
    pageFromManualMock.mockImplementation(async (url: string) => makePage({ url, title: "Horizontalsperre" }));
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, ownSiteUrl: "https://own.example", ownSiteManualContent: "Eigener Text" });

    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    expect(pageFromManualMock).toHaveBeenCalledWith("https://a.example", expect.stringContaining("Horizontalsperre"));
    expect(scrapePageMock).not.toHaveBeenCalledWith("https://a.example");
    expect(scrapePageMock).toHaveBeenCalledWith("https://b.example");
    expect(scrapeOwnSiteMock).toHaveBeenCalledWith("https://own.example", "Eigener Text");
    expect(getEvents().some((e) => e.event === "done")).toBe(true);
  });

  it("gesperrte Seite: Warnung nennt den Bot-Schutz ohne „Error:“-Präfix", async () => {
    const blocked = new Error("Diese Website blockt automatische Abrufe (Bot-Schutz).");
    scrapePageMock.mockImplementation(async (url: string) => {
      if (url === "https://a.example") throw blocked;
      return makePage({ url });
    });
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    const warning = getEvents().find((e) => e.event === "warning");
    expect((warning?.data as { message: string }).message).toBe(
      "Konnte nicht gelesen werden: Diese Website blockt automatische Abrufe (Bot-Schutz)."
    );
  });

  it("emits an error event and marks the project as errored when every scrape fails", async () => {
    scrapePageMock.mockRejectedValue(new Error("network error"));
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents();
    expect(events.at(-1)).toMatchObject({ event: "error" });
    expect((events.at(-1)!.data as { message: string }).message).toContain("Keine URLs konnten gescrapt werden");
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "error", expect.stringContaining("Keine URLs"));
    expect(res.end).toHaveBeenCalled();
  });

  it("emits an error event when the analysis step throws (e.g. LLM never returned valid JSON)", async () => {
    analyzeCompetitorsMock.mockRejectedValue(new Error("Die KI-Antwort konnte nach 2 Versuchen nicht als valides JSON gelesen werden"));
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents();
    expect(events.at(-1)).toMatchObject({ event: "error" });
    expect(dbMock.upsertGeneratedWebsite).not.toHaveBeenCalled();
    expect(dbMock.updateProjectStatus).toHaveBeenCalledWith(1, "error", expect.stringContaining("JSON"));
  });

  it("emits an error event when website generation throws", async () => {
    buildSiteMock.mockRejectedValue(new Error("SiteModel ungültig nach Korrekturrunde"));
    const { req, res, getEvents } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    const events = getEvents();
    expect(events.at(-1)).toMatchObject({ event: "error" });
    expect(dbMock.saveSiteBuild).not.toHaveBeenCalled();
  });
});

describe("handleAnalyzeRequest – Statusguard (P1-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.authenticateRequest.mockResolvedValue({ id: 42 });
    dbMock.getProjectById.mockResolvedValue(BASE_PROJECT);
    dbMock.getCompetitorUrlsByProject.mockResolvedValue([]);
  });

  it("antwortet 409 ohne Scraping/LLM, wenn das Projekt nicht startbar ist (läuft/fertig)", async () => {
    dbMock.claimProjectForAnalysis.mockResolvedValueOnce(false);
    const { req, res, statusCalls, jsonCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);

    expect(statusCalls).toEqual([409]);
    expect(jsonCalls[0]).toMatchObject({ error: expect.stringContaining("läuft bereits") });
    expect(scrapePageMock).not.toHaveBeenCalled();
    expect(scrapeOwnSiteMock).not.toHaveBeenCalled();
    expect(analyzeCompetitorsMock).not.toHaveBeenCalled();
    expect(generateWebsiteMock).not.toHaveBeenCalled();
    expect(res.flushHeaders).not.toHaveBeenCalled(); // kein SSE-Stream geöffnet
  });

  it("zwei parallele Aufrufe: nur der Gewinner des Claims startet die Pipeline", async () => {
    let claimed = false;
    dbMock.claimProjectForAnalysis.mockImplementation(async () => {
      if (claimed) return false;
      claimed = true;
      return true;
    });
    analyzeCompetitorsMock.mockResolvedValue(BASE_INSIGHTS);
    const a = createMockReqRes();
    const b = createMockReqRes();
    await Promise.all([handleAnalyzeRequest(a.req, a.res), handleAnalyzeRequest(b.req, b.res)]);

    const conflicts = [...a.statusCalls, ...b.statusCalls].filter((c) => c === 409);
    expect(conflicts).toHaveLength(1);
    expect(dbMock.claimProjectForAnalysis).toHaveBeenCalledTimes(2);
  });

  it("fremdes Projekt: 404 vor dem Claim (kein Statuswechsel fremder Projekte)", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, userId: 999 });
    const { req, res, statusCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(statusCalls).toEqual([404]);
    expect(dbMock.claimProjectForAnalysis).not.toHaveBeenCalled();
  });
});

describe("handleAnalyzeRequest – Demo-Kontingent (Pitch)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DEMO_RUN_LIMIT = "2";
    authMock.authenticateRequest.mockResolvedValue({ id: 42 });
    dbMock.getProjectById.mockResolvedValue(BASE_PROJECT);
    dbMock.getCompetitorUrlsByProject.mockResolvedValue([]);
  });
  afterEach(() => {
    delete process.env.DEMO_RUN_LIMIT;
  });

  it("ausgeschöpft: 429, kein Claim, kein Scraping, keine KI", async () => {
    dbMock.consumeUsage.mockResolvedValueOnce(false);
    const { req, res, statusCalls, jsonCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(statusCalls).toEqual([429]);
    expect(jsonCalls[0]).toMatchObject({ code: "DEMO_QUOTA" });
    expect(dbMock.claimProjectForAnalysis).not.toHaveBeenCalled();
    expect(scrapePageMock).not.toHaveBeenCalled();
    expect(analyzeCompetitorsMock).not.toHaveBeenCalled();
    expect(buildSiteMock).not.toHaveBeenCalled();
  });

  it("Reservierung wird zurückgegeben, wenn das Projekt nicht startbar ist (409)", async () => {
    dbMock.claimProjectForAnalysis.mockResolvedValueOnce(false);
    const { req, res, statusCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(statusCalls).toEqual([409]);
    expect(dbMock.consumeUsage).toHaveBeenCalledWith("analysis_runs", 2);
    expect(dbMock.refundUsage).toHaveBeenCalledWith("analysis_runs");
  });

  it("DB-Fehler beim Zählen: blockiert (fail closed)", async () => {
    dbMock.consumeUsage.mockRejectedValueOnce(new Error("DB weg"));
    const { req, res, statusCalls } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(statusCalls).toEqual([429]);
    expect(scrapePageMock).not.toHaveBeenCalled();
  });
});

describe("handleAnalyzeRequest – Markenfarben der eigenen Website (Befund Rodloff)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.authenticateRequest.mockResolvedValue({ id: 42 });
    dbMock.getCompetitorUrlsByProject.mockResolvedValue([
      { id: 1, projectId: 1, url: "https://a.example", title: null, scrapedContent: null, scrapedAt: null, createdAt: new Date() },
    ]);
    scrapePageMock.mockImplementation(async (url: string) => makePage({ url }));
    analyzeCompetitorsMock.mockResolvedValue(BASE_INSIGHTS);
    resolveThemeMock.mockReturnValue({ backgroundColor: "#FAFAF9", accentColors: ["#C8A96E"], logoUrl: null, images: [] });
    buildSiteMock.mockResolvedValue(SITE_RESULT);
    dbMock.claimProjectForAnalysis.mockReset().mockResolvedValue(true);
    dbMock.consumeUsage.mockReset().mockResolvedValue(true);
  });

  it("extract: Farben der eigenen Seite ersetzen den Gold-Fallback", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, colorMode: "extract", ownSiteUrl: "https://own.example" });
    scrapeOwnSiteMock.mockResolvedValue({ title: "Rodloff", logoUrl: null, brandColors: ["#137f41", "#1a2430"], aboutText: null, servicesText: null, contactInfo: null });
    const { req, res } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(buildSiteMock.mock.calls[0]![0].theme.accentColors).toEqual(["#137f41", "#1a2430"]);
  });

  it("manual: gewählte Farben bleiben", async () => {
    dbMock.getProjectById.mockResolvedValue({ ...BASE_PROJECT, colorMode: "manual", ownSiteUrl: "https://own.example" });
    scrapeOwnSiteMock.mockResolvedValue({ title: "X", logoUrl: null, brandColors: ["#137f41"], aboutText: null, servicesText: null, contactInfo: null });
    const { req, res } = createMockReqRes();
    await handleAnalyzeRequest(req, res);
    expect(buildSiteMock.mock.calls[0]![0].theme.accentColors).toEqual(["#C8A96E"]);
  });
});
