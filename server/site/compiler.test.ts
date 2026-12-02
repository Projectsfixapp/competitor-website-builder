import { describe, expect, it } from "vitest";
import { SiteArtifact, SiteModel, siteModelSchema } from "../../shared/siteModel";
import { compileSite, compileSiteWithReport, SiteCompileError } from "./compiler";
import { elektroModel, elektroModelLive } from "./fixtures/elektro";
import { SITE_JS } from "./js";
import { escapeAttr, escapeHtml, safeJsonLd } from "./escape";

const clone = (): SiteModel => JSON.parse(JSON.stringify(elektroModel));
const fileOf = (a: SiteArtifact, path: string): string => {
  const f = a.files.find((x) => x.path === path);
  if (!f) throw new Error(`Datei fehlt: ${path}`);
  return f.content;
};
const pagePath = (slug: string) => (slug === "" ? "index.html" : `${slug}/index.html`);
const stripScripts = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "");
const ldBlocks = (html: string): unknown[] =>
  Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).map((m) => JSON.parse(m[1]));

describe("Schema und Grundverhalten", () => {
  it("Fixture ist ein gültiges SiteModel mit 8 Seiten und scrollStory auf der Startseite", () => {
    const parsed = siteModelSchema.parse(elektroModel);
    expect(parsed.pages).toHaveLength(8);
    expect(parsed.pages[0].blocks.some((b) => b.type === "scrollStory")).toBe(true);
    expect(elektroModelLive.siteUrl).toBeTruthy();
  });

  it("lehnt ungültige Modelle ab (Schema-Validierung im Compiler)", () => {
    const bad = clone() as unknown as { pages: Array<{ slug: string }> };
    bad.pages[1].slug = "Gross/Schreibung";
    expect(() => compileSite(bad as unknown as SiteModel)).toThrow();
  });

  it("erzeugt alle erwarteten Dateien", () => {
    const a = compileSite(elektroModelLive);
    const paths = a.files.map((f) => f.path);
    for (const p of ["index.html", "elektroinstallation/index.html", "wallbox-ladestation/index.html", "kontakt/index.html", "impressum/index.html", "datenschutz/index.html", "assets/site.css", "assets/site.js", "sitemap.xml", "robots.txt", "llms.txt", "404.html"]) {
      expect(paths).toContain(p);
    }
    expect(a.routes).toEqual(elektroModel.pages.map((p) => p.slug));
    expect(paths).toEqual([...paths].sort());
  });

  it("ist deterministisch: gleiche Eingabe, gleicher Hash und gleiche Dateien", () => {
    const a = compileSite(elektroModel);
    const b = compileSite(clone());
    expect(a.buildHash).toBe(b.buildHash);
    expect(a.buildHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.files).toEqual(b.files);
    const changed = clone();
    changed.brand.name = "Anderer Name";
    expect(compileSite(changed).buildHash).not.toBe(a.buildHash);
    expect(compileSite(elektroModel, { preview: true }).buildHash).not.toBe(a.buildHash);
  });

  it("bricht bei doppelten Slugs, fehlender Startseite und toten Links ab", () => {
    const dup = clone();
    dup.pages[2].slug = dup.pages[1].slug;
    expect(() => compileSite(dup)).toThrow(SiteCompileError);

    const nohome = clone();
    nohome.pages = nohome.pages.slice(1);
    expect(() => compileSite(nohome)).toThrow(/Startseite/);

    const dead = clone();
    const hero = dead.pages[0].blocks[0];
    if (hero.type !== "hero") throw new Error("Fixture");
    hero.primaryCta.href = "/gibt-es-nicht";
    expect(() => compileSite(dead)).toThrow(/toter Link/);

    for (const evil of ["javascript:alert(1)", "data:text/html,x", "//evil.example/x", "/a/b"]) {
      const m = clone();
      const h = m.pages[0].blocks[0];
      if (h.type !== "hero") throw new Error("Fixture");
      h.primaryCta.href = evil;
      expect(() => compileSite(m), evil).toThrow(SiteCompileError);
    }
  });

  it("lehnt unsichere Bildquellen ab", () => {
    const m = clone();
    const h = m.pages[0].blocks[0];
    if (h.type !== "hero") throw new Error("Fixture");
    h.image = { src: "javascript:alert(1)", alt: "x", width: null, height: null };
    expect(() => compileSite(m)).toThrow(/Bildquelle/);
  });

  it("Seiten ohne hero bekommen einen Seitenkopf mit H1; Hero nicht an erster Stelle wird H2", () => {
    const m = clone();
    const home = m.pages[0];
    const hero = home.blocks.shift()!;
    home.blocks.push(hero); // Hero jetzt am Ende
    const html = fileOf(compileSite(m), "index.html");
    expect((html.match(/<h1[\s>]/g) ?? []).length).toBe(1);
    expect(html).toContain('class="page-head__title"');
  });
});

