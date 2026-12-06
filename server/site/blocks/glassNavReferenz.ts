import { compileSite } from "../compiler";
import { elektroModel } from "../fixtures/elektro";

/**
 * Eigenständige Referenzseite der Glas-Leiste für den Bau-Motor (deploy/motor/glas-leiste.html).
 * Enthält Markup, CSS und JS genau so, wie der Compiler sie für den Stil "glass-extreme" erzeugt
 * (Beispielinhalt: Fixture "Voltwerk Muster", fiktiv). Der Motor übernimmt Aufbau und Verhalten und
 * setzt Marke, Seiten und Kontaktdaten des Kunden ein.
 */
export function buildGlasLeisteReferenz(): string {
  const files = compileSite({ ...elektroModel, brand: { ...elektroModel.brand, style: "glass-extreme" } }, { preview: true }).files;
  const html = files.find((f) => f.path === "index.html")!.content;
  const css = files.find((f) => f.path === "assets/site.css")!.content;
  const js = files.find((f) => f.path === "assets/site.js")!.content;
  const start = html.indexOf('<header class="site-header gnav-top"');
  const end = html.indexOf('<div class="gnav__scrim" aria-hidden="true"></div>') + '<div class="gnav__scrim" aria-hidden="true"></div>'.length;
  if (start < 0 || end < start) throw new Error("Glas-Leiste nicht im Compiler-Ergebnis gefunden");
  return `<!doctype html>
<!-- ERZEUGT von scripts/glasLeisteReferenz.ts aus server/site/blocks/glassNav.ts. Nicht von Hand ändern. -->
<!-- Referenz Glas-Leiste (D-016) für die Stile glass / glass-extreme. Inhalte sind fiktiv (Fixture). -->
<html lang="de" class="js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Referenz Glas-Leiste</title>
<style>${css}</style>
</head>
<body>
${html.slice(start, end)}
<main id="inhalt" style="min-height:200vh;padding:40px"><h1>Seiteninhalt</h1></main>
<script>${js}</script>
</body>
</html>
`;
}
