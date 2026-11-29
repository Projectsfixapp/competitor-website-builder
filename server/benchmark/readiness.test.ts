import { describe, expect, it } from "vitest";
import {
  KRITERIEN,
  analyzeHtml,
  commonMeasuredIds,
  computeScores,
  evaluatePageFacts,
  evaluateSite,
  evaluateSiteLevel,
  isRootBlocked,
  parseRobots,
  type SiteInputs,
} from "./readiness";
import type { Befund, BefundStatus, KriteriumId } from "./types";

const T30 = "Elektro Voltwerk in Musterstadt | Meisterbetrieb"; // 48 Zeichen
const D100 = "Elektroinstallation, Photovoltaik und Wallboxen vom Meisterbetrieb in Musterstadt, mit Festpreis und Termin in 14 Tagen.";

function page(opts: { head?: string; body?: string } = {}): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8">${opts.head ?? ""}</head><body>${opts.body ?? ""}</body></html>`;
}

function check(html: string, id: KriteriumId, ctx = { livegangPending: false }): Befund {
  return evaluatePageFacts(analyzeHtml(html), ctx).find((b) => b.id === id)!;
}

const words = (n: number) => Array.from({ length: n }, (_, i) => `wort${i}`).join(" ");

describe("Gewichte", () => {
  it("summieren sich auf 100 (SEO 50 / GEO 50), jedes Kriterium genau einmal", () => {
    expect(KRITERIEN.reduce((s, k) => s + k.gewicht, 0)).toBe(100);
    expect(KRITERIEN.filter((k) => k.gruppe === "seo").reduce((s, k) => s + k.gewicht, 0)).toBe(50);
    expect(KRITERIEN.filter((k) => k.gruppe === "geo").reduce((s, k) => s + k.gewicht, 0)).toBe(50);
    expect(new Set(KRITERIEN.map((k) => k.id)).size).toBe(KRITERIEN.length);
  });
});

describe("Titel und Meta-Description", () => {
  it("erfüllt / teilweise (Länge) / fehlt", () => {
    expect(check(page({ head: `<title>${T30}</title>` }), "title").status).toBe("erfüllt");
    expect(check(page({ head: `<title>Kurz</title>` }), "title").status).toBe("teilweise");
    expect(check(page({ head: `<title>${"x".repeat(90)}</title>` }), "title").status).toBe("teilweise");
    expect(check(page(), "title").status).toBe("fehlt");
  });

  it("Meta-Description 70–170", () => {
    expect(check(page({ head: `<meta name="description" content="${D100}">` }), "metaDescription").status).toBe("erfüllt");
    expect(check(page({ head: `<meta name="description" content="zu kurz">` }), "metaDescription").status).toBe("teilweise");
    expect(check(page(), "metaDescription").status).toBe("fehlt");
  });
});

describe("H1 und Hierarchie", () => {
  it("genau eine H1 erfüllt, mehrere teilweise, keine fehlt", () => {
    expect(check(page({ body: "<h1>A</h1>" }), "h1").status).toBe("erfüllt");
    expect(check(page({ body: "<h1>A</h1><h1>B</h1>" }), "h1").status).toBe("teilweise");
    expect(check(page({ body: "<h2>A</h2>" }), "h1").status).toBe("fehlt");
  });

  it("übersprungene Ebene = teilweise, sauber = erfüllt, kaum Überschriften = fehlt", () => {
    expect(check(page({ body: "<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>" }), "headingHierarchy").status).toBe("erfüllt");
    expect(check(page({ body: "<h1>A</h1><h3>C</h3>" }), "headingHierarchy").status).toBe("teilweise");
    expect(check(page({ body: "<h1>A</h1>" }), "headingHierarchy").status).toBe("fehlt");
  });
});

describe("Canonical", () => {
  const withCanon = page({ head: `<link rel="canonical" href="https://example.de/">` });
  it("vorhanden = erfüllt, auch im Artefaktmodus", () => {
    expect(check(withCanon, "canonical").status).toBe("erfüllt");
    expect(check(withCanon, "canonical", { livegangPending: true }).status).toBe("erfüllt");
  });
  it("fehlt bei Fremdseiten, bei der neuen Seite ohne Domain `bei_livegang` (nie erfüllt)", () => {
    expect(check(page(), "canonical").status).toBe("fehlt");
    expect(check(page(), "canonical", { livegangPending: true }).status).toBe("bei_livegang");
  });
});