describe("Links und Pfade", () => {
  /** Linkchecker über das Artefakt, unter einem Fremd-Basispfad ausgeliefert. */
  function checkLinks(a: SiteArtifact, base = "http://example.test/preview/abc123/") {
    const have = new Set(a.files.map((f) => f.path));
    const htmlOf = (p: string) => fileOf(a, p);
    const problems: string[] = [];
    let checked = 0;
    for (const f of a.files.filter((x) => x.path.endsWith(".html"))) {
      if (f.path === "404.html") continue;
      const pageUrl = new URL(f.path === "index.html" ? "" : f.path.replace(/index\.html$/, ""), base);
      const html = stripScripts(f.content);
      const refs = Array.from(html.matchAll(/\s(?:href|src)="([^"]*)"/g)).map((m) => m[1].replace(/&amp;/g, "&"));
      for (const ref of refs) {
        if (/^(mailto:|tel:|data:|https?:)/i.test(ref)) continue;
        const u = new URL(ref, pageUrl);
        checked++;
        if (!u.pathname.startsWith(new URL(base).pathname)) {
          problems.push(`${f.path}: ${ref} verlässt den Basispfad`);
          continue;
        }
        let rel = u.pathname.slice(new URL(base).pathname.length);
        const target = rel === "" || rel.endsWith("/") ? `${rel}index.html` : rel;
        if (!have.has(target)) {
          problems.push(`${f.path}: ${ref} → ${target} existiert nicht`);
          continue;
        }
        if (u.hash && target.endsWith(".html")) {
          const id = u.hash.slice(1);
          if (!htmlOf(target).includes(`id="${id}"`)) problems.push(`${f.path}: Anker ${ref} fehlt`);
        }
      }
    }
    return { problems, checked };
  }

  it("alle internen Links, Assets und Anker zeigen auf Existierendes (unter /preview/<token>/)", () => {
    const { problems, checked } = checkLinks(compileSite(elektroModel, { preview: true }));
    expect(problems).toEqual([]);
    expect(checked).toBeGreaterThan(80);
  });

  it("funktioniert auch unter Wurzel und mit Live-Build", () => {
    expect(checkLinks(compileSite(elektroModelLive), "http://example.test/").problems).toEqual([]);
  });

  it("Linkchecker erkennt kaputte Links (Positivkontrolle)", () => {
    const a = compileSite(elektroModel);
    const broken: SiteArtifact = { ...a, files: a.files.map((f) => (f.path === "index.html" ? { ...f, content: f.content.replace('href="./kontakt/"', 'href="./nix/"') } : f)) };
    expect(checkLinks(broken).problems.length).toBeGreaterThan(0);
  });

  it("verwendet nur relative Pfade (kein wurzelrelatives /… und kein <base>)", () => {
    const a = compileSite(elektroModel);
    for (const f of a.files.filter((x) => x.path.endsWith(".html") && x.path !== "404.html")) {
      const html = stripScripts(f.content);
      expect(html, f.path).not.toMatch(/\s(?:href|src)="\/[^"]/);
      expect(html, f.path).not.toContain("<base");
    }
    expect(fileOf(a, "kontakt/index.html")).toContain('href="../assets/site.css"');
    expect(fileOf(a, "index.html")).toContain('href="./assets/site.css"');
  });

  it("404.html ist eigenständig (inline CSS) und noindex", () => {
    const html = fileOf(compileSite(elektroModel), "404.html");
    expect(html).toContain("<style>");
    expect(html).toContain("noindex");
    expect((html.match(/<h1[\s>]/g) ?? []).length).toBe(1);
  });
});

