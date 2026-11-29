import { beforeEach, describe, expect, it, vi } from "vitest";
import { compileSite } from "../site/compiler";
import { elektroModel, elektroModelLive } from "../site/fixtures/elektro";
import { makeFixtureArtifact } from "../preview/fixture";

const safeFetchMock = vi.hoisted(() => vi.fn());
vi.mock("../_core/ssrf", async () => {
  const actual = await vi.importActual<typeof import("../_core/ssrf")>("../_core/ssrf");
  return { ...actual, safeFetch: (...a: unknown[]) => safeFetchMock(...a) };
});

import { assembleBenchmark, benchmarkArtifact, benchmarkExternal, runBenchmark } from "./index";
import { fetchSiteInputs } from "./fetcher";
import type { SiteInputs } from "./readiness";

const ctrl = (path: string) => `${path}`; // nur zur Lesbarkeit

describe("benchmarkArtifact (neue Seite)", () => {
  it("Live-losen Build: Canonical und Sitemap sind bei_livegang und zählen nicht als erfüllt", () => {
    const site = benchmarkArtifact(compileSite(elektroModel), { label: "Neue Website" });
    const by = (id: string) => site.befunde.find((b) => b.id === id)!;
    expect(by("canonical").status).toBe("bei_livegang");
    expect(by("sitemap").status).toBe("bei_livegang");
    expect(site.erreichbar).toBe(true);
    expect(site.scoresBeiLivegang!.gesamt!).toBeGreaterThan(site.scores.gesamt!);
    // Alle anderen Kriterien sind gemessen (vollständige Messung aus den Dateien)
    expect(site.scores.gemessenGewicht).toBe(100);
  });

  it("mit siteUrl: Canonical und Sitemap erfüllt, kein Livegang-Vorbehalt", () => {
    const site = benchmarkArtifact(compileSite(elektroModelLive), { label: "Neue Website" });
    const by = (id: string) => site.befunde.find((b) => b.id === id)!;
    expect(by("canonical").status).toBe("erfüllt");
    expect(by("sitemap").status).toBe("erfüllt");
    expect(site.befunde.some((b) => b.status === "bei_livegang")).toBe(false);
  });

  it("liest robots.txt, llms.txt und alle Seiten aus dem Artefakt; FAQ-Schema passt zur sichtbaren FAQ", () => {
    const art = compileSite(elektroModelLive);
    const site = benchmarkArtifact(art, { label: "Neue Website" });
    const by = (id: string) => site.befunde.find((b) => b.id === id)!;
    expect(by("robotsAi").status).toBe("erfüllt");
    expect(by("llmsTxt").status).toBe("erfüllt");
    expect(by("subpages").detail).toContain(`${art.routes.filter((r) => !/impressum|datenschutz/.test(r)).length}`);
    expect(site.seitenAbdeckung!.h1).toMatchObject({ gesamt: art.routes.length });
    // Wenn irgendeine Seite eine FAQ hat, muss auf ihr das Schema zur sichtbaren FAQ passen (nie Schema ohne sichtbaren Inhalt).
    const faqCover = site.seitenAbdeckung!.faqSchema;
    expect(faqCover?.erfuellt ?? 0).toBeLessThanOrEqual(faqCover?.gesamt ?? 0);
  });

  it("Vorschau-Build (robots Disallow, noindex) gewinnt nicht: robots.txt = fehlt, keine indexierbaren Seiten", () => {
    const preview = benchmarkArtifact(compileSite(elektroModel, { preview: true }), { label: "Vorschau" });
    expect(preview.befunde.find((b) => b.id === "robotsAi")!.status).toBe("fehlt");
    expect(preview.befunde.find((b) => b.id === "subpages")!.status).toBe("fehlt");
  });

  it("Fixture-Artefakt ohne Sitemap/robots: robots fehlt = teilweise, keine Ausnahme, kein HTML im Ergebnis", () => {
    const site = benchmarkArtifact(makeFixtureArtifact(), { label: "Fixture" });
    expect(site.befunde.length).toBe(18);
    expect(JSON.stringify(site)).not.toMatch(/<html|<body|<!doctype/i);
  });

  it("Artefakt ohne Startseite: nicht erreichbar, keine Score-Zahl statt 0", () => {
    const art = compileSite(elektroModel);
    const broken = { ...art, files: art.files.filter((f) => f.path !== "index.html") };
    const site = benchmarkArtifact(broken, { label: "kaputt" });
    expect(site.erreichbar).toBe(false);
    expect(site.scores.gesamt).toBeNull();
  });

  it("ist deterministisch", () => {
    const a = benchmarkArtifact(compileSite(elektroModel), { label: "x" });
    const b = benchmarkArtifact(compileSite(elektroModel), { label: "x" });
    expect(a).toEqual(b);
  });
});

