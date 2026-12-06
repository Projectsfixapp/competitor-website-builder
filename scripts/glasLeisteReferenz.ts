/**
 * Erzeugt deploy/motor/glas-leiste.html: Referenz der Glas-Leiste (D-016) für den Bau-Motor.
 * Quelle ist der Compiler (blocks/glassNav.ts), damit Motor und Compiler nicht auseinanderlaufen.
 * Aufruf: npx tsx scripts/glasLeisteReferenz.ts  (glassNav.test.ts prüft, dass die Datei aktuell ist)
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGlasLeisteReferenz } from "../server/site/blocks/glassNavReferenz";

const out = join(process.cwd(), "deploy", "motor", "glas-leiste.html");
writeFileSync(out, buildGlasLeisteReferenz(), "utf8");
console.log(`geschrieben: ${out}`);
