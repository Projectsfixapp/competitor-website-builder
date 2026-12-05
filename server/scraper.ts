/**
 * Scraping Engine
 * Fetches competitor URLs server-side and extracts structured content:
 * text/headings/CTAs/nav (as before), plus images, SEO meta/JSON-LD, and
 * sitemap URLs. No headless browser (Playwright) — kept deliberately on
 * fetch()+cheerio because the app runs on Render's free tier, where a
 * headless Chromium process is a real OOM risk; the data this phase adds
 * (images, meta tags, JSON-LD, sitemap) lives in the raw HTML for the large
 * majority of SMB/competitor sites without needing JS rendering at all.
 */

import * as cheerio from "cheerio";
import { MAX_RESPONSE_BYTES, safeFetch, safeFetchText, SsrfBlockedError } from "./_core/ssrf";

export interface ScrapedImage {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface ScrapedHeading {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface ScrapedSeoMeta {
  canonical: string | null;
  robots: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterCard: string | null;
  viewport: string | null;
  lang: string | null;
  jsonLd: unknown[];
}

export interface ScrapedLink {
  text: string;
  href: string;
}

export interface ScrapedPage {
  url: string;
  title: string;
  metaDescription: string;
  headlines: string[];
  headings: ScrapedHeading[];
  paragraphs: string[];
  ctaTexts: string[];
  navItems: string[];
  images: ScrapedImage[];
  seo: ScrapedSeoMeta;
  sitemapUrls: string[];
  /** All same-origin links on the page (text + absolute href), used to locate About/Services/Impressum subpages. */
  links: ScrapedLink[];
  fullText: string;
  /** Up to 3 brand accent colors (hex), best-effort from theme-color meta + inline/`<style>` CSS. */
  brandColors: string[];
  /** Best-guess logo image URL (header/nav image, or alt text containing "logo"), or null if none found. */
  logoUrl: string | null;
}

const SITEMAP_TIMEOUT_MS = 8000;

function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function parseDimension(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function resolveBaseUrl(pageUrl: string, $: cheerio.CheerioAPI): string {
  const baseHref = $("base").first().attr("href");
  if (!baseHref) return pageUrl;
  try {
    return new URL(baseHref, pageUrl).toString();
  } catch {
    return pageUrl;
  }
}

const HEX_COLOR_RE = /#([0-9a-f]{3}|[0-9a-f]{6})\b/gi;
const RGB_COLOR_RE = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)/gi;

function normalizeHex(hex: string): string | null {
  let h = hex.replace("#", "").toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6 || !/^[0-9a-f]{6}$/.test(h)) return null;
  return `#${h}`;
}

function rgbToHex(r: number, g: number, b: number): string | null {
  if ([r, g, b].some((c) => !Number.isFinite(c) || c < 0 || c > 255)) return null;
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Excludes near-white, near-black, and low-saturation greys — those are layout colors, not brand accents. */
function isVividColor(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lightness = (max + min) / 2;
  const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1));
  return lightness > 0.08 && lightness < 0.92 && saturation > 0.18;
}

function cssColorToHex(value: string): string | null {
  const trimmed = value.trim();
  const direct = normalizeHex(trimmed);
  if (direct) return direct;
  const rgbMatch = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(trimmed);
  if (rgbMatch) return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  return null;
}

/** Concatenates inline `style="..."` attributes and `<style>` block text — narrower and far less noisy than scanning raw HTML/JS for hex-like substrings. */
function collectStyleText($: cheerio.CheerioAPI): string {
  const parts: string[] = [];
  $("[style]").each((_, el) => {
    const style = $(el).attr("style");
    if (style) parts.push(style);
  });
  $("style").each((_, el) => {
    parts.push($(el).contents().text());
  });
  return parts.join(" ");
}

/**
 * Best-effort brand accent color detection: theme-color meta tag first (an
 * explicit, deliberate brand-color declaration when present), then the most
 * frequent vivid colors found in inline styles / <style> blocks. Cannot see
 * colors defined only in external stylesheets — that needs fetching and
 * parsing linked CSS files, deferred for now.
 */
