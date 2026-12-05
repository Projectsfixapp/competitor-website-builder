// Unabhängiger Prüfer (QUALITAETSSTANDARD.md Q8.2). Nicht vom Bauer geschrieben, nicht von ihm änderbar
// (liegt read-only im Image). Aufruf: node pruefer.mjs <dist> <ausgabeordner> [markenfarbe #rrggbb]
// Ergebnis: <ausgabeordner>/pruefer.json + Screenshots für den Art Director.
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";

const require = createRequire("/home/node/.claude/skills/website-meisterwerk/vorlage/tools/");
const { chromium } = require("playwright-core");

const [distArg, aus, markeArg] = process.argv.slice(2);
const dist = distArg ? path.resolve(distArg) : distArg;
if (!dist || !aus) {
  console.error("Aufruf: node pruefer.mjs <dist> <ausgabe> [#markenfarbe]");
  process.exit(2);
}
fs.mkdirSync(path.join(aus, "ad"), { recursive: true });
// Jeder Absturz = durchgefallen (nie eine alte Ergebnisdatei stehen lassen).
fs.rmSync(path.join(aus, "pruefer.json"), { force: true });
const abbruch = (err) => {
  try {
    fs.writeFileSync(path.join(aus, "pruefer.json"), JSON.stringify({ bestanden: false, punkte: [{ id: "pruefer_absturz", bestanden: false, beleg: String(err?.stack ?? err).slice(0, 1500) }] }));
  } catch {}
  console.error("Prüfer abgestürzt:", err);
  process.exit(3);
};
process.on("uncaughtException", abbruch);
process.on("unhandledRejection", abbruch);
const punkte = [];
const p = (id, bestanden, beleg) => punkte.push({ id, bestanden: Boolean(bestanden), beleg: String(beleg).slice(0, 1500) });