describe("Open Graph, Viewport, Landmarken, Alt-Text", () => {
  it("Open Graph: 3/3 erfüllt, 1–2 teilweise, 0 fehlt", () => {
    const og = (t: string, d: string, i: string) =>
      page({ head: `${t ? `<meta property="og:title" content="${t}">` : ""}${d ? `<meta property="og:description" content="${d}">` : ""}${i ? `<meta property="og:image" content="${i}">` : ""}` });
    expect(check(og("a", "b", "https://x/i.png"), "openGraph").status).toBe("erfüllt");
    expect(check(og("a", "b", ""), "openGraph").status).toBe("teilweise");
    expect(check(og("", "", ""), "openGraph").status).toBe("fehlt");
  });

  it("Viewport", () => {
    expect(check(page({ head: `<meta name="viewport" content="width=device-width, initial-scale=1">` }), "viewport").status).toBe("erfüllt");
    expect(check(page({ head: `<meta name="viewport" content="width=1024">` }), "viewport").status).toBe("teilweise");
    expect(check(page(), "viewport").status).toBe("fehlt");
  });

  it("Landmarken: auch per role-Attribut", () => {
    expect(check(page({ body: "<header></header><nav></nav><main></main><footer></footer>" }), "landmarks").status).toBe("erfüllt");
    expect(check(page({ body: `<div role="banner"></div><div role="navigation"></div><div role="main"></div><div role="contentinfo"></div>` }), "landmarks").status).toBe("erfüllt");
    expect(check(page({ body: "<header></header><main></main>" }), "landmarks").status).toBe("teilweise");
    expect(check(page({ body: "<div></div>" }), "landmarks").status).toBe("fehlt");
  });

  it("Alt-Text-Abdeckung; Tracking-Pixel, aria-hidden und data:-Platzhalter zählen nicht", () => {
    const imgs = (n: number, withAlt: number) =>
      Array.from({ length: n }, (_, i) => `<img src="/i${i}.jpg" ${i < withAlt ? `alt="Bild ${i}"` : ""}>`).join("");
    expect(check(page({ body: imgs(10, 10) }), "altText").status).toBe("erfüllt");
    expect(check(page({ body: imgs(10, 6) }), "altText").status).toBe("teilweise");
    expect(check(page({ body: imgs(10, 1) }), "altText").status).toBe("fehlt");
    const noise = `<img src="/a.jpg" alt="ok"><img src="/pixel.gif" width="1" height="1"><img src="/d.jpg" aria-hidden="true"><img src="data:image/gif;base64,AAAA">`;
    const r = check(page({ body: noise }), "altText");
    expect(r.status).toBe("erfüllt");
    expect(r.detail).toContain("1 von 1");
  });

  it("keine Bilder: nicht gemessen, nicht 0", () => {
    expect(check(page({ body: "<p>Text</p>" }), "altText").status).toBe("nicht_gemessen");
  });
});

describe("JSON-LD, Organization, FAQ", () => {
  const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

  it("JSON-LD: gültig erfüllt, ungültig teilweise, keins fehlt", () => {
    expect(check(page({ head: ld({ "@type": "WebSite", name: "x" }) }), "jsonLd").status).toBe("erfüllt");
    expect(check(page({ head: `<script type="application/ld+json">{kaputt</script>` }), "jsonLd").status).toBe("teilweise");
    expect(check(page(), "jsonLd").status).toBe("fehlt");
  });

  it("Organization/LocalBusiness inkl. Untertypen und @graph", () => {
    expect(check(page({ head: ld({ "@graph": [{ "@type": "WebSite" }, { "@type": "Electrician", name: "V" }] }) }), "orgSchema").status).toBe("erfüllt");
    expect(check(page({ head: ld({ "@type": ["Thing", "LocalBusiness"], name: "V" }) }), "orgSchema").status).toBe("erfüllt");
    expect(check(page({ head: ld({ "@type": "Organization" }) }), "orgSchema").status).toBe("teilweise");
    expect(check(page({ head: ld({ "@type": "WebSite", name: "x" }) }), "orgSchema").status).toBe("fehlt");
  });

  const faqBody = `<main><details><summary>Was kostet eine Wallbox?</summary><p>Ab Festpreis.</p></details><details><summary>Wie schnell kommt ihr?</summary><p>In 14 Tagen.</p></details></main>`;
  const faqSchema = (qs: string[]) =>
    ld({ "@type": "FAQPage", mainEntity: qs.map((q) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: "x" } })) });

  it("FAQ sichtbar + passendes Schema = erfüllt", () => {
    expect(check(page({ head: faqSchema(["Was kostet eine Wallbox?", "Wie schnell kommt ihr?"]), body: faqBody }), "faqSchema").status).toBe("erfüllt");
  });
  it("FAQ sichtbar ohne Schema = teilweise; Schema weicht ab = teilweise", () => {
    expect(check(page({ body: faqBody }), "faqSchema").status).toBe("teilweise");
    expect(check(page({ head: faqSchema(["Erfundene Frage eins?", "Erfundene Frage zwei?"]), body: faqBody }), "faqSchema").status).toBe("teilweise");
  });
  it("Schema ohne sichtbare FAQ (widerspricht dem sichtbaren Inhalt) = fehlt; keine FAQ = fehlt", () => {
    expect(check(page({ head: faqSchema(["Nur im Schema?"]), body: "<p>Nichts</p>" }), "faqSchema").status).toBe("fehlt");
    expect(check(page({ body: "<p>Nichts</p>" }), "faqSchema").status).toBe("fehlt");
  });
});