function extractBrandColors($: cheerio.CheerioAPI): string[] {
  const ordered: string[] = [];
  const themeColor = $('meta[name="theme-color"]').attr("content");
  if (themeColor) {
    const hex = cssColorToHex(themeColor);
    if (hex) ordered.push(hex);
  }

  const styleText = collectStyleText($);
  const counts = new Map<string, number>();
  const record = (hex: string | null) => {
    if (!hex || !isVividColor(hex) || ordered.includes(hex)) return;
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  };
  for (const m of Array.from(styleText.matchAll(HEX_COLOR_RE))) {
    record(normalizeHex(m[0]));
  }
  for (const m of Array.from(styleText.matchAll(RGB_COLOR_RE))) {
    record(rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])));
  }
  const byFrequency = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);

  return [...ordered, ...byFrequency].slice(0, 3);
}

/** Best-guess logo: an image inside header/nav/home-link, falling back to alt text containing "logo". */
/** Symbole, Social-/Zahlungs-Icons, Badges, Platzhalter: nie Logo, nie Inhaltsbild. */
const ICON_LIKE = /(^|[\/_.-])(icons?|ic|social|facebook|fb|instagram|insta|twitter|x-logo|linkedin|pinterest|youtube|tiktok|whatsapp|telegram|xing|payment|paypal|visa|mastercard|amex|klarna|sofort|giropay|apple-?pay|google-?pay|trustpilot|trusted-?shops|badge|sprite|placeholder|loader|spinner|flag|arrow|chevron|close|cart|search|menu)([\/_.-]|$)/i;

export function isIconLike(url: string, alt = ""): boolean {
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {
    // relative/ungültig: ganzen String prüfen
  }
  return ICON_LIKE.test(path) || /\.svg($|\?)/i.test(path) || /^(icon|symbol)\b/i.test(alt.trim());
}

function absolutize(src: string | undefined, baseUrl: string): string | null {
  if (!src) return null;
  try {
    const u = new URL(src, baseUrl).toString();
    return u.startsWith("http") ? u : null;
  } catch {
    return null;
  }
}

function detectLogoUrl($: cheerio.CheerioAPI, baseUrl: string, images: ScrapedImage[]): string | null {
  // 1) explizit als Logo markiert (src, alt, class, Elternlink zur Startseite)
  let candidate: string | null = null;
  $("img").each((_, el) => {
    if (candidate) return;
    const $el = $(el);
    const src = $el.attr("src") ?? $el.attr("data-src");
    const hint = `${src ?? ""} ${$el.attr("alt") ?? ""} ${$el.attr("class") ?? ""} ${$el.parent().attr("class") ?? ""}`;
    if (!/logo/i.test(hint)) return;
    const abs = absolutize(src, baseUrl);
    if (abs && !/(facebook|instagram|twitter|linkedin|pinterest|youtube|tiktok|whatsapp|payment|paypal|trustpilot)/i.test(abs)) {
      candidate = abs;
    }
  });
  if (candidate) return candidate;
  // 2) Organization-Logo aus JSON-LD
  $('script[type="application/ld+json"]').each((_, el) => {
    if (candidate) return;
    const text = $(el).contents().text();
    const m = text.match(/"logo"\s*:\s*(?:\{[^}]*"url"\s*:\s*)?"([^"]+)"/);
    if (m) candidate = absolutize(m[1], baseUrl);
  });
  if (candidate) return candidate;
  // 3) erstes nicht-iconartiges Bild in Header/Startseiten-Link
  $("header img, a[href='/'] img").each((_, el) => {
    if (candidate) return;
    const abs = absolutize($(el).attr("src") ?? $(el).attr("data-src"), baseUrl);
    if (abs && !isIconLike(abs, $(el).attr("alt") ?? "")) candidate = abs;
  });
  if (candidate) return candidate;
  return images.find((img) => /logo/i.test(img.alt) && !isIconLike(img.url, img.alt))?.url ?? null;
}

/**
 * Markenname aus <title> + Domain: „Bio-Duftkerzen mit Spruch | geilstekerze.de" → „geilstekerze".
 * Bevorzugt das Titelsegment, das zum Hostnamen passt; sonst das kürzeste sinnvolle Segment.
 */
