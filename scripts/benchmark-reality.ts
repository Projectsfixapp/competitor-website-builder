/**
 * Realitätscheck des SEO-/GEO-Benchmarks (manuell, nicht Teil der Tests).
 *
 *   npx tsx scripts/benchmark-reality.ts artifacts <artefakt.json> [...]
 *   npx tsx scripts/benchmark-reality.ts live <https://seite> [...]
 *
 * `live` ruft je Seite nur Startseite, robots.txt, llms.txt und Sitemap ab (GET, einmalig, 1,5 s Pause).
 */
import fs from "node:fs";
import { benchmarkArtifact, benchmarkExternal } from "../server/benchmark/index";
import { fetchSiteInputs } from "../server/benchmark/fetcher";
import type { BenchmarkSite } from "../server/benchmark/types";

const [mode, ...args] = process.argv.slice(2);
const out: BenchmarkSite[] = [];

if (mode === "artifacts") {
  for (const f of args) {
    const artifact = JSON.parse(fs.readFileSync(f, "utf-8"));
    out.push(benchmarkArtifact(artifact, { label: f.split(/[\\/]/).pop()! }));
  }
} else if (mode === "live") {
  for (const u of args) {
    const inputs = await fetchSiteInputs(u);
    out.push(benchmarkExternal({ rolle: "wettbewerber", label: u, url: u }, inputs, out.length + 1));
    await new Promise((r) => setTimeout(r, 1500));
  }
} else {
  console.error("Aufruf: artifacts <datei.json>... | live <url>...");
  process.exit(1);
}

for (const s of out) {
  console.log("\n==", s.label, s.erreichbar ? "" : `NICHT ERREICHBAR: ${s.fehler}`, JSON.stringify(s.scores), s.scoresBeiLivegang ? `bei Livegang ${JSON.stringify(s.scoresBeiLivegang)}` : "");
  for (const b of s.befunde) console.log(`  ${b.gruppe} ${String(b.gewicht).padStart(2)} ${b.id.padEnd(17)} ${b.status.padEnd(14)} ${b.detail}`);
}