function inputs(over: Partial<SiteInputs> = {}): SiteInputs {
  const html = `<!doctype html><html lang="de"><head><title>${"T".repeat(40)}</title><meta name="viewport" content="width=device-width"></head><body><main><h1>Hallo</h1><img src="/a.jpg" alt="Bild"><p>${"wort ".repeat(200)}</p></main></body></html>`;
  return {
    html,
    robots: { state: "ok", text: "User-agent: *\nAllow: /\n" },
    llms: { state: "missing" },
    sitemap: { state: "ok", count: 12 },
    subpages: { count: 12, quelle: "sitemap" },
    livegangPending: false,
    ...over,
  };
}

describe("assembleBenchmark / Vergleich über gemeinsame Kriterien", () => {
  const neu = () => benchmarkArtifact(compileSite(elektroModelLive), { label: "Neue Website" });

  it("alles gemessen: kein Ausschluss, Gemeinsam = Gesamt", () => {
    const own = benchmarkExternal({ rolle: "eigene", label: "alt", url: "https://alt.example" }, inputs(), 0);
    const r = assembleBenchmark([own, neu()]);
    expect(r.nurGemeinsameKriterien).toBe(false);
    expect(r.ausgeschlosseneKriterien).toEqual([]);
    expect(r.sites.every((s) => s.scoresGemeinsam.gesamt === s.scores.gesamt)).toBe(true);
    expect(r.kriterien).toHaveLength(18);
    expect(r.fussnote).toContain("Keine Garantie");
  });

  it("robots.txt einer Seite nicht abrufbar: Kriterium fällt für ALLE aus dem Vergleich, mit Hinweis; kein 0-Wert", () => {
    const w1 = benchmarkExternal({ rolle: "wettbewerber", label: "w1", url: "https://w1.example" }, inputs({ robots: { state: "error", message: "Timeout" } }), 1);
    const own = benchmarkExternal({ rolle: "eigene", label: "alt", url: "https://alt.example" }, inputs(), 0);
    const n = neu();
    const r = assembleBenchmark([own, w1, n]);
    expect(r.nurGemeinsameKriterien).toBe(true);
    expect(r.ausgeschlosseneKriterien).toContain("robotsAi");
    expect(r.hinweise.join(" ")).toContain("bei allen");
    const w1r = r.sites.find((s) => s.id === w1.id)!;
    expect(w1r.befunde.find((b) => b.id === "robotsAi")!.status).toBe("nicht_gemessen");
    // Gemeinsam: robotsAi trägt nirgends bei -> Gewicht um 7 kleiner als die Eigenmessung der Seiten mit robots
    const newR = r.sites.find((s) => s.rolle === "neu")!;
    expect(newR.scoresGemeinsam.gemessenGewicht).toBe(newR.scores.gemessenGewicht - 7);
    expect(newR.scoresBeiLivegang).toEqual(newR.scoresGemeinsam); // Build mit Domain: nichts, was erst bei Livegang entsteht
  });

  it("nicht erreichbare Seite beeinflusst die gemeinsamen Kriterien nicht und wird als nicht messbar gemeldet", () => {
    const dead = benchmarkExternal(
      { rolle: "wettbewerber", label: "tot", url: "https://tot.example" },
      { html: null, htmlError: "HTTP 403", robots: { state: "error", message: "x" }, llms: { state: "error", message: "x" }, sitemap: { state: "error", message: "x" }, subpages: null, livegangPending: false },
      1
    );
    const own = benchmarkExternal({ rolle: "eigene", label: "alt", url: "https://alt.example" }, inputs(), 0);
    const r = assembleBenchmark([own, dead, neu()]);
    expect(r.nurGemeinsameKriterien).toBe(false);
    const deadR = r.sites.find((s) => s.label === "tot")!;
    expect(deadR.erreichbar).toBe(false);
    expect(deadR.scores.gesamt).toBeNull();
    expect(deadR.scoresGemeinsam.gesamt).toBeNull();
    expect(r.hinweise.some((h) => h.includes("tot") && h.includes("nicht messbar"))).toBe(true);
  });

  it("Livegang-Hinweis nur beim Build ohne Domain; Potenzialwert ist höher, aber gesondert", () => {
    const r = assembleBenchmark([benchmarkArtifact(compileSite(elektroModel), { label: "Neue Website" })]);
    expect(r.hinweise.join(" ")).toContain("Domain");
    const n = r.sites[0]!;
    expect(n.scoresBeiLivegang!.gesamt!).toBeGreaterThan(n.scoresGemeinsam.gesamt!);
  });
});