export function deriveBrandName(title: string, url: string | null): string {
  let hostBase = "";
  try {
    hostBase = url ? new URL(url).hostname.replace(/^www\./, "").split(".")[0]! : "";
  } catch {
    hostBase = "";
  }
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
  const segments = title
    .split(/\s[|–—·:-]\s|\s\|\s?|\|/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  if (hostBase) {
    const match = segments.find((s) => norm(s).includes(norm(hostBase)) || norm(hostBase).includes(norm(s)));
    if (match) return match.replace(/\.(de|com|at|ch|net|org|eu|shop)$/i, "").slice(0, 60);
  }
  const short = segments.filter((s) => s.length <= 40).sort((a, b) => a.length - b.length)[0];
  if (short) return short;
  if (hostBase) return hostBase;
  return title.slice(0, 60) || "Unternehmen";
}

function dedupeImages(images: ScrapedImage[]): ScrapedImage[] {
  const seen = new Set<string>();
  const result: ScrapedImage[] = [];
  for (const img of images) {
    if (seen.has(img.url)) continue;
    seen.add(img.url);
    result.push(img);
  }
  return result;
}

/**
 * Best-effort sitemap discovery: robots.txt "Sitemap:" directives first,
 * falling back to the conventional /sitemap.xml location. Failures here
 * (missing robots.txt, no sitemap) are swallowed — this is supplementary
 * data, not required for the scrape to succeed.
 */
async function fetchSitemapUrls(baseUrl: string): Promise<string[]> {
  let origin: string;
  try {
    origin = new URL(baseUrl).origin;
  } catch {
    return [];
  }

  const fetchWithTimeout = async (url: string): Promise<string> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), SITEMAP_TIMEOUT_MS);
    try {
      return await safeFetchText(url, { signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  };

  const sitemapCandidates: string[] = [];
  try {
    const robotsTxt = await fetchWithTimeout(`${origin}/robots.txt`);
    for (const m of Array.from(robotsTxt.matchAll(/^sitemap:\s*(\S+)/gim))) {
      sitemapCandidates.push(m[1]!);
    }
  } catch {
    // robots.txt missing/unreachable — fall through to the default location
  }
  if (sitemapCandidates.length === 0) {
    sitemapCandidates.push(`${origin}/sitemap.xml`);
  }

  const urls = new Set<string>();
  for (const sitemapUrl of sitemapCandidates.slice(0, 3)) {
    try {
      const xml = await fetchWithTimeout(sitemapUrl);
      for (const m of Array.from(xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi))) {
        urls.add(m[1]!);
      }
    } catch {
      // this candidate doesn't exist / isn't reachable — try the next one
    }
  }
  return Array.from(urls).slice(0, 50);
}

// ─── Abruf mit Sperr-Erkennung ─────────────────────────────────────────────────
// Viele Seiten (Cloudflare, Sucuri, DDoS-Guard …) lassen Anfragen aus Rechenzentren nicht durch und
// liefern eine Warteseite („Just a moment…") statt des Inhalts. Früher wurde diese Warteseite still als
// Inhalt übernommen (Befund BKM 02.12.2026, Projekte 8 und 10). Jetzt: klar als gesperrt melden, der Kunde
// fügt den Inhalt selbst ein (siehe pageFromManualContent). Kein Umgehen der Sperre.

/** Die Seite blockt automatische Abrufe (Bot-Schutz/Firewall). `reason` nur für Logs. */
export class ScrapeBlockedError extends Error {
  constructor(
    public readonly url: string,
    public readonly reason: string
  ) {
    super(
      "Diese Website blockt automatische Abrufe (Bot-Schutz). Öffne die Seite im Browser und füge ihren Inhalt beim Projekt ein."
    );
    this.name = "ScrapeBlockedError";
  }
}

/** Die Seite antwortet mit einem Fehlerstatus (z. B. 404, 500). */
export class ScrapeHttpError extends Error {
  constructor(
    public readonly url: string,
    public readonly status: number
  ) {
    super(`Die Seite antwortet mit Fehler ${status}. Bitte Adresse prüfen oder Inhalt einfügen.`);
    this.name = "ScrapeHttpError";
  }
}

/** Unter der Adresse steht keine Firmenseite, sondern eine Domain-Verkaufs-/Parkseite (Befund tschischka.de, Projekt 8). */
export class ScrapeParkedError extends Error {
  constructor(public readonly url: string) {
    super(
      "Unter dieser Adresse steht keine Firmenseite, sondern eine Domain-Verkaufsseite. Bitte die richtige Adresse eintragen oder die Seite weglassen."
    );
    this.name = "ScrapeParkedError";
  }
}

