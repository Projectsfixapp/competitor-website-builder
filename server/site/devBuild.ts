/**
 * Entwicklungs-Skript: baut die Beispiel-Fixture auf Platte.
 *   npx tsx server/site/devBuild.ts <outDir> [--live] [--preview] [--fixture=elektro|rodloff|geilstekerze]
 * `--live` setzt eine Beispiel-siteUrl (canonical, Sitemap), `--preview` baut den noindex-Vorschau-Build.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { compileSiteWithReport } from "./compiler";
import { elektroModel, elektroModelLive } from "./fixtures/elektro";
import { geilstekerzeModel } from "./fixtures/geilstekerze";
import { rodloffModel } from "./fixtures/rodloff";

const args = process.argv.slice(2);
const outDir = resolve(args.find((a) => !a.startsWith("--")) ?? "site-out");
const live = args.includes("--live");
const preview = args.includes("--preview");
const fixture = args.find((a) => a.startsWith("--fixture="))?.slice("--fixture=".length) ?? "elektro";
const models = { elektro: live ? elektroModelLive : elektroModel, rodloff: rodloffModel, geilstekerze: geilstekerzeModel };
const model = models[fixture as keyof typeof models];
if (!model) throw new Error(`Unbekannte Fixture: ${fixture} (erlaubt: ${Object.keys(models).join(", ")})`);

const { artifact, warnings, themeAdjustments } = compileSiteWithReport(model, { preview });
for (const f of artifact.files) {
  const target = join(outDir, f.path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, f.encoding === "base64" ? Buffer.from(f.content, "base64") : f.content, f.encoding === "base64" ? undefined : "utf8");
}
console.log(`Geschrieben: ${artifact.files.length} Dateien nach ${outDir}`);
console.log(`buildHash: ${artifact.buildHash}`);
console.log(`Routen: ${artifact.routes.map((r) => `/${r}`).join(" ")}`);
if (themeAdjustments.length) console.log(`Farb-Anpassungen (WCAG AA):\n  ${themeAdjustments.join("\n  ")}`);
if (warnings.length) console.log(`Claim-Warnungen:\n  ${warnings.map((w) => w.message).join("\n  ")}`);
