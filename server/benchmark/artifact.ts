/**
 * Readiness der NEUEN Website aus dem SiteArtifact (alle Seiten, robots.txt, llms.txt, sitemap.xml aus den Dateien).
 * Keine KI, kein Netzwerk. Dieselben Kriterien und Schwellen wie bei Fremdseiten (readiness.ts).
 */
import type { SiteArtifact, SiteFile } from "../../shared/siteModel";
import type { Befund, BenchmarkSite, KriteriumId } from "./types";
import {
  analyzeHtml,
  computeScores,
  evaluatePageFacts,
  evaluateSiteLevel,
  isLegalPath,
  sortBefunde,
  type SiteInputs,
} from "./readiness";

function text(f: SiteFile | undefined): string | null {
  if (!f) return null;
  return f.encoding === "base64" ? Buffer.from(f.content, "base64").toString("utf-8") : f.content;
}

function isPageFile(path: string): boolean {
  return path === "index.html" || /^[^/]+(\/[^/]+)*\/index\.html$/.test(path);
}

function slugOf(path: string): string {
  return path === "index.html" ? "" : path.replace(/\/index\.html$/, "");
}

export interface ArtifactBenchmarkOptions {
  label: string;
  /** Öffentliche Domain, falls schon gesetzt; sonst null. */
  url?: string | null;
}

export function benchmarkArtifact(artifact: SiteArtifact, opts: ArtifactBenchmarkOptions): BenchmarkSite {
  const files = new Map(artifact.files.map((f) => [f.path, f]));
  const indexHtml = text(files.get("index.html"));
  const id = "neu";

  if (indexHtml === null) {
    return {
      id,
      rolle: "neu",
      label: opts.label,
      url: opts.url ?? null,
      erreichbar: false,
      fehler: "Build ohne Startseite (index.html).",
      befunde: sortBefunde(evaluateSiteLevel({ html: null, robots: { state: "missing" }, llms: { state: "missing" }, sitemap: { state: "missing" }, subpages: null, livegangPending: false })),
      scores: computeScores([]),
      scoresGemeinsam: computeScores([]),
    };
  }

  // Seiten des Builds (ohne 404.html, ohne noindex-Seiten für die Zählung)
  const pages = artifact.files
    .filter((f) => isPageFile(f.path))
    .map((f) => ({ slug: slugOf(f.path), html: text(f) ?? "" }));

  const pageFacts = pages.map((p) => ({ slug: p.slug, facts: analyzeHtml(p.html) }));
  const startFacts = pageFacts.find((p) => p.slug === "")!.facts;
  const livegangPending = !startFacts.canonical;

  const indexable = pageFacts.filter((p) => !/noindex/i.test(p.facts.robotsMeta ?? ""));
  const countable = indexable.filter((p) => !isLegalPath(p.slug));

  const sitemapXml = text(files.get("sitemap.xml"));
  const robotsTxt = text(files.get("robots.txt"));
  const llmsTxt = text(files.get("llms.txt"));

  const inputs: SiteInputs = {
    html: indexHtml,
    robots: robotsTxt === null ? { state: "missing" } : { state: "ok", text: robotsTxt },
    llms: llmsTxt === null ? { state: "missing" } : { state: "ok", text: llmsTxt },
    sitemap:
      sitemapXml === null
        ? { state: "livegang" }
        : { state: "ok", count: Array.from(sitemapXml.matchAll(/<loc>\s*[^<\s]+\s*<\/loc>/gi)).length },
    subpages: { count: countable.length, quelle: "artifact" },
    livegangPending,
  };

  const befunde: Befund[] = sortBefunde([...evaluatePageFacts(startFacts, { livegangPending }), ...evaluateSiteLevel(inputs)]);

  // Information: wie viele Seiten des Builds erfüllen die Seitenkriterien (fließt nicht in den Score)
  const seitenAbdeckung: Partial<Record<KriteriumId, { erfuellt: number; gesamt: number }>> = {};
  for (const p of pageFacts) {
    for (const b of evaluatePageFacts(p.facts, { livegangPending })) {
      if (b.status === "nicht_gemessen") continue;
      const cur = (seitenAbdeckung[b.id] ??= { erfuellt: 0, gesamt: 0 });
      cur.gesamt += 1;
      if (b.status === "erfüllt") cur.erfuellt += 1;
    }
  }

  const scores = computeScores(befunde);
  return {
    id,
    rolle: "neu",
    label: opts.label,
    url: opts.url ?? null,
    erreichbar: true,
    befunde,
    scores,
    scoresGemeinsam: scores,
    scoresBeiLivegang: computeScores(befunde, { livegangAlsErfuellt: true }),
    seitenAbdeckung,
  };
}