describe("Semantik und Barrierefreiheit", () => {
  const a = compileSite(elektroModel);
  const pages = a.files.filter((f) => f.path.endsWith("index.html"));

  it("genau eine H1 je Seite, Landmarken und Skip-Link", () => {
    expect(pages).toHaveLength(8);
    for (const f of pages) {
      const html = stripScripts(f.content);
      expect((html.match(/<h1[\s>]/g) ?? []).length, f.path).toBe(1);
      expect(html, f.path).toContain("<header");
      expect(html, f.path).toContain("<nav");
      expect(html, f.path).toContain('<main id="inhalt"');
      expect(html, f.path).toContain("<footer");
      expect(html, f.path).toContain('class="skip-link" href="#inhalt"');
      expect(html, f.path).toMatch(/<html lang="de-DE"[ >]/);
    }
  });

  it("jede <section> hat einen zugänglichen Namen (aria-labelledby zeigt auf existierende id)", () => {
    for (const f of pages) {
      for (const m of f.content.matchAll(/<section [^>]*aria-labelledby="([^"]+)"/g)) {
        expect(f.content, `${f.path} ${m[1]}`).toContain(`id="${m[1]}"`);
      }
    }
  });

  it("Menü-Button hat aria-expanded und aria-controls auf existierende Navigation", () => {
    const html = fileOf(a, "index.html");
    expect(html).toMatch(/<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"/);
    expect(html).toContain('id="site-nav"');
  });

  it("Heading-Reihenfolge springt nie um mehr als eine Ebene nach unten", () => {
    for (const f of pages) {
      const levels = Array.from(stripScripts(f.content).matchAll(/<h([1-6])[\s>]/g)).map((m) => Number(m[1]));
      for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], f.path).toBeLessThanOrEqual(1);
    }
  });

  it("FAQ ist natives details/summary, Kontaktformular im Preview deaktiviert", () => {
    expect(fileOf(a, "index.html")).toContain("<details");
    const preview = fileOf(compileSite(elektroModel, { preview: true }), "kontakt/index.html");
    expect(preview).toContain("<fieldset disabled>");
    const live = fileOf(compileSite(elektroModelLive), "kontakt/index.html");
    expect(live).toContain('action="mailto:info@voltwerk-muster.example"');
    expect(live).not.toContain("<fieldset disabled>");
  });

  it("ohne E-Mail und ohne Preview gibt es kein Formular (keine Attrappe)", () => {
    const m = clone();
    m.business.email = null;
    expect(fileOf(compileSite(m), "kontakt/index.html")).not.toContain("<form");
  });
});