// Titel nennt eine Domain und deren Verkauf ("tschischka.de steht zum Verkauf", "example.com is for sale").
// Bewusst NICHT: "kaufen"/"zu verkaufen" allein, sonst trifft es Shops und Immobilienmakler.
const PARKED_TITLE =
  /<title>[^<]*\b[a-z0-9-]+\.[a-z]{2,}\b[^<]*(steht zum verkauf|ist zu verkaufen|is for sale|may be for sale|kann (gekauft|erworben) werden|wurde geparkt|is parked)/i;
const PARKED_MARKERS =
  /sedoparking\.com|parkingcrew\.net|bodis\.com\/|dan\.com\/buy-domain|afternic\.com\/forsale|\/ts1domains\//i;

/** Erkennt geparkte bzw. zum Verkauf stehende Domains. Rein, ohne Netz (testbar). */
export function detectParked(html: string): boolean {
  const head = html.slice(0, 20_000);
  return PARKED_TITLE.test(head) || PARKED_MARKERS.test(head);
}

const BLOCK_MARKERS: RegExp[] = [
  /<title>\s*(just a moment|attention required|access denied|einen moment|ddos-guard|checking your browser)/i,
  /challenges\.cloudflare\.com|cf-browser-verification|cf_chl_|__cf_chl/i,
  /sucuri website firewall|incapsula incident|_incapsula_resource|px-captcha|captcha-delivery\.com/i,
];

/** Erkennt Bot-Sperren an Status, Kopfzeilen und typischen Warteseiten. Rein, ohne Netz (testbar). */
export function detectBlock(status: number, headers: Headers, html: string): string | null {
  const mitigated = headers.get("cf-mitigated");
  if (mitigated) return `cf-mitigated: ${mitigated}`;
  const head = html.slice(0, 20_000);
  for (const re of BLOCK_MARKERS) if (re.test(head)) return `Warteseite (${re.source.slice(0, 40)})`;
  if (status === 429) return "HTTP 429";
  if (
    (status === 401 || status === 403 || status === 503) &&
    /cloudflare|captcha|firewall|bot/i.test(`${headers.get("server") ?? ""} ${head}`)
  ) {
    return `HTTP ${status} mit Bot-Schutz`;
  }
  return null;
}

const PAGE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; CompetitorAnalyzer/1.0)",
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "de,en;q=0.9",
};

/** Pause vor dem zweiten Versuch bei einer Sperre (ms). Exportiert nur für Tests. */
export const BLOCK_RETRY = { delayMs: 1500 };

/**
 * Lädt HTML einer Seite; wirft ScrapeBlockedError bzw. ScrapeHttpError statt Warte-/Fehlerseiten zu liefern.
 * Cloudflare sperrt Rechenzentrums-Adressen oft nur zeitweise (gemessen BKM 02.12.: 403, dann 200, 200).
 * Deshalb bei einer Sperre genau ein normaler zweiter Abruf nach kurzer Pause; kein Umgehen der Sperre.
 */
export async function fetchPageHtml(url: string, timeoutMs = 15000): Promise<string> {
  try {
    return await fetchPageHtmlOnce(url, timeoutMs);
  } catch (err) {
    if (!(err instanceof ScrapeBlockedError)) throw err;
    await new Promise((r) => setTimeout(r, BLOCK_RETRY.delayMs));
    return await fetchPageHtmlOnce(url, timeoutMs);
  }
}

async function fetchPageHtmlOnce(url: string, timeoutMs: number): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await safeFetch(url, { signal: controller.signal, headers: PAGE_HEADERS });
    const html = await readCapped(res);
    const blocked = detectBlock(res.status, res.headers, html);
    if (blocked) throw new ScrapeBlockedError(url, blocked);
    if (res.status >= 400) throw new ScrapeHttpError(url, res.status);
    if (detectParked(html)) throw new ScrapeParkedError(url);
    return html;
  } finally {
    clearTimeout(timeout);
  }
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return await res.text();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new SsrfBlockedError(`Antwort überschreitet Limit von ${MAX_RESPONSE_BYTES} Bytes.`);
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf-8");
}

export type Reachability = { url: string; state: "ok" | "blocked" | "unreachable"; message: string };