// ── Dateien ──────────────────────────────────────────────────────────────────
const alle = [];
(function lauf(rel) {
  for (const e of fs.readdirSync(path.join(dist, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) lauf(r);
    else if (e.isFile()) alle.push(r);
  }
})("");
const html = alle.filter((f) => f.endsWith(".html"));
const seiten = html.filter((f) => f === "index.html" || f.endsWith("/index.html")).map((f) => "/" + f.replace(/index\.html$/, ""));
const lies = (f) => fs.readFileSync(path.join(dist, f), "utf8");
const textVon = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
const woerter = (h) => {
  const m = h.match(/<main[\s\S]*?<\/main>/i);
  return textVon(m ? m[0] : h).split(/\s+/).filter((w) => /[A-Za-zÄÖÜäöüß]{2,}/.test(w)).length;
};

for (const f of ["robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt", "ki/wissen.json", "ki/chat.json"]) {
  p(`datei:${f}`, alle.includes(f), alle.includes(f) ? "vorhanden" : "fehlt");
}
const blogBasis = ["ratgeber", "blog", "magazin", "wissen"].find((b) => alle.includes(`${b}/index.html`));
const artikel = blogBasis ? html.filter((f) => f.startsWith(`${blogBasis}/`) && f !== `${blogBasis}/index.html` && f.endsWith("/index.html")) : [];
const artikelWoerter = artikel.map((f) => [f, woerter(lies(f))]);
const guteArtikel = artikelWoerter.filter(([, n]) => n >= 1000);
p("blog_unterseite", blogBasis && guteArtikel.length >= 3, `Basis /${blogBasis ?? "–"}/, Artikel ≥1000 Wörter: ${guteArtikel.length} (${artikelWoerter.map(([f, n]) => `${f}:${n}`).join(", ")})`);
const kontakt = html.find((f) => /^(kontakt|contact)\/index\.html$/.test(f));
const kontaktHtml = kontakt ? lies(kontakt) : "";
p("kontaktformular", /<form[\s\S]*type=["']email["'][\s\S]*type=["']checkbox["'][\s\S]*<\/form>/i.test(kontaktHtml), kontakt ? `${kontakt}` : "keine Kontaktseite");
let chatFragen = 0;
try {
  const c = JSON.parse(lies("ki/chat.json"));
  chatFragen = JSON.stringify(c).match(/"(frage|q|question)"\s*:/gi)?.length ?? 0;
} catch {}
p("chat_wissen", chatFragen >= 20, `${chatFragen} Fragen in ki/chat.json`);

// Interne Links
const kaputt = new Set();
for (const f of html) {
  for (const m of lies(f).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1].replace(/^\//, "");
    const ok = path.basename(u).includes(".") ? alle.includes(u) : alle.includes(path.posix.join(u, "index.html")) || u === "";
    if (!ok && !f.startsWith("404")) kaputt.add(`${m[1]} (in ${f})`);
  }
}
p("interne_links", kaputt.size === 0, kaputt.size ? [...kaputt].slice(0, 15).join("; ") : `0 kaputt über ${html.length} Seiten`);

// SEO je Seite
const seoFehler = [];
const typen = new Set();
const titel = new Set();
for (const f of html.filter((x) => !x.startsWith("404"))) {
  const h = lies(f);
  const t = (h.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "").trim();
  const dTag = h.match(/<meta[^>]*name=["']description["'][^>]*>/i)?.[0] ?? "";
  const d = (dTag.match(/content=["']([^"']*)/i)?.[1] ?? "").trim();
  if (!t || t.length > 60) seoFehler.push(`${f}: title ${t.length}`);
  if (titel.has(t)) seoFehler.push(`${f}: title doppelt`);
  titel.add(t);
  if (d.length < 120 || d.length > 165) seoFehler.push(`${f}: description ${d.length}`);
  if (!/rel=["']canonical["']/i.test(h)) seoFehler.push(`${f}: canonical fehlt`);
  if (!/property=["']og:image["']/i.test(h)) seoFehler.push(`${f}: og:image fehlt`);
  for (const m of h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      JSON.stringify(JSON.parse(m[1])).replace(/"@type":"([^"]+)"/g, (_, x) => (typen.add(x), ""));
    } catch {
      seoFehler.push(`${f}: JSON-LD ungültig`);
    }
  }
}
p("seo_meta", seoFehler.length === 0, seoFehler.length ? seoFehler.slice(0, 20).join("; ") : `${html.length} Seiten ok`);
const lokal = [...typen].some((t) => /LocalBusiness|RoofingContractor|HomeAndConstructionBusiness|Electrician|Plumber|GeneralContractor|ProfessionalService|Store|Restaurant/.test(t));
p("schema", lokal && typen.has("FAQPage") && (typen.has("Article") || typen.has("BlogPosting")) && typen.has("BreadcrumbList"), [...typen].join(", "));

// JS-Budget
const jsGzip = alle.filter((f) => f.endsWith(".js")).reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(path.join(dist, f))).length, 0);
p("js_budget", jsGzip <= 250 * 1024, `${Math.round(jsGzip / 1024)} KB gzip`);

// ── Browser ──────────────────────────────────────────────────────────────────
const TYPEN = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm", ".txt": "text/plain", ".xml": "application/xml", ".md": "text/markdown" };
const server = http.createServer((req, res) => {
  let u;
  try {
    u = decodeURIComponent(req.url.split("?")[0]);
  } catch {
    res.writeHead(400);
    return res.end();
  }
  if (u.endsWith("/")) u += "index.html";
  const f = path.join(dist, path.normalize(u).replace(/^(\.\.[/\\])+/, ""));
  const st = f === dist || f.startsWith(dist + path.sep) ? fs.lstatSync(f, { throwIfNoEntry: false }) : undefined;
  if (!st || st.isSymbolicLink() || !st.isFile()) {
    if (fs.existsSync(path.join(f, "index.html"))) {
      res.writeHead(302, { Location: u + "/" });
      return res.end();
    }
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": TYPEN[path.extname(f).toLowerCase()] ?? "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const basis = `http://127.0.0.1:${server.address().port}`;
// Seite darf nur den lokalen Prüfserver erreichen (kein Proxy, keine fremden Hosts).
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"],
});

const leistungsSeite = seiten.find((s) => /^\/(leistungen|leistung)\/[^/]+\/$/.test(s)) ?? seiten.find((s) => s.split("/").length === 3 && !s.startsWith(`/${blogBasis}/`) && s !== "/kontakt/");
const ortsSeite = seiten.find((s) => /^\/(orte|einsatzgebiet|region)\/[^/]+\/$/.test(s));
const prueflinge = ["/", leistungsSeite, artikel[0] ? "/" + artikel[0].replace(/index\.html$/, "") : null, ortsSeite, kontakt ? "/" + kontakt.replace(/index\.html$/, "") : null].filter(Boolean);

async function seite(breite, hoehe, dpr, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: dpr, reducedMotion: opts.reduced ? "reduce" : "no-preference", isMobile: breite < 800, hasTouch: breite < 800 });
  const pg = await ctx.newPage();
  const fehler = [];
  pg.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
  pg.on("pageerror", (e) => fehler.push(String(e)));
  pg.on("requestfailed", (r) => !/ERR_ABORTED/.test(r.failure()?.errorText ?? "") && fehler.push(`Laden fehlgeschlagen: ${r.url()}`));
  return { ctx, pg, fehler };
}

async function durchscrollen(pg, dauerMs) {
  return pg.evaluate(async (dauer) => {
    const h = document.documentElement.scrollHeight - innerHeight;
    const frames = [];
    let last = performance.now();
    const t0 = last;
    await new Promise((fertig) => {
      function tick(now) {
        frames.push(now - last);
        last = now;
        const anteil = (now - t0) / dauer;
        window.scrollTo(0, Math.min(1, anteil) * h);
        if (anteil < 1) requestAnimationFrame(tick);
        else fertig();
      }
      requestAnimationFrame(tick);
    });
    const ms = performance.now() - t0;
    return { fps: (frames.length / ms) * 1000, lange: frames.filter((f) => f > 50).length, hoehe: h };
  }, dauerMs);
}

const bildBefund = async (pg, dpr) =>
  pg.evaluate(async (dpr) => {
    const out = [];
    const groesse = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([0, 0]); i.src = src; });
    for (const img of document.querySelectorAll("img")) {
      const r = img.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight) continue;
      if (r.width < 48 || getComputedStyle(img).visibility === "hidden" || img.closest("[aria-hidden=true]") && r.width < 120) continue;
      if (/\.svg(\?|$)/i.test(img.currentSrc || img.src)) continue;
      if (!img.complete) await new Promise((ok) => { img.onload = img.onerror = ok; setTimeout(ok, 4000); });
      const fit = getComputedStyle(img).objectFit;
      const noetig = fit === "cover" ? Math.max(r.width, (r.height * img.naturalWidth) / Math.max(1, img.naturalHeight)) * dpr : r.width * dpr;
      const kandidaten = [img, ...(img.parentElement?.tagName === "PICTURE" ? img.parentElement.querySelectorAll("source") : [])].map((e) => e.getAttribute("srcset") || "").join(",");
      const maxW = Math.max(img.naturalWidth, ...[...kandidaten.matchAll(/(\d+)w/g)].map((m) => +m[1]));
      out.push({ src: (img.currentSrc || img.src).split("/").pop(), nat: img.naturalWidth, maxW, breite: Math.round(r.width), noetig: Math.round(noetig), ok: img.naturalWidth >= noetig * 0.95 });
    }
    for (const el of document.querySelectorAll("body *")) {
      const bg = getComputedStyle(el).backgroundImage;
      const m = bg && bg.match(/url\("?([^")]+\.(?:jpe?g|png|webp|avif))"?\)/i);
      if (!m) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight) continue;
      if (r.width * r.height < innerWidth * innerHeight * 0.15) continue;
      const [w, h] = await groesse(m[1]);
      const noetig = Math.max(r.width, (Math.min(r.height, innerHeight) * w) / Math.max(1, h)) * dpr;
      out.push({ src: m[1].split("/").pop() + " (Hintergrund)", nat: w, noetig: Math.round(noetig), ok: w >= noetig * 0.95 });
    }
    return out;
  }, dpr);

const konsolenFehler = [];
const bildProbleme = [];
let heroOk = false;
let heroBeleg = "";
const ueberbreit = [];

// Desktop 1440 DPR 2 und Mobil 390 DPR 3: Bilder an mehreren Scrollhalten, Screenshots für den Art Director
for (const [name, w, h, dpr] of [["desktop", 1440, 900, 2], ["mobil", 390, 844, 3]]) {
  for (const url of prueflinge) {
    const { ctx, pg, fehler } = await seite(w, h, dpr);
    await pg.goto(basis + url, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => fehler.push(String(e)));
    await pg.waitForTimeout(1500);
    const kurz = url === "/" ? "start" : url.replace(/\//g, "_").replace(/^_|_$/g, "");
    const hoehe = await pg.evaluate(() => document.documentElement.scrollHeight);
    const schritte = Math.min(40, Math.max(1, Math.ceil((hoehe - h) / (h * 0.9)) + 1));
    const shotAn = new Set(Array.from({ length: url === "/" ? 6 : 3 }, (_, i) => Math.round((i * (schritte - 1)) / Math.max(1, (url === "/" ? 6 : 3) - 1))));
    let nr = 0;
    for (let i = 0; i < schritte; i++) {
      const y = Math.min(hoehe - h, Math.round(i * h * 0.9));
      await pg.evaluate((y) => window.scrollTo(0, y), y);
      await pg.waitForTimeout(shotAn.has(i) ? 900 : 350);
      const befund = await bildBefund(pg, dpr);
      for (const b of befund) if (!b.ok) bildProbleme.push(`${name} ${url} @${y}px: ${b.src} ${b.nat}px < nötig ${b.noetig}px`);
      if (i === 0 && url === "/" && name === "desktop") {
        const gross = befund.filter((b) => b.breite >= w * 0.6);
        heroBeleg = gross.length ? gross.map((b) => `${b.src} max ${b.maxW}px`).join(", ") : "kein großes Rasterbild im ersten Bildschirm (Vektor-Hero)";
        heroOk = gross.every((b) => b.maxW >= 3840);
      }
      if (shotAn.has(i)) await pg.screenshot({ path: path.join(aus, "ad", `${name}-${kurz}-${nr++}.jpg`), type: "jpeg", quality: 82 });
    }
    konsolenFehler.push(...fehler.map((f) => `${name} ${url}: ${f}`));
    await ctx.close();
  }
}
p("bilder_scharf", bildProbleme.length === 0, bildProbleme.length ? [...new Set(bildProbleme)].slice(0, 25).join("; ") : "alle sichtbaren Bilder ≥ Anzeigegröße × Gerätepixel");
p("hero_4k", heroOk, `${heroBeleg} (gefordert: großflächige Rasterbilder mit 4K-Master ≥ 3840 px im srcset)`);
p("konsolenfehler", konsolenFehler.length === 0, konsolenFehler.length ? [...new Set(konsolenFehler)].slice(0, 15).join("; ") : "0");

// Breiten, Überlauf
for (const w of [360, 390, 768, 1024, 1440]) {
  const { ctx, pg } = await seite(w, 860, 1);
  for (const url of prueflinge.slice(0, 3)) {
    await pg.goto(basis + url, { waitUntil: "networkidle" }).catch(() => {});
    await pg.waitForTimeout(600);
    const sw = await pg.evaluate(async () => {
      let max = 0;
      const h = document.documentElement.scrollHeight;
      for (let y = 0; y < h; y += innerHeight * 0.8) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
        max = Math.max(max, document.documentElement.scrollWidth);
      }
      return max;
    });
    if (sw > w + 1) ueberbreit.push(`${w}px ${url}: Seite ${sw}px breit`);
  }
  await ctx.close();
}
p("layout_breiten", ueberbreit.length === 0, ueberbreit.length ? ueberbreit.join("; ") : "360/390/768/1024/1440 ohne Überlauf");

// fps mobil (Startseite, 2 Durchläufe, bester zählt – Messumgebung schwankt)
{
  const { ctx, pg } = await seite(390, 844, 3);
  await pg.goto(basis + "/", { waitUntil: "networkidle", timeout: 60000 }).catch((e) => console.error("goto", e.message));
  await pg.waitForTimeout(1500);
  const a = await durchscrollen(pg, 9000);
  await pg.evaluate(() => window.scrollTo(0, 0));
  await pg.waitForTimeout(800);
  const b = await durchscrollen(pg, 9000);
  const best = a.fps >= b.fps ? a : b;
  p("fps_mobil", best.fps >= 58 && best.lange <= 2, `${best.fps.toFixed(1)} fps, ${best.lange} lange Bilder (Läufe ${a.fps.toFixed(1)}/${b.fps.toFixed(1)})`);
  await ctx.close();
}

// Reduced Motion: kein Text bleibt unsichtbar
{
  const { ctx, pg, fehler } = await seite(1440, 900, 1, { reduced: true });
  await pg.goto(basis + "/", { waitUntil: "networkidle", timeout: 60000 }).catch((e) => console.error("goto", e.message));
  const unsichtbar = await pg.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y < h; y += innerHeight * 0.7) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    let n = 0;
    for (const el of document.querySelectorAll("main h1, main h2, main h3, main p")) {
      let o = 1;
      for (let e = el; e && e !== document.body; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
      if (o < 0.1 && el.textContent.trim().length > 20 && !el.closest(".sr-only,.visually-hidden,[hidden]")) n++;
    }
    return n;
  });
  p("reduced_motion", unsichtbar === 0 && fehler.length === 0, `${unsichtbar} Textblöcke unsichtbar, ${fehler.length} Fehler`);
  await ctx.close();
}