describe("Inhalt ohne JavaScript und Fragen-Überschriften", () => {
  it("Wortzahl im Roh-HTML: SPA-Hülle fehlt, viel Text erfüllt; Skripte zählen nicht", () => {
    expect(check(page({ body: `<div id="root"></div><script>${words(500)}</script>` }), "noJsContent").status).toBe("fehlt");
    expect(check(page({ body: `<p>${words(80)}</p>` }), "noJsContent").status).toBe("teilweise");
    expect(check(page({ body: `<p>${words(200)}</p>` }), "noJsContent").status).toBe("erfüllt");
  });

  it("Fragen-Überschriften: 3+ erfüllt, 1–2 teilweise, 0 fehlt", () => {
    const h = (n: number) => Array.from({ length: n }, (_, i) => `<h2>Frage Nummer ${i}?</h2>`).join("");
    expect(check(page({ body: h(3) }), "questionHeadings").status).toBe("erfüllt");
    expect(check(page({ body: h(1) }), "questionHeadings").status).toBe("teilweise");
    expect(check(page({ body: "<h2>Leistungen</h2>" }), "questionHeadings").status).toBe("fehlt");
  });
});

describe("robots.txt", () => {
  it("Gruppen- und Root-Auswertung", () => {
    const { groups } = parseRobots("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin\n");
    expect(isRootBlocked(groups, "GPTBot")).toBe(true);
    expect(isRootBlocked(groups, "PerplexityBot")).toBe(false);
    const all = parseRobots("User-agent: *\nDisallow: /\n").groups;
    expect(isRootBlocked(all, "OAI-SearchBot")).toBe(true);
    const mix = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /\n").groups;
    expect(isRootBlocked(mix, "Googlebot")).toBe(false);
    expect(isRootBlocked(mix, "Bingbot")).toBe(true);
  });

  const base: SiteInputs = { html: "<html></html>", robots: { state: "missing" }, llms: { state: "missing" }, sitemap: { state: "missing" }, subpages: null, livegangPending: false };
  const robots = (probe: SiteInputs["robots"]) => evaluateSiteLevel({ ...base, robots: probe }).find((b) => b.id === "robotsAi")!;

  it("offen = erfüllt; Training-Bot-Sperre zählt nicht; teilweise ausgesperrt = teilweise; alles zu = fehlt", () => {
    expect(robots({ state: "ok", text: "User-agent: *\nAllow: /\n" }).status).toBe("erfüllt");
    expect(robots({ state: "ok", text: "User-agent: GPTBot\nDisallow: /\nUser-agent: CCBot\nDisallow: /\n" }).status).toBe("erfüllt");
    expect(robots({ state: "ok", text: "User-agent: PerplexityBot\nDisallow: /\n" }).status).toBe("teilweise");
    expect(robots({ state: "ok", text: "User-agent: *\nDisallow: /\n" }).status).toBe("fehlt");
  });
  it("fehlende robots.txt = teilweise, Soft-404 (HTML) ebenso, nicht abrufbar = nicht gemessen", () => {
    expect(robots({ state: "missing" }).status).toBe("teilweise");
    expect(robots({ state: "ok", text: "<!doctype html><html></html>" }).status).toBe("teilweise");
    expect(robots({ state: "error", message: "Timeout" }).status).toBe("nicht_gemessen");
  });
});