/** Vorab-Prüfung vor dem Start (kein KI-Aufruf, kein Kontingent): erreichbar, gesperrt oder nicht erreichbar. */
export async function checkReachable(url: string): Promise<Reachability> {
  try {
    await fetchPageHtml(url, 10000);
    return { url, state: "ok", message: "erreichbar" };
  } catch (err) {
    if (err instanceof ScrapeBlockedError) return { url, state: "blocked", message: err.message };
    if (err instanceof ScrapeHttpError || err instanceof ScrapeParkedError || err instanceof SsrfBlockedError) {
      return { url, state: "unreachable", message: err.message };
    }
    return {
      url,
      state: "unreachable",
      message: "Die Seite ist nicht erreichbar (Zeitüberschreitung oder Verbindungsfehler).",
    };
  }
}

/** Höchstlänge für eingefügten Inhalt (Zeichen). */
export const MAX_MANUAL_CONTENT = 200_000;

/**
 * Baut eine ScrapedPage aus vom Kunden eingefügtem Inhalt: HTML (Quelltext oder gespeicherte Seite) wird wie
 * eine abgerufene Seite ausgewertet; reiner Text wird in Absätze und Überschriften-Kandidaten zerlegt.
 * Ruft nichts aus dem Netz ab (die Seite ist ja gesperrt).
 */
export async function pageFromManualContent(url: string, content: string): Promise<ScrapedPage> {
  const raw = content.slice(0, MAX_MANUAL_CONTENT);
  if (/<(html|body|head|h1|h2|p|div)[\s>]/i.test(raw)) return parsePage(url, raw, { network: false });
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const paragraphs = lines.filter((l) => l.length > 30).slice(0, 15);
  // Kurze Zeilen ohne Satzende gelten als Überschriften (typisch beim Kopieren aus dem Browser).
  const headlines = lines.filter((l) => l.length >= 3 && l.length <= 80 && !/[.!?:,;]$/.test(l)).slice(0, 20);
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `<html><head><title>${esc(headlines[0] ?? url)}</title></head><body>${headlines
    .map((h) => `<h2>${esc(h)}</h2>`)
    .join("")}${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</body></html>`;
  const page = await parsePage(url, html, { network: false });
  return { ...page, fullText: lines.join(" ").slice(0, 8000) };
}

/**
 * Fetches a URL and returns structured page content.
 */
export async function scrapePage(url: string): Promise<ScrapedPage> {
  const html = await fetchPageHtml(url);
  return parsePage(url, html, { network: true });
}

