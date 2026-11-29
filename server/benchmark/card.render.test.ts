// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { BenchmarkCard } from "../../client/src/components/BenchmarkCard";
import { assembleBenchmark, benchmarkArtifact, benchmarkExternal } from "./index";
import { compileSite } from "../site/compiler";
import { elektroModel } from "../site/fixtures/elektro";
import type { SiteInputs } from "./readiness";

const alt: SiteInputs = {
  html: `<html><head><title>Alt</title></head><body><h2>Willkommen</h2><p>${"wort ".repeat(60)}</p></body></html>`,
  robots: { state: "missing" },
  llms: { state: "missing" },
  sitemap: { state: "missing" },
  subpages: { count: 1, quelle: "links" },
  livegangPending: false,
};

// vitest rendert JSX hier im klassischen Modus (tsconfig: preserve) und braucht React global.
(globalThis as { React?: typeof React }).React = React;

describe("BenchmarkCard (Server-Render-Rauchtest)", () => {
  it("rendert Vorher/Nachher, Rangliste, Fußnote und enthält kein HTML-Artefakt", () => {
    const data = assembleBenchmark([
      benchmarkExternal({ rolle: "eigene", label: "alt", url: "https://alt.example" }, alt, 0),
      benchmarkArtifact(compileSite(elektroModel), { label: "Neue Website" }),
    ]);
    const html = renderToString(createElement(BenchmarkCard, { data }));
    expect(html).toContain("Vorher / Nachher");
    expect(html).toContain("Ihre Seite heute");
    expect(html).toContain("Neue Website");
    expect(html).toContain("Rangliste");
    expect(html).toContain("Keine Garantie für Google-Positionen");
    expect(html).toContain("Alle 18 Kriterien");
  });

  it("ohne neue Seite rendert nichts", () => {
    const data = assembleBenchmark([benchmarkExternal({ rolle: "eigene", label: "alt", url: "https://alt.example" }, alt, 0)]);
    expect(renderToString(createElement(BenchmarkCard, { data }))).toBe("");
  });
});