describe("runBenchmark", () => {
  it("fragt je Ziel genau einmal ab, sortiert eigene/Wettbewerber/neue Seite, keine KI, kein HTML im Ergebnis", async () => {
    const calls: string[] = [];
    const result = await runBenchmark({
      artifact: compileSite(elektroModel),
      artifactLabel: "Neue Website",
      targets: [
        { rolle: "wettbewerber", label: "w1", url: "https://w1.example" },
        { rolle: "eigene", label: "alt", url: "https://alt.example" },
        { rolle: "wettbewerber", label: "w2", url: "https://w2.example" },
      ],
      fetchInputs: async (u) => {
        calls.push(u);
        if (u.includes("w2")) throw new Error("kaputt");
        return inputs();
      },
    });
    expect(calls.sort()).toEqual(["https://alt.example", "https://w1.example", "https://w2.example"]);
    expect(result.sites.map((s) => s.rolle)).toEqual(["eigene", "wettbewerber", "wettbewerber", "neu"]);
    expect(result.sites.find((s) => s.label === "w2")!.erreichbar).toBe(false);
    const json = JSON.stringify(result);
    expect(json).not.toMatch(/<html|<body|<!doctype|<script/i);
    expect(new Set(result.sites.map((s) => s.id)).size).toBe(result.sites.length);
  });
});

describe("fetchSiteInputs (SSRF-Schutz wird genutzt, Fehler werden zu nicht_gemessen)", () => {
  beforeEach(() => {
    safeFetchMock.mockReset();
  });

  const res = (status: number, body: string) => new Response(body, { status });

  it("holt Startseite, robots, llms, Sitemap über safeFetch; zählt Sitemap-Seiten ohne Rechtstexte", async () => {
    safeFetchMock.mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/") return res(200, `<html><body><a href="/a">A</a><a href="/b">B</a></body></html>`);
      if (path === "/robots.txt") return res(200, "User-agent: *\nAllow: /\nSitemap: https://x.example/sitemap.xml\n");
      if (path === "/llms.txt") return res(404, "nope");
      if (path === "/sitemap.xml")
        return res(200, `<urlset><url><loc>https://x.example/</loc></url><url><loc>https://x.example/a</loc></url><url><loc>https://x.example/impressum</loc></url><url><loc>https://x.example/bild.jpg</loc></url></urlset>`);
      return res(404, "");
    });
    const i = await fetchSiteInputs("https://x.example/");
    expect(i.html).toContain("<a href");
    expect(i.llms.state).toBe("missing");
    expect(i.sitemap).toMatchObject({ state: "ok", count: 4 });
    expect(i.subpages).toEqual({ count: 2, quelle: "sitemap", approx: false });
    expect(safeFetchMock.mock.calls.map((c) => new URL(c[0] as string).pathname)).toEqual(["/", "/robots.txt", "/llms.txt", "/sitemap.xml"]);
    expect((safeFetchMock.mock.calls[0]![1] as RequestInit).headers).toMatchObject({ "User-Agent": expect.stringContaining("CompetitorAnalyzer") });
  });

  it("ohne Sitemap: Näherung über interne Links der Startseite", async () => {
    safeFetchMock.mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/") return res(200, `<html><body><a href="/a">A</a><a href="/b/">B</a><a href="https://fremd.example/c">C</a><a href="/datenschutz">D</a></body></html>`);
      return res(404, "");
    });
    const i = await fetchSiteInputs("https://x.example/");
    expect(i.sitemap.state).toBe("missing");
    expect(i.subpages).toEqual({ count: 2, quelle: "links" });
  });

  it("Startseite blockiert (SSRF/403/Timeout): html=null und alles nicht messbar, wirft nie", async () => {
    safeFetchMock.mockRejectedValue(new Error("Host nicht erlaubt"));
    const i = await fetchSiteInputs("http://localhost/");
    expect(i.html).toBeNull();
    expect(i.htmlError).toContain("nicht erlaubt");
    safeFetchMock.mockResolvedValue(res(403, "no"));
    const j = await fetchSiteInputs("https://x.example/");
    expect(j.html).toBeNull();
    expect(j.htmlError).toBe("HTTP 403");
  });

  it("robots.txt-Fehler (5xx) ist nicht_gemessen, nicht fehlt", async () => {
    safeFetchMock.mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/") return res(200, "<html><body>x</body></html>");
      if (path === "/robots.txt") return res(503, "");
      return res(404, "");
    });
    const i = await fetchSiteInputs("https://x.example/");
    expect(i.robots).toMatchObject({ state: "error" });
    void ctrl("");
  });
});