/** Wertet HTML aus. `network: false` = keine Folgeabrufe (Sitemap), z. B. für eingefügten Inhalt. */
export async function parsePage(url: string, html: string, opts: { network: boolean }): Promise<ScrapedPage> {
  const $ = cheerio.load(html);
  const baseUrl = resolveBaseUrl(url, $);

  const title = cleanText($("title").first().text()) || url;
  const metaDescription = cleanText($('meta[name="description"]').attr("content") ?? "");

  const headings: ScrapedHeading[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const level = Number(el.tagName.slice(1)) as ScrapedHeading["level"];
    const text = cleanText($(el).text());
    if (text) headings.push({ level, text });
  });
  const headlines = headings
    .filter((h) => h.level <= 3)
    .map((h) => h.text)
    .slice(0, 20);

  const paragraphs = $("p")
    .map((_, el) => cleanText($(el).text()))
    .get()
    .filter((t) => t.length > 30)
    .slice(0, 15);

  const ctaTexts = Array.from(
    new Set(
      $("button, a[class*='btn'], a[class*='button'], a[class*='cta']")
        .map((_, el) => cleanText($(el).text()))
        .get()
        .filter((t) => t.length > 0 && t.length < 60)
    )
  ).slice(0, 10);

  const navItems = Array.from(
    new Set(
      $("nav a, header a")
        .map((_, el) => cleanText($(el).text()))
        .get()
        .filter((t) => t.length > 0 && t.length < 50)
    )
  ).slice(0, 10);

  const rawImages: ScrapedImage[] = [];
  $("img").each((_, el) => {
    const src = $(el).attr("src") ?? $(el).attr("data-src");
    if (!src) return;
    let absoluteUrl: string;
    try {
      absoluteUrl = new URL(src, baseUrl).toString();
    } catch {
      return;
    }
    if (!absoluteUrl.startsWith("http")) return; // skips data:/blob: URIs etc.
    rawImages.push({
      url: absoluteUrl,
      alt: cleanText($(el).attr("alt") ?? ""),
      width: parseDimension($(el).attr("width")),
      height: parseDimension($(el).attr("height")),
    });
  });
  const images = dedupeImages(rawImages).slice(0, 30);

  const jsonLd: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      jsonLd.push(JSON.parse($(el).contents().text()));
    } catch {
      // malformed JSON-LD on the source page — skip it
    }
  });

  const seo: ScrapedSeoMeta = {
    canonical: $('link[rel="canonical"]').attr("href") ?? null,
    robots: $('meta[name="robots"]').attr("content") ?? null,
    ogTitle: $('meta[property="og:title"]').attr("content") ?? null,
    ogDescription: $('meta[property="og:description"]').attr("content") ?? null,
    ogImage: $('meta[property="og:image"]').attr("content") ?? null,
    twitterCard: $('meta[name="twitter:card"]').attr("content") ?? null,
    viewport: $('meta[name="viewport"]').attr("content") ?? null,
    lang: $("html").attr("lang") ?? null,
    jsonLd: jsonLd.slice(0, 10),
  };

  const sitemapUrls = opts.network ? await fetchSitemapUrls(baseUrl).catch(() => []) : [];
  const brandColors = extractBrandColors($);
  const logoUrl = detectLogoUrl($, baseUrl, images);

  const seenLinks = new Set<string>();
  const links: ScrapedLink[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    let absoluteUrl: string;
    try {
      absoluteUrl = new URL(href, baseUrl).toString();
    } catch {
      return;
    }
    if (!absoluteUrl.startsWith("http") || seenLinks.has(absoluteUrl)) return;
    seenLinks.add(absoluteUrl);
    links.push({ text: cleanText($(el).text()), href: absoluteUrl });
  });

  // Strip script/style/noscript before computing the plain-text body extract
  // (must happen after the JSON-LD/brand-color/logo passes above, which read
  // script and style content).
  $("script, style, noscript").remove();
  const fullText = cleanText($("body").text()).slice(0, 8000);

  return {
    url,
    title,
    metaDescription,
    headlines,
    headings: headings.slice(0, 30),
    paragraphs,
    ctaTexts,
    navItems,
    images,
    seo,
    sitemapUrls,
    links: links.slice(0, 200),
    fullText,
    brandColors,
    logoUrl,
  };
}

// ─── Own-site content extraction ───────────────────────────────────────────────
// When the customer provides their own URL (separate from competitors), we
// scrape a few likely subpages too — About/Services/Impressum content rarely
// lives on the homepage — so the generated website can reuse real text
// instead of the LLM inventing an "Über uns" section from nothing.

export interface OwnSiteContent {
  title: string;
  /** Aus Titel + Domain abgeleiteter Markenname (z. B. „geilstekerze"). */
  brandName?: string;
  /** Inhaltsbilder der EIGENEN Website (https, ohne Logo/Icons). Nie Bilder von Wettbewerbern. */
  images?: string[];
  logoUrl: string | null;
  brandColors: string[];
  aboutText: string | null;
  servicesText: string | null;
  contactInfo: Record<string, string> | null;
}

const MAX_OWN_SITE_SUBPAGES = 4;
const ABOUT_KEYWORDS = ["über uns", "ueber-uns", "about", "wer wir sind", "unternehmen", "team"];
const SERVICES_KEYWORDS = ["leistungen", "services", "angebot", "produkte", "portfolio"];
const CONTACT_KEYWORDS = ["impressum", "kontakt", "contact", "imprint"];

function matchesKeyword(value: string, keywords: string[]): boolean {
  const normalized = value.toLowerCase();
  return keywords.some((kw) => normalized.includes(kw));
}

/** Finds the best-matching same-origin subpage URL for a content category, preferring link text over raw path. */
function findSubpageUrl(page: ScrapedPage, origin: string, keywords: string[]): string | null {
  const candidates = page.links.filter((link) => {
    try {
      return new URL(link.href).origin === origin;
    } catch {
      return false;
    }
  });
  const byText = candidates.find((link) => matchesKeyword(link.text, keywords));
  if (byText) return byText.href;
  const byPath = candidates.find((link) => {
    try {
      return matchesKeyword(decodeURIComponent(new URL(link.href).pathname), keywords);
    } catch {
      return false;
    }
  });
  return byPath?.href ?? null;
}

