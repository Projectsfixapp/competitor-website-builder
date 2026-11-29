/**
 * Orchestrierung des Vorher/Nachher-Benchmarks. Keine KI-Aufrufe (belastet kein Kontingent).
 */
import type { SiteArtifact } from "../../shared/siteModel";
import { benchmarkArtifact } from "./artifact";
import { fetchSiteInputs } from "./fetcher";
import { KRITERIEN, commonMeasuredIds, computeScores, evaluateSite, type SiteInputs } from "./readiness";
import { BENCHMARK_FUSSNOTE, type BenchmarkResult, type BenchmarkSite, type SiteRolle } from "./types";

export * from "./types";
export { benchmarkArtifact } from "./artifact";
export { KRITERIEN } from "./readiness";

export interface ExternalTarget {
  rolle: Exclude<SiteRolle, "neu">;
  label: string;
  url: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Bewertet eine Fremdseite aus bereits abgerufenen Eingaben (rein). */
export function benchmarkExternal(target: ExternalTarget, inputs: SiteInputs, index: number): BenchmarkSite {
  const befunde = evaluateSite(inputs);
  const erreichbar = inputs.html !== null;
  const scores = computeScores(befunde);
  return {
    id: `${target.rolle === "eigene" ? "eigene" : "w"}${target.rolle === "eigene" ? "" : index}`,
    rolle: target.rolle,
    label: target.label,
    url: target.url,
    erreichbar,
    fehler: erreichbar ? undefined : inputs.htmlError ?? "Seite nicht abrufbar.",
    befunde,
    scores,
    scoresGemeinsam: scores,
  };
}

/** Setzt die gemeinsame Vergleichsbasis und die Hinweise (rein). */
export function assembleBenchmark(sites: BenchmarkSite[], now: Date = new Date()): BenchmarkResult {
  const reachable = sites.filter((s) => s.erreichbar);
  const common = commonMeasuredIds(reachable.map((s) => s.befunde));
  const excluded = KRITERIEN.map((k) => k.id).filter((id) => !common.has(id));
  const hinweise: string[] = [];

  const withCommon = sites.map((s) => {
    if (!s.erreichbar) return { ...s, scoresGemeinsam: computeScores([]) };
    const next: BenchmarkSite = { ...s, scoresGemeinsam: computeScores(s.befunde, { nurIds: common }) };
    if (s.scoresBeiLivegang) next.scoresBeiLivegang = computeScores(s.befunde, { nurIds: common, livegangAlsErfuellt: true });
    return next;
  });

  if (excluded.length > 0) {
    const names = excluded.map((id) => KRITERIEN.find((k) => k.id === id)!.label).join("; ");
    hinweise.push(
      `Der Vergleich läuft nur über die Kriterien, die bei allen erreichbaren Seiten gemessen werden konnten. Nicht berücksichtigt: ${names}.`
    );
  }
  for (const s of sites.filter((x) => !x.erreichbar)) {
    hinweise.push(`${s.label}: nicht messbar (${s.fehler ?? "nicht erreichbar"}); nicht im Vergleich enthalten.`);
  }
  if (sites.some((s) => s.rolle === "neu" && s.befunde.some((b) => b.status === "bei_livegang"))) {
    hinweise.push(
      "Canonical und Sitemap der neuen Website entstehen erst mit der Domain und zählen heute nicht als erfüllt; der Wert mit Domain steht gesondert."
    );
  }
  hinweise.push("Fremdseiten werden an der Startseite gemessen; die Unterseiten-Zahl ist bei ihnen eine Näherung aus Sitemap bzw. internen Links.");

  return {
    version: 1,
    berechnetAm: now.toISOString(),
    sites: withCommon,
    nurGemeinsameKriterien: excluded.length > 0,
    ausgeschlosseneKriterien: excluded,
    kriterien: KRITERIEN.map((k) => ({ ...k })),
    hinweise,
    fussnote: BENCHMARK_FUSSNOTE,
  };
}

export interface RunBenchmarkInput {
  artifact: SiteArtifact;
  artifactLabel: string;
  targets: ExternalTarget[];
  /** Austauschbar für Tests (kein Netzwerk). */
  fetchInputs?: (url: string) => Promise<SiteInputs>;
  concurrency?: number;
}

export async function runBenchmark(input: RunBenchmarkInput): Promise<BenchmarkResult> {
  const fetchInputs = input.fetchInputs ?? fetchSiteInputs;
  const limit = Math.max(1, input.concurrency ?? 3);
  const results: BenchmarkSite[] = new Array(input.targets.length);

  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next++;
      if (i >= input.targets.length) return;
      const target = input.targets[i]!;
      let inputs: SiteInputs;
      try {
        inputs = await fetchInputs(target.url);
      } catch (err) {
        inputs = {
          html: null,
          htmlError: err instanceof Error ? err.message : String(err),
          robots: { state: "error", message: "nicht abrufbar" },
          llms: { state: "error", message: "nicht abrufbar" },
          sitemap: { state: "error", message: "nicht abrufbar" },
          subpages: null,
          livegangPending: false,
        };
      }
      results[i] = benchmarkExternal(target, inputs, i + 1);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, input.targets.length) }, worker));

  const neu = benchmarkArtifact(input.artifact, { label: input.artifactLabel });
  // Reihenfolge: eigene Seite, Wettbewerber, neue Seite (die Rangliste sortiert der Client nach Wert).
  const own = results.filter((s) => s.rolle === "eigene");
  const comps = results.filter((s) => s.rolle === "wettbewerber");
  return assembleBenchmark([...own, ...comps, neu]);
}