// Markenfarbe: gerendert vorhanden, nicht verblasst
if (markeArg && /^#[0-9a-f]{6}$/i.test(markeArg)) {
  const { ctx, pg } = await seite(1440, 900, 1);
  await pg.goto(basis + "/", { waitUntil: "networkidle", timeout: 60000 }).catch((e) => console.error("goto", e.message));
  const farben = await pg.evaluate(() => {
    const z = {};
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      for (const k of ["color", "backgroundColor", "borderTopColor", "fill"]) {
        const v = s[k];
        if (v && v.startsWith("rgb") && !/, 0\)$/.test(v)) z[v] = (z[v] ?? 0) + 1;
      }
    }
    return z;
  });
  const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lab = ([r, g, b]) => {
    const f = (c) => ((c /= 255) > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
    const [R, G, B] = [f(r), f(g), f(b)];
    const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
  };
  const ziel = lab(hex2rgb(markeArg));
  const chroma = (l) => Math.hypot(l[1], l[2]);
  let best = { de: 999, n: 0, v: "" };
  let treffer = 0;
  for (const [v, n] of Object.entries(farben)) {
    const rgb = v.match(/\d+/g).slice(0, 3).map(Number);
    const l = lab(rgb);
    const de = Math.hypot(l[0] - ziel[0], l[1] - ziel[1], l[2] - ziel[2]);
    if (de <= 6) treffer += n;
    if (de < best.de) best = { de, n, v, c: chroma(l) };
  }
  const satOk = best.c >= chroma(ziel) * 0.85;
  p("markenfarbe", best.de <= 6 && treffer >= 8 && satOk, `Ziel ${markeArg}: nächste gerenderte Farbe ${best.v} ΔE ${best.de.toFixed(1)}, ${treffer} Verwendungen, Sättigung ${Math.round((best.c / chroma(ziel)) * 100)} %`);
  await ctx.close();
} else {
  p("markenfarbe", false, "keine Markenfarbe übergeben – Bauer muss sie in bericht.json (markenfarbe) angeben");
}

await browser.close();
server.close();
const bestanden = punkte.every((x) => x.bestanden);
fs.writeFileSync(path.join(aus, "pruefer.json"), JSON.stringify({ bestanden, punkte, seiten, prueflinge }, null, 1));
console.log(`Prüfer: ${bestanden ? "BESTANDEN" : "DURCHGEFALLEN"} – ${punkte.filter((x) => !x.bestanden).map((x) => x.id).join(", ") || "alles grün"}`);
process.exit(0);
