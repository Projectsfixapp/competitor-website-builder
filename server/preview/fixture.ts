import type { SiteArtifact, SiteFile } from "@shared/siteModel";

/** Handgebautes Test-Artefakt (kein Compiler-Code): mehrere Seiten, CSS, JS, Binärdatei, 404. */
export function makeFixtureArtifact(buildHash = "a".repeat(64)): SiteArtifact {
  const html = (title: string, body: string): string =>
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${title}</title>` +
    `<link rel="stylesheet" href="/assets/site.css"></head><body>${body}<script src="/assets/site.js"></script></body></html>`;
  const files: SiteFile[] = [
    {
      path: "index.html",
      contentType: "text/html",
      encoding: "utf8",
      content: html(
        "Start",
        `<h1>Start</h1><a id="in" href="/leistungen/">Leistungen</a><a id="rel" href="leistungen/">rel</a>` +
          `<a id="ext" href="https://example.org/x">extern</a><form action="/send" method="post"><button>Senden</button></form>`
      ),
    },
    { path: "leistungen/index.html", contentType: "text/html", encoding: "utf8", content: html("Leistungen", `<h1>Leistungen</h1>`) },
    { path: "404.html", contentType: "text/html", encoding: "utf8", content: html("Nicht gefunden", `<h1>404</h1>`) },
    {
      path: "assets/site.css",
      contentType: "text/css",
      encoding: "utf8",
      content: `body{background:url(/assets/bg.png)} .x{background:url("/assets/y.png")}`,
    },
    { path: "assets/site.js", contentType: "application/javascript", encoding: "utf8", content: `window.__animated = true;` },
    {
      path: "assets/bg.png",
      contentType: "image/png",
      encoding: "base64",
      // 1x1 PNG
      content: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    },
  ];
  return { modelVersion: 1, buildHash, files, routes: ["", "leistungen"] };
}