function extractJsonLdOrganization(page: ScrapedPage): Record<string, unknown> | null {
  for (const entry of page.seo.jsonLd) {
    if (!entry || typeof entry !== "object") continue;
    const type = (entry as Record<string, unknown>)["@type"];
    const types = Array.isArray(type) ? type : [type];
    if (types.some((t) => typeof t === "string" && /organization|localbusiness/i.test(t))) {
      return entry as Record<string, unknown>;
    }
  }
  return null;
}

function formatAddress(address: unknown): string | null {
  if (typeof address === "string") return address;
  if (address && typeof address === "object") {
    const a = address as Record<string, unknown>;
    const parts = [a.streetAddress, a.postalCode, a.addressLocality, a.addressCountry]
      .filter((p) => typeof p === "string" && p.length > 0);
    if (parts.length > 0) return parts.join(", ");
  }
  return null;
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE = /(\+?\d[\d /().-]{7,}\d)/;

function extractContactInfo(page: ScrapedPage): Record<string, string> | null {
  const org = extractJsonLdOrganization(page);
  const info: Record<string, string> = {};
  if (org) {
    if (typeof org.name === "string") info.name = org.name;
    if (typeof org.telephone === "string") info.phone = org.telephone;
    if (typeof org.email === "string") info.email = org.email;
    const address = formatAddress(org.address);
    if (address) info.address = address;
  }
  if (!info.email) {
    const email = EMAIL_RE.exec(page.fullText)?.[0];
    if (email) info.email = email;
  }
  if (!info.phone) {
    const phone = PHONE_RE.exec(page.fullText)?.[0]?.trim();
    if (phone) info.phone = phone;
  }
  return Object.keys(info).length > 0 ? info : null;
}

/** Picks the longest, most substantial paragraphs as a stand-in for a page's "real content". */
function summarizeParagraphs(page: ScrapedPage, maxChars = 1200): string | null {
  if (page.paragraphs.length === 0) return null;
  const text = page.paragraphs.join(" ").slice(0, maxChars);
  return text.length > 0 ? text : null;
}

export async function scrapeOwnSite(url: string, manualContent?: string | null): Promise<OwnSiteContent> {
  // Eingefügter Inhalt (Seite gesperrt): nur die Startseite, keine Unterseiten-Abrufe.
  const manual = !!manualContent?.trim();
  const home = manual ? await pageFromManualContent(url, manualContent ?? "") : await scrapePage(url);
  let origin: string;
  try {
    origin = new URL(home.url).origin;
  } catch {
    origin = url;
  }

  const aboutUrl = findSubpageUrl(home, origin, ABOUT_KEYWORDS);
  const servicesUrl = findSubpageUrl(home, origin, SERVICES_KEYWORDS);
  const contactUrl = findSubpageUrl(home, origin, CONTACT_KEYWORDS);

  const subpageUrls = (manual ? [] : Array.from(new Set([aboutUrl, servicesUrl, contactUrl].filter((u): u is string => !!u)))).slice(
    0,
    MAX_OWN_SITE_SUBPAGES
  );

  const subpages = new Map<string, ScrapedPage>();
  for (const subUrl of subpageUrls) {
    try {
      subpages.set(subUrl, await scrapePage(subUrl));
    } catch (err) {
      console.warn(`[OwnSite] Konnte Unterseite nicht laden: ${subUrl}`, err);
    }
  }

  const aboutPage = (aboutUrl && subpages.get(aboutUrl)) || home;
  const servicesPage = (servicesUrl && subpages.get(servicesUrl)) || null;
  const contactPage = (contactUrl && subpages.get(contactUrl)) || home;

  const ownImages: string[] = [];
  for (const page of [home, ...Array.from(subpages.values())]) {
    for (const img of page.images) {
      if (ownImages.length >= 12) break;
      if (img.url === home.logoUrl || !img.url.startsWith("https://") || isIconLike(img.url, img.alt)) continue;
      if ((img.width !== null && img.width < 200) || (img.height !== null && img.height < 150)) continue;
      if (!ownImages.includes(img.url)) ownImages.push(img.url);
    }
  }

  return {
    title: home.title,
    brandName: deriveBrandName(home.title, home.url),
    images: ownImages,
    logoUrl: home.logoUrl,
    brandColors: home.brandColors,
    aboutText: summarizeParagraphs(aboutPage),
    servicesText: servicesPage ? summarizeParagraphs(servicesPage) : null,
    contactInfo: extractContactInfo(contactPage),
  };
}
