/**
 * Baut die Beispiel-Fixture (fiktive Marke „Voltwerk Muster") einmal je Designstil auf Platte.
 * Die Vorschaubilder im Formular (client/public/style-previews/*.webp) sind Screenshots GENAU dieser Ausgabe,
 * also echte Compiler-Ergebnisse, keine Entwürfe.
 *
 *   npx tsx scripts/stylePreviews.ts <outDir>
 * Danach: python scripts/stylePreviews.py <outDir>  (Screenshots + WebP)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { DESIGN_STYLE_IDS } from "../shared/designStyles";
import { compileSite } from "../server/site/compiler";
import { elektroModel } from "../server/site/fixtures/elektro";

const outDir = resolve(process.argv[2] ?? "style-previews-out");
for (const style of DESIGN_STYLE_IDS) {
  const artifact = compileSite({ ...elektroModel, brand: { ...elektroModel.brand, style } });
  for (const f of artifact.files) {
    const target = join(outDir, style, f.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, f.encoding === "base64" ? Buffer.from(f.content, "base64") : f.content);
  }
  console.log(`${style}: ${artifact.files.length} Dateien, ${artifact.buildHash.slice(0, 12)}`);
}
