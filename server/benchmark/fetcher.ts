/**
 * Abruf der Messgrundlage für Fremdseiten (eigene bisherige Seite, Wettbewerber): Startseite, robots.txt, llms.txt, Sitemap.
 * Nutzt ausschließlich den SSRF-Schutz des Scrapers (`safeFetch` aus _core/ssrf: Protokoll/Port/IP-Prüfung je Hop,
 * manuelle Redirects). Höflich: derselbe User-Agent wie der Scraper, kleine Zahl Anfragen, harte Timeouts und Byte-Limits.
 * Kein Fehler wird nach außen geworfen: er wird als `nicht_gemessen` in die Eingaben übersetzt.
 */
import { safeFetch } from "../_core/ssrf";
import { analyzeHtml, isLegalPath, parseRobots, type Probe, type SiteInputs, type SitemapInfo } from "./readiness";

const UA = "Mozilla/5.0 (compatible; CompetitorAnalyzer/1.0)";
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_CHILD_SITEMAPS = 3;

async function getText(url: string): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await safeFetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.5", "Accept-Language": "de,en;q=0.9" },
    });
    const reader = res.body?.getReader();
    if (!reader) return { status: res.status, text: await res.text() };
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_BYTES) {
          await reader.cancel();
          break; // gekürzt lesen reicht für alle Kriterien
        }
        chunks.push(Buffer.from(value));
      }
    }
    return { status: res.status, text: Buffer.concat(chunks).toString("utf-8") };
  } finally {
    clearTimeout(timer);
  }
}

async function probeText(url: string): Promise<Probe> {
  try {
    const { status, text } = await getText(url);
    if (status === 404 || status === 410) return { state: "missing" };
    if (status >= 200 && status < 300) return { state: "ok", text };
    return { state: "error", message: `HTTP ${status}` };
  } catch (err) {
    return { state: "error", message: err instanceof Error ? err.message : String(err) };
  }
}

function locs(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)).map((m) => m[1]!);
}

/** Zählt Seiten-URLs; Sitemap-Indizes werden bis zu MAX_CHILD_SITEMAPS Kinder tief gelesen (dann Untergrenze). */
async function probeSitemap(origin: string, robots: Probe): Promise<SitemapInfo & { urls: string[] }> {
  const candidates: string[] = [];
  if (robots.state === "ok") for (const s of parseRobots(robots.text).sitemaps) if (/^https?:\/\//i.test(s)) candidates.push(s);
  if (candidates.length === 0) candidates.push(`${origin}/sitemap.xml`);

  const first = await probeText(candidates[0]!);
  if (first.state === "missing") return { state: "missing", urls: [] };
  if (first.state === "error") return { state: "error", message: `Sitemap nicht abrufbar (${first.message}).`, urls: [] };
  if (/^\s*<(!doctype|html)/i.test(first.text)) return { state: "missing", urls: [] };

  let urls: string[] = [];
  let approx = false;
  if (/<sitemapindex/i.test(first.text)) {
    const children = locs(first.text);
    if (children.length > MAX_CHILD_SITEMAPS) approx = true;
    for (const child of children.slice(0, MAX_CHILD_SITEMAPS)) {
      const p = await probeText(child);
      if (p.state === "ok") urls.push(...locs(p.text));
    }
    if (children.length > MAX_CHILD_SITEMAPS) urls = urls.slice(0, 5000);
  } else {
    urls = locs(first.text);
  }
  const pages = urls.filter((u) => {
    try {
      const path = decodeURIComponent(new URL(u).pathname);
      return !/\.(jpe?g|png|gif|webp|avif|svg|pdf|zip)$/i.test(path) && !isLegalPath(path);
    } catch {
      return false;
    }
  });
  return { state: "ok", count: urls.length, approx, urls: pages };
}

/** Holt alle Eingaben für eine Fremdseite. Wirft nie. */
export async function fetchSiteInputs(url: string): Promise<SiteInputs> {
  let html: string | null = null;
  let htmlError: string | undefined;
  let finalOrigin: string | null = null;
  try {
    const { status, text } = await getText(url);
    if (status >= 200 && status < 300 && text.trim()) {
      html = text;
      finalOrigin = new URL(url).origin;
    } else {
      htmlError = `HTTP ${status}`;
    }
  } catch (err) {
    htmlError = err instanceof Error ? err.message : String(err);
  }

  if (html === null || finalOrigin === null) {
    return {
      html: null,
      htmlError,
      robots: { state: "error", message: "Startseite nicht abrufbar" },
      llms: { state: "error", message: "Startseite nicht abrufbar" },
      sitemap: { state: "error", message: "Startseite nicht abrufbar" },
      subpages: null,
      livegangPending: false,
    };
  }

  const robots = await probeText(`${finalOrigin}/robots.txt`);
  const llms = await probeText(`${finalOrigin}/llms.txt`);
  const sitemap = await probeSitemap(finalOrigin, robots);

  const facts = analyzeHtml(html, url);
  let subpages: SiteInputs["subpages"] = null;
  if (sitemap.state === "ok" && sitemap.urls.length > 0) {
    subpages = { count: sitemap.urls.length, quelle: "sitemap", approx: sitemap.approx };
  } else {
    subpages = { count: facts.internalLinkPaths.length, quelle: "links" };
  }

  return {
    html,
    robots,
    llms,
    sitemap: { state: sitemap.state, count: sitemap.count, approx: sitemap.approx, message: sitemap.message },
    subpages,
    livegangPending: false,
  };
}