describe("Escaping und Injection", () => {
  const evil = `<script>alert(1)</script>"><img src=x onerror=alert(2)>&'`;

  it("Hilfsfunktionen escapen", () => {
    expect(escapeHtml(evil)).not.toMatch(/[<>]/);
    expect(escapeAttr(evil)).not.toMatch(/["'<>]/);
    expect(safeJsonLd({ a: "</script><b>&" })).not.toMatch(/[<>&]/);
    expect(JSON.parse(safeJsonLd({ a: "</script><b>&\u2028" })).a).toBe("</script><b>&\u2028");
  });

  it("Modelltexte aus allen Feldern werden nie als HTML ausgegeben", () => {
    const m = clone();
    m.brand.name = `Firma ${evil}`;
    m.brand.tagline = evil;
    m.business.legalName = evil;
    m.business.street = evil;
    m.business.city = evil;
    m.business.phone = `+49 <b>1</b>`;
    for (const p of m.pages) {
      p.title = `Titel ${evil}`.slice(0, 70);
      p.metaDescription = `Beschreibung ${evil} `.padEnd(60, "x").slice(0, 170);
      p.navLabel = evil.slice(0, 40);
      for (const b of p.blocks) {
        if (b.type === "hero") {
          b.heading = evil;
          b.subheading = evil;
          b.eyebrow = evil;
          b.primaryCta.label = evil;
          if (b.image) b.image.alt = evil;
        }
        if (b.type === "features") b.items.forEach((i) => ((i.title = evil), (i.text = evil), (i.icon = evil.slice(0, 40))));
        if (b.type === "textMedia") b.paragraphs = [evil];
        if (b.type === "faq") b.items.forEach((i) => ((i.question = evil), (i.answer = evil)));
        if (b.type === "stats") b.items.forEach((i) => ((i.value = evil.slice(0, 20)), (i.label = evil)));
        if (b.type === "testimonials") b.items.forEach((i) => ((i.quote = evil), (i.author = evil)));
        if (b.type === "scrollStory") b.scenes.forEach((s) => ((s.title = evil), (s.text = evil)));
        if (b.type === "steps") b.items.forEach((i) => ((i.title = evil), (i.text = evil)));
        if (b.type === "cta") (b.heading = evil), (b.text = evil), (b.cta.label = evil);
        if (b.type === "contact") (b.heading = evil), (b.text = evil);
      }
    }
    const a = compileSite(m);
    for (const f of a.files.filter((x) => x.path.endsWith(".html"))) {
      expect(f.content, f.path).not.toContain("<script>alert");
      expect(f.content, f.path).not.toContain("<img src=x");
      // Wort-für-Wort-Markup der Hero-Überschrift (hero.ts splitWords) für die Nachbarschaftsprüfung entfernen
      const flat = f.content.replace(/<\/span><\/span> <span class="w"><span class="w__i" style="--w:\d+">/g, " ");
      for (const m of flat.matchAll(/onerror=/g)) expect(flat.slice(Math.max(0, m.index! - 30), m.index), f.path).toMatch(/&lt;img|u003cimg/);
      // genau: Inline-js-Klasse, site.js und JSON-LD (404.html hat gar keine Skripte)
      const scripts = (f.content.match(/<script[\s>]/g) ?? []).length;
      expect(scripts, f.path).toBe(f.path === "404.html" ? 0 : 3);
      // JSON-LD bleibt parsebar und enthält den Rohtext nur als \u-escaped Daten
      for (const block of ldBlocks(f.content)) expect(block).toBeTruthy();
    }
    expect(fileOf(a, "index.html")).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});

describe("SEO und GEO", () => {
  const live = compileSite(elektroModelLive);

  it("Live: title, description, canonical, OG, Twitter, robots index", () => {
    const html = fileOf(live, "wallbox-ladestation/index.html");
    expect(html).toContain("<title>Wallbox installieren lassen – Anmeldung und Montage</title>");
    expect(html).toContain('<meta name="description"');
    expect(html).toContain('<link rel="canonical" href="https://www.voltwerk-muster.example/wallbox-ladestation/">');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:url" content="https://www.voltwerk-muster.example/wallbox-ladestation/"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('<meta name="robots" content="index,follow">');
    expect(fileOf(live, "index.html")).toContain('<link rel="canonical" href="https://www.voltwerk-muster.example/">');
  });

  it("ohne siteUrl: kein canonical, keine og:url, keine Sitemap", () => {
    const a = compileSite(elektroModel);
    expect(fileOf(a, "index.html")).not.toContain('rel="canonical"');
    expect(fileOf(a, "index.html")).not.toContain("og:url");
    expect(a.files.some((f) => f.path === "sitemap.xml")).toBe(false);
    expect(fileOf(a, "robots.txt")).not.toContain("Sitemap:");
  });

  it("Preview: noindex,nofollow, kein canonical, robots Disallow für alle, keine Sitemap", () => {
    const a = compileSite(elektroModelLive, { preview: true });
    for (const f of a.files.filter((x) => x.path.endsWith(".html"))) {
      expect(f.content, f.path).toContain('<meta name="robots" content="noindex,nofollow">');
      expect(f.content, f.path).not.toContain('rel="canonical"');
    }
    expect(fileOf(a, "robots.txt")).toMatch(/User-agent: \*\nDisallow: \/\n/);
    expect(fileOf(a, "robots.txt")).not.toMatch(/Allow: \//);
    expect(a.files.some((f) => f.path === "sitemap.xml")).toBe(false);
  });

  it("JSON-LD ist parsebar; WebSite + Organisation überall; Breadcrumb nur auf Unterseiten mit siteUrl", () => {
    for (const p of elektroModelLive.pages) {
      const html = fileOf(live, pagePath(p.slug));
      const blocks = ldBlocks(html) as Array<{ "@graph": Array<Record<string, unknown>> }>;
      expect(blocks).toHaveLength(1);
      const types = blocks[0]["@graph"].map((n) => n["@type"]);
      expect(types).toContain("WebSite");
      expect(types).toContain("LocalBusiness");
      expect(types.includes("BreadcrumbList"), p.slug).toBe(p.slug !== "");
    }
    const noUrl = ldBlocks(fileOf(compileSite(elektroModel), "kontakt/index.html")) as Array<{ "@graph": Array<Record<string, unknown>> }>;
    expect(noUrl[0]["@graph"].map((n) => n["@type"])).not.toContain("BreadcrumbList");
  });

  it("Organisation enthält nur gesetzte Felder; sameAs nur aus dem Modell", () => {
    const org = (ldBlocks(fileOf(live, "index.html")) as Array<{ "@graph": Array<Record<string, any>> }>)[0]["@graph"].find((n) => n["@type"] === "LocalBusiness")!;
    expect(org.telephone).toBe("+49 123 4567890");
    expect(org.address.postalCode).toBe("12345");
    expect(org.sameAs).toBeUndefined();
    const m = clone();
    m.business = { ...m.business, phone: null, email: null, street: null, sameAs: ["https://www.linkedin.com/company/voltwerk-muster"] };
    const org2 = (ldBlocks(fileOf(compileSite({ ...m, siteUrl: "https://x.example" }), "index.html")) as Array<{ "@graph": Array<Record<string, any>> }>)[0]["@graph"].find((n) => n["@type"] === "LocalBusiness")!;
    expect(org2.telephone).toBeUndefined();
    expect(org2.email).toBeUndefined();
    expect(org2.sameAs).toEqual(["https://www.linkedin.com/company/voltwerk-muster"]);
  });

  it("FAQPage nur bei sichtbarem FAQ-Block, Text identisch zum sichtbaren Text", () => {
    for (const p of elektroModelLive.pages) {
      const html = fileOf(live, pagePath(p.slug));
      const graph = (ldBlocks(html) as Array<{ "@graph": Array<Record<string, any>> }>)[0]["@graph"];
      const faq = graph.find((n) => n["@type"] === "FAQPage");
      const visible = (html.match(/class="faq__item"/g) ?? []).length;
      expect(Boolean(faq), p.slug).toBe(visible > 0);
      if (faq) {
        expect(faq.mainEntity).toHaveLength(visible);
        const body = stripScripts(html);
        for (const q of faq.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>) {
          expect(body).toContain(escapeHtml(q.name));
          expect(body).toContain(escapeHtml(q.acceptedAnswer.text));
        }
      }
    }
  });

  it("Service-Schema nur für kind=service", () => {
    for (const p of elektroModelLive.pages) {
      const graph = (ldBlocks(fileOf(live, pagePath(p.slug))) as Array<{ "@graph": Array<Record<string, unknown>> }>)[0]["@graph"];
      expect(graph.some((n) => n["@type"] === "Service"), p.slug).toBe(p.kind === "service");
    }
  });

  it("sitemap.xml: absolute URLs aller Seiten", () => {
    const xml = fileOf(live, "sitemap.xml");
    expect(xml).toContain("<loc>https://www.voltwerk-muster.example/</loc>");
    expect(xml).toContain("<loc>https://www.voltwerk-muster.example/kontakt/</loc>");
    expect((xml.match(/<loc>/g) ?? []).length).toBe(8);
    expect(xml).not.toMatch(/lastmod/);
  });

  it("robots.txt: Such-/Retrieval-Bots einzeln erlaubt, Sitemap-Verweis, Training-Bots konfigurierbar", () => {
    const robots = fileOf(live, "robots.txt");
    for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"]) {
      expect(robots).toContain(`User-agent: ${bot}\nAllow: /`);
    }
    expect(robots).toContain("Sitemap: https://www.voltwerk-muster.example/sitemap.xml");
    expect(robots).not.toMatch(/Disallow: \/\n/);
    const blocked = fileOf(compileSite(elektroModelLive, { allowTrainingBots: false }), "robots.txt");
    for (const bot of ["GPTBot", "Google-Extended", "ClaudeBot", "CCBot"]) expect(blocked).toContain(`User-agent: ${bot}\nDisallow: /`);
  });

  it("llms.txt: Markdown, als experimentell gekennzeichnet, ohne Rankingversprechen", () => {
    const txt = fileOf(live, "llms.txt");
    expect(txt.startsWith("# Voltwerk Muster")).toBe(true);
    expect(txt).toContain("## Seiten");
    expect(txt).toContain("(https://www.voltwerk-muster.example/kontakt/)");
    expect(txt).toMatch(/optionales, experimentelles Format/);
    expect(txt).toMatch(/kein Einfluss auf Rankings/);
    expect(fileOf(compileSite(elektroModel), "llms.txt")).toContain("(./kontakt/)");
  });
});

describe("Animation und Assets", () => {
  const a = compileSite(elektroModel);
  const css = fileOf(a, "assets/site.css");

  it("site.js: unter 12 KB, ohne CDN, ohne Storage/Cookies, ohne wurzelrelative Pfade", () => {
    const js = fileOf(a, "assets/site.js");
    expect(Buffer.byteLength(js, "utf8")).toBeLessThan(12 * 1024);
    expect(js).toBe(SITE_JS);
    expect(js).not.toMatch(/https?:\/\//);
    expect(js).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB/);
    expect(js).not.toMatch(/["'`]\/[a-z]/i);
    expect(js).toContain("IntersectionObserver");
    expect(js).toContain("requestAnimationFrame");
    expect(js).toContain("aria-expanded");
    expect(js).toContain("prefers-reduced-motion");
  });

  it("site.js ist syntaktisch gültiges JavaScript", () => {
    expect(() => new Function(SITE_JS)).not.toThrow();
  });

  it("Reveal-Startzustand nur mit html.js und nur bei erlaubter Bewegung; Story statisch ohne JS/Reduced-Motion", () => {
    const hidden = css.match(/[^{}]*\.reveal\{opacity:0[^}]*\}/g) ?? [];
    expect(hidden.length).toBeGreaterThan(0);
    for (const rule of hidden) expect(rule).toContain("html.js");
    expect(css).toMatch(/@media \(prefers-reduced-motion:no-preference\)\{\s*html\.js \.reveal\{/);
    // Pinnen nur mit story--live innerhalb no-preference
    const pinIdx = css.indexOf(".story--live .story__sticky{position:sticky");
    expect(pinIdx).toBeGreaterThan(-1);
    const mediaIdx = css.lastIndexOf("@media (prefers-reduced-motion:no-preference)", pinIdx);
    expect(mediaIdx).toBeGreaterThan(-1);
    expect(css.slice(mediaIdx, pinIdx)).toContain(".story--live");
    expect(css).not.toMatch(/overflow-x:\s*hidden/); // würde position:sticky brechen
  });

  it("scrollStory-HTML enthält alle Szenen als Text (Inhalte nie nur in der Animation)", () => {
    const html = fileOf(a, "index.html");
    for (const t of ["Beratung vor Ort", "Festpreisangebot", "Installation", "Abnahme und Dokumentation"]) {
      expect(html).toContain(`<h3 class="story__title">${t}</h3>`);
    }
    expect(html).toContain("data-story");
  });

  it("Farben aus dem Modell stehen als Custom-Properties im CSS, Accent wurde für Text abgedunkelt", () => {
    expect(css).toContain("--primary:#0b57d0");
    expect(css).toContain("--accent:#f59e0b");
    expect(css).not.toContain("--accent-ink:#f59e0b");
    expect(compileSiteWithReport(elektroModel).themeAdjustments.join()).toContain("accent");
  });

  it("keine externen Ressourcen (Fonts/CDN/Tracker) in HTML und CSS", () => {
    for (const f of a.files.filter((x) => /\.(html|css)$/.test(x.path))) {
      const withoutLd = f.content.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
      expect(withoutLd, f.path).not.toMatch(/googleapis|gstatic|cdn\.|unpkg|jsdelivr/);
    }
  });
});