describe("llms.txt, Sitemap, Unterseiten", () => {
  const base: SiteInputs = { html: "<html></html>", robots: { state: "missing" }, llms: { state: "missing" }, sitemap: { state: "missing" }, subpages: null, livegangPending: false };
  const get = (over: Partial<SiteInputs>, id: KriteriumId) => evaluateSiteLevel({ ...base, ...over }).find((b) => b.id === id)!;

  it("llms.txt", () => {
    expect(get({ llms: { state: "ok", text: "# Name\n\n> x" } }, "llmsTxt").status).toBe("erfüllt");
    expect(get({ llms: { state: "ok", text: "<html>404</html>" } }, "llmsTxt").status).toBe("fehlt");
    expect(get({ llms: { state: "missing" } }, "llmsTxt").status).toBe("fehlt");
    expect(get({ llms: { state: "error", message: "x" } }, "llmsTxt").status).toBe("nicht_gemessen");
  });

  it("Sitemap: bei neuer Seite ohne Domain bei_livegang, nicht abrufbar nicht gemessen", () => {
    expect(get({ sitemap: { state: "ok", count: 9 } }, "sitemap").status).toBe("erfüllt");
    expect(get({ sitemap: { state: "livegang" } }, "sitemap").status).toBe("bei_livegang");
    expect(get({ sitemap: { state: "missing" } }, "sitemap").status).toBe("fehlt");
    expect(get({ sitemap: { state: "error", message: "x" } }, "sitemap").status).toBe("nicht_gemessen");
  });

  it("Unterseiten: Schwellen und Kennzeichnung der Näherung", () => {
    expect(get({ subpages: { count: 7, quelle: "artifact" } }, "subpages").status).toBe("erfüllt");
    expect(get({ subpages: { count: 3, quelle: "sitemap" } }, "subpages").status).toBe("teilweise");
    expect(get({ subpages: { count: 0, quelle: "links" } }, "subpages").status).toBe("fehlt");
    expect(get({ subpages: { count: 40, quelle: "sitemap" } }, "subpages").detail).toContain("Näherung");
    expect(get({ subpages: null }, "subpages").status).toBe("nicht_gemessen");
  });
});

describe("Score-Berechnung", () => {
  const mk = (id: KriteriumId, status: BefundStatus): Befund => {
    const k = KRITERIEN.find((x) => x.id === id)!;
    return { id, label: k.label, gruppe: k.gruppe, gewicht: k.gewicht, status, detail: "" };
  };

  it("alles erfüllt = 100/100/100; alles fehlt = 0", () => {
    const all = (s: BefundStatus) => KRITERIEN.map((k) => mk(k.id, s));
    expect(computeScores(all("erfüllt"))).toEqual({ seo: 100, geo: 100, gesamt: 100, gemessenGewicht: 100 });
    expect(computeScores(all("fehlt"))).toEqual({ seo: 0, geo: 0, gesamt: 0, gemessenGewicht: 100 });
  });

  it("teilweise zählt halb, gewichtet", () => {
    const b = [mk("title", "erfüllt"), mk("metaDescription", "teilweise"), mk("h1", "fehlt")];
    // (7*1 + 7*0.5 + 0) / 21 = 0,5
    expect(computeScores(b).seo).toBe(50);
    expect(computeScores(b).geo).toBeNull();
  });

  it("nicht_gemessen ist weder Zähler noch Nenner (nie 0)", () => {
    const b = [mk("title", "erfüllt"), mk("metaDescription", "nicht_gemessen")];
    expect(computeScores(b)).toMatchObject({ seo: 100, gemessenGewicht: 7 });
    const alleOffen = computeScores(KRITERIEN.map((k) => mk(k.id, "nicht_gemessen")));
    expect(alleOffen).toEqual({ seo: null, geo: null, gesamt: null, gemessenGewicht: 0 });
  });

  it("bei_livegang zählt 0, im Potenzialwert als erfüllt", () => {
    const b = [mk("title", "erfüllt"), mk("canonical", "bei_livegang")];
    expect(computeScores(b).seo).toBe(Math.round((7 / 11) * 100));
    expect(computeScores(b, { livegangAlsErfuellt: true }).seo).toBe(100);
  });

  it("gemeinsame Kriterien: nur was überall gemessen wurde; Vergleich über die Schnittmenge", () => {
    const a = [mk("title", "erfüllt"), mk("robotsAi", "erfüllt")];
    const bList = [mk("title", "fehlt"), mk("robotsAi", "nicht_gemessen")];
    const common = commonMeasuredIds([a, bList]);
    expect(Array.from(common)).toContain("title");
    expect(common.has("robotsAi")).toBe(false);
    expect(computeScores(a, { nurIds: common }).gesamt).toBe(100);
    expect(computeScores(bList, { nurIds: common }).gesamt).toBe(0);
  });
});

describe("evaluateSite", () => {
  it("nicht abrufbare Seite: alle Kriterien nicht_gemessen, kein Score", () => {
    const befunde = evaluateSite({ html: null, htmlError: "HTTP 403", robots: { state: "error", message: "x" }, llms: { state: "error", message: "x" }, sitemap: { state: "error", message: "x" }, subpages: null, livegangPending: false });
    expect(befunde).toHaveLength(KRITERIEN.length);
    expect(befunde.every((b) => b.status === "nicht_gemessen")).toBe(true);
    expect(befunde[0]!.detail).toContain("HTTP 403");
    expect(computeScores(befunde).gesamt).toBeNull();
  });
});
