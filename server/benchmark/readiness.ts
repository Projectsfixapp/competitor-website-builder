/**
 * SEO-/GEO-Readiness: reine Funktionen, die aus Roh-HTML (+ robots.txt/llms.txt/Sitemap) je Kriterium
 * einen Befund und daraus Scores berechnen. Kein Netzwerk, keine KI, keine Uhrzeit: gleiche Eingabe = gleiches Ergebnis.
 *
 * Grundsätze:
 *  - Identische Kriterien und Schwellen für eigene Seite, Wettbewerber und die neue Seite.
 *  - Per-Seite-Kriterien werden an der Startseite gemessen (bei Fremdseiten ist nur sie abgerufen).
 *  - Nicht Gemessenes ist `nicht_gemessen` und zählt nie als 0 (weder im Zähler noch im Nenner).
 *  - Canonical/Sitemap der neuen Seite: ohne Domain `bei_livegang`, zählt nicht als erfüllt.
 *
 * Gewichte (Summe 100): SEO-Technik 50, GEO-Bereitschaft 50. Siehe KRITERIEN.
 */
import * as cheerio from "cheerio";
import type { Befund, BefundStatus, BenchmarkKriteriumInfo, Gruppe, KriteriumId, Scores } from "./types";

// ─── Kriterienkatalog ─────────────────────────────────────────────────────────

export const KRITERIEN: readonly BenchmarkKriteriumInfo[] = [
  // SEO-Technik (50)
  { id: "title", label: "Seitentitel (30–65 Zeichen)", gruppe: "seo", gewicht: 7 },
  { id: "metaDescription", label: "Meta-Description (70–170 Zeichen)", gruppe: "seo", gewicht: 7 },
  { id: "h1", label: "Genau eine H1", gruppe: "seo", gewicht: 7 },
  { id: "headingHierarchy", label: "Saubere Überschriften-Hierarchie", gruppe: "seo", gewicht: 3 },
  { id: "canonical", label: "Canonical-Link", gruppe: "seo", gewicht: 4 },
  { id: "openGraph", label: "Open Graph (Titel, Beschreibung, Bild)", gruppe: "seo", gewicht: 3 },
  { id: "viewport", label: "Mobiler Viewport", gruppe: "seo", gewicht: 3 },
  { id: "landmarks", label: "Semantische Landmarken (header, nav, main, footer)", gruppe: "seo", gewicht: 3 },
  { id: "altText", label: "Alt-Text-Abdeckung der Bilder", gruppe: "seo", gewicht: 4 },
  { id: "sitemap", label: "Sitemap vorhanden", gruppe: "seo", gewicht: 3 },
  { id: "subpages", label: "Indexierbare Unterseiten (ohne Rechtstexte)", gruppe: "seo", gewicht: 6 },
  // GEO-Bereitschaft (50)
  { id: "jsonLd", label: "Strukturierte Daten (JSON-LD)", gruppe: "geo", gewicht: 6 },
  { id: "orgSchema", label: "Organization-/LocalBusiness-Schema", gruppe: "geo", gewicht: 9 },
  { id: "faqSchema", label: "FAQ sichtbar und passendes FAQPage-Schema", gruppe: "geo", gewicht: 7 },
  { id: "noJsContent", label: "Inhalt ohne JavaScript lesbar", gruppe: "geo", gewicht: 10 },
  { id: "robotsAi", label: "robots.txt: KI-Such-Crawler nicht ausgesperrt", gruppe: "geo", gewicht: 7 },
  { id: "llmsTxt", label: "llms.txt vorhanden", gruppe: "geo", gewicht: 4 },
  { id: "questionHeadings", label: "Fragen-Überschriften (Antwort-zuerst-Struktur)", gruppe: "geo", gewicht: 7 },
];

const KRITERIUM_BY_ID = new Map(KRITERIEN.map((k) => [k.id, k]));

/** Such-/Retrieval-Crawler, die für Antworten mit Quellenlink zuständig sind. Training-Bots (GPTBot, CCBot …) sind Geschäftsentscheidung und fließen nicht ein. */
export const AI_SEARCH_BOTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "PerplexityBot",
] as const;

// ─── Eingaben ─────────────────────────────────────────────────────────────────

export type Probe = { state: "ok"; text: string } | { state: "missing" } | { state: "error"; message: string };

export interface SitemapInfo {
  /** livegang = neue Seite ohne Domain (Compiler erzeugt sitemap.xml erst mit siteUrl). */
  state: "ok" | "missing" | "error" | "livegang";
  count?: number;
  /** true = Zahl ist eine Untergrenze (Sitemap-Index nur teilweise gelesen). */
  approx?: boolean;
  message?: string;
}

export interface SiteInputs {
  /** Roh-HTML der Startseite; null = nicht abrufbar. */
  html: string | null;
  htmlError?: string;
  robots: Probe;
  llms: Probe;
  sitemap: SitemapInfo;
  /** Anzahl indexierbarer Seiten ohne Rechtstexte und Herkunft der Zahl; null = nicht ermittelbar. */
  subpages: { count: number; quelle: "artifact" | "sitemap" | "links"; approx?: boolean } | null;
  /** Neue Seite ohne Domain: Canonical/Sitemap sind `bei_livegang`. */
  livegangPending: boolean;
}

// ─── HTML-Analyse ─────────────────────────────────────────────────────────────

function collapse(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9À-ɏ]+/g, " ").trim();
}

function len(s: string): number {
  return Array.from(s).length;
}

interface JsonLdNode {
  types: string[];
  node: Record<string, unknown>;
}

function flattenJsonLd(value: unknown, out: JsonLdNode[], depth = 0): void {
  if (depth > 6 || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const v of value) flattenJsonLd(v, out, depth + 1);
    return;
  }
  const obj = value as Record<string, unknown>;
  if (Array.isArray(obj["@graph"])) flattenJsonLd(obj["@graph"], out, depth + 1);
  const t = obj["@type"];
  const types = (Array.isArray(t) ? t : t ? [t] : []).filter((x): x is string => typeof x === "string");
  if (types.length > 0) out.push({ types, node: obj });
}

const ORG_TYPE_RE =
  /^(Organization|Corporation|NGO|LocalBusiness|OnlineStore|OnlineBusiness|ProfessionalService|LegalService|HomeAndConstructionBusiness|Electrician|Plumber|RoofingContractor|GeneralContractor|HVACBusiness|Locksmith|MovingCompany|HousePainter|Restaurant|FoodEstablishment|Dentist|Physician|MedicalBusiness|AutoRepair|FinancialService|RealEstateAgent|TravelAgency|Hotel|LodgingBusiness|HealthAndBeautyBusiness|BeautySalon|HairSalon|EntertainmentBusiness|ChildCare|EmploymentAgency|AccountingService|InsuranceAgency|Notary|Attorney|Store|.*Business|.*Store|.*Shop)$/;

export interface HtmlFacts {
  title: string | null;
  metaDescription: string | null;
  h1Count: number;
  h1Texts: string[];
  headingLevels: number[];
  canonical: string | null;
  og: { title: boolean; description: boolean; image: boolean };
  viewport: string | null;
  landmarks: { header: boolean; nav: boolean; main: boolean; footer: boolean };
  images: { total: number; withAlt: number };
  jsonLdValid: number;
  jsonLdInvalid: number;
  jsonLdNodes: JsonLdNode[];
  words: number;
  /** Fragen aus Überschriften, summary, dt und Akkordeon-Buttons (normalisiert dedupliziert). */
  questions: string[];
  /** Anzahl Fragen aus Akkordeon-Elementen (summary/dt/button[aria-expanded]). */
  accordionQuestions: number;
  bodyNorm: string;
  robotsMeta: string | null;
  /** Interne Links (gleiche Origin, ohne Dateien/Anker/Rechtstexte), dedupliziert. */
  internalLinkPaths: string[];
}

const LEGAL_RE = /(impressum|datenschutz|privacy|imprint|agb|terms|widerruf|cookie|haftung|legal|rechtliches|versand|zahlung|retoure|returns?)/i;
const FILE_RE = /\.(jpe?g|png|gif|webp|avif|svg|pdf|zip|css|js|xml|txt|ico|mp4|mp3|docx?|xlsx?)(\?|$)/i;

export function isLegalPath(pathOrUrl: string): boolean {
  return LEGAL_RE.test(pathOrUrl);
}

export function analyzeHtml(html: string, baseUrl?: string | null): HtmlFacts {
  const $ = cheerio.load(html);

  const titleRaw = $("title").first();
  const title = titleRaw.length ? collapse(titleRaw.text()) : null;
  const md = $('meta[name="description" i]').first().attr("content");
  const metaDescription = md === undefined ? null : collapse(md);

  const headingLevels: number[] = [];
  const h1Texts: string[] = [];
  $("h1,h2,h3,h4,h5,h6").each((_, el) => {
    const text = collapse($(el).text());
    if (!text) return;
    const level = Number((el as { tagName: string }).tagName.slice(1));
    headingLevels.push(level);
    if (level === 1) h1Texts.push(text);
  });

  const canonicalHref = $('link[rel~="canonical" i]').first().attr("href");
  const metaProp = (p: string) => !!collapse($(`meta[property="${p}" i]`).first().attr("content") ?? "");

  const hasRole = (r: string) => $(`[role="${r}"]`).length > 0;
  const landmarks = {
    header: $("header").length > 0 || hasRole("banner"),
    nav: $("nav").length > 0 || hasRole("navigation"),
    main: $("main").length > 0 || hasRole("main"),
    footer: $("footer").length > 0 || hasRole("contentinfo"),
  };

  let imgTotal = 0;
  let imgAlt = 0;
  $("img").each((_, el) => {
    const $el = $(el);
    if ($el.attr("aria-hidden") === "true" || $el.attr("role") === "presentation" || $el.attr("role") === "none") return;
    const src = $el.attr("src") ?? "";
    const lazy = $el.attr("data-src") ?? $el.attr("data-lazy-src") ?? $el.attr("data-original") ?? "";
    // Winzige Inline-Platzhalter (data:, z. B. 1x1-GIF vor Lazy-Loading) ohne echte Quelle sind keine Inhaltsbilder; große eingebettete Bilder schon.
    if (!lazy && (!src || (src.startsWith("data:") && src.length < 400))) return;
    const w = Number($el.attr("width"));
    const h = Number($el.attr("height"));
    if ((Number.isFinite(w) && w > 0 && w <= 2) || (Number.isFinite(h) && h > 0 && h <= 2)) return; // Tracking-Pixel
    imgTotal += 1;
    if (collapse($el.attr("alt") ?? "")) imgAlt += 1;
  });

  const jsonLdNodes: JsonLdNode[] = [];
  let jsonLdValid = 0;
  let jsonLdInvalid = 0;
  $('script[type="application/ld+json" i]').each((_, el) => {
    try {
      const parsed: unknown = JSON.parse($(el).contents().text());
      jsonLdValid += 1;
      flattenJsonLd(parsed, jsonLdNodes);
    } catch {
      jsonLdInvalid += 1;
    }
  });

  // Fragen vor dem Entfernen von Skripten sammeln ist nicht nötig; sichtbarer Text ohne script/style/noscript/template.
  $("script, style, noscript, template, svg").remove();

  const questionSet = new Set<string>();
  let accordion = 0;
  const addQuestion = (raw: string, isAccordion: boolean) => {
    const text = collapse(raw);
    if (len(text) < 6 || len(text) > 300 || !/[?？]$/.test(text)) return;
    const key = norm(text);
    if (!key || questionSet.has(key)) return;
    questionSet.add(key);
    if (isAccordion) accordion += 1;
  };
  $("h2,h3,h4,h5,h6").each((_, el) => addQuestion($(el).text(), false));
  $("summary,dt").each((_, el) => addQuestion($(el).text(), true));
  $('button[aria-expanded], [role="button"][aria-expanded]').each((_, el) => addQuestion($(el).text(), true));

  const bodyText = collapse($("body").text());
  const words = bodyText ? bodyText.split(/\s+/).length : 0;

  const internal = new Set<string>();
  if (baseUrl) {
    let origin = "";
    try {
      origin = new URL(baseUrl).origin;
    } catch {
      origin = "";
    }
    if (origin) {
      $("a[href]").each((_, el) => {
        const href = ($(el).attr("href") ?? "").trim();
        if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) return;
        try {
          const u = new URL(href, baseUrl);
          if (u.origin !== origin) return;
          const path = u.pathname.replace(/\/+$/, "") || "/";
          if (path === "/" || FILE_RE.test(path) || isLegalPath(decodeURIComponent(path))) return;
          internal.add(path);
        } catch {
          // ungültiger Link: ignorieren
        }
      });
    }
  }

  return {
    title,
    metaDescription,
    h1Count: h1Texts.length,
    h1Texts,
    headingLevels,
    canonical: canonicalHref && canonicalHref.trim() ? canonicalHref.trim() : null,
    og: { title: metaProp("og:title"), description: metaProp("og:description"), image: metaProp("og:image") },
    viewport: $('meta[name="viewport" i]').first().attr("content") ?? null,
    landmarks,
    images: { total: imgTotal, withAlt: imgAlt },
    jsonLdValid,
    jsonLdInvalid,
    jsonLdNodes,
    words,
    questions: Array.from(questionSet),
    accordionQuestions: accordion,
    bodyNorm: norm(bodyText),
    robotsMeta: $('meta[name="robots" i]').first().attr("content") ?? null,
    internalLinkPaths: Array.from(internal),
  };
}

// ─── robots.txt ───────────────────────────────────────────────────────────────

interface RobotsGroup {
  agents: string[];
  allow: string[];
  disallow: string[];
}

export function parseRobots(text: string): { groups: RobotsGroup[]; sitemaps: string[] } {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], allow: [], disallow: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow") current.allow.push(value);
    else if (key === "disallow") current.disallow.push(value);
  }
  return { groups, sitemaps };
}

/** true = der Crawler darf die Startseite "/" laut robots.txt nicht abrufen. */
export function isRootBlocked(groups: RobotsGroup[], bot: string): boolean {
  const lc = bot.toLowerCase();
  const specific = groups.filter((g) => g.agents.includes(lc));
  const pool = specific.length > 0 ? specific : groups.filter((g) => g.agents.includes("*"));
  if (pool.length === 0) return false;
  const rootPat = (p: string) => p === "/" || p === "/*" || p === "/$";
  const blocked = pool.some((g) => g.disallow.some(rootPat));
  const allowed = pool.some((g) => g.allow.some(rootPat));
  return blocked && !allowed;
}

function looksLikeHtml(text: string): boolean {
  return /^\s*<(!doctype|html|head|body)/i.test(text);
}

// ─── Befunde ──────────────────────────────────────────────────────────────────

function befund(id: KriteriumId, status: BefundStatus, detail: string): Befund {
  const k = KRITERIUM_BY_ID.get(id)!;
  return { id, label: k.label, gruppe: k.gruppe, gewicht: k.gewicht, status, detail };
}

function rangeStatus(n: number, min: number, max: number): BefundStatus {
  if (n === 0) return "fehlt";
  return n >= min && n <= max ? "erfüllt" : "teilweise";
}

export function evaluatePageFacts(f: HtmlFacts, ctx: { livegangPending: boolean }): Befund[] {
  const out: Befund[] = [];

  // title
  if (f.title === null || f.title === "") {
    out.push(befund("title", "fehlt", "Kein <title> gefunden."));
  } else {
    const n = len(f.title);
    out.push(befund("title", rangeStatus(n, 30, 65), `${n} Zeichen${n >= 30 && n <= 65 ? "" : " (Ziel 30–65)"}.`));
  }

  // meta description
  if (!f.metaDescription) {
    out.push(befund("metaDescription", "fehlt", "Keine Meta-Description gefunden."));
  } else {
    const n = len(f.metaDescription);
    out.push(
      befund("metaDescription", rangeStatus(n, 70, 170), `${n} Zeichen${n >= 70 && n <= 170 ? "" : " (Ziel 70–170)"}.`)
    );
  }

  // h1
  if (f.h1Count === 0) out.push(befund("h1", "fehlt", "Keine H1 gefunden."));
  else if (f.h1Count === 1) out.push(befund("h1", "erfüllt", "Genau eine H1."));
  else out.push(befund("h1", "teilweise", `${f.h1Count} H1-Überschriften (Ziel: genau eine).`));

  // Überschriften-Hierarchie
  {
    const lv = f.headingLevels;
    if (lv.length < 2) {
      out.push(befund("headingHierarchy", "fehlt", `Nur ${lv.length} Überschrift(en); keine Gliederung erkennbar.`));
    } else {
      let jumps = 0;
      for (let i = 1; i < lv.length; i++) if (lv[i]! > lv[i - 1]! + 1) jumps += 1;
      const startsWithH1 = lv[0] === 1;
      if (jumps === 0 && startsWithH1) out.push(befund("headingHierarchy", "erfüllt", `${lv.length} Überschriften, keine übersprungene Ebene.`));
      else
        out.push(
          befund(
            "headingHierarchy",
            "teilweise",
            `${jumps > 0 ? `${jumps} übersprungene Ebene(n)` : "Keine Ebenensprünge"}${startsWithH1 ? "" : ", erste Überschrift ist keine H1"}.`
          )
        );
    }
  }

  // canonical
  if (f.canonical) out.push(befund("canonical", "erfüllt", "Canonical gesetzt."));
  else if (ctx.livegangPending)
    out.push(befund("canonical", "bei_livegang", "Wird mit der Domain gesetzt (absolute URL nötig); heute nicht als erfüllt gezählt."));
  else out.push(befund("canonical", "fehlt", "Kein Canonical-Link gefunden."));

  // open graph
  {
    const parts = [f.og.title, f.og.description, f.og.image];
    const have = parts.filter(Boolean).length;
    const missing = [!f.og.title && "og:title", !f.og.description && "og:description", !f.og.image && "og:image"].filter(Boolean).join(", ");
    out.push(
      befund("openGraph", have === 3 ? "erfüllt" : have === 0 ? "fehlt" : "teilweise", have === 3 ? "Titel, Beschreibung und Bild vorhanden." : `Es fehlt: ${missing}.`)
    );
  }

  // viewport
  if (!f.viewport) out.push(befund("viewport", "fehlt", "Kein Viewport-Meta-Tag."));
  else if (/width\s*=\s*device-width/i.test(f.viewport)) out.push(befund("viewport", "erfüllt", "width=device-width gesetzt."));
  else out.push(befund("viewport", "teilweise", "Viewport vorhanden, aber nicht auf device-width."));

  // landmarks
  {
    const l = f.landmarks;
    const have = [l.header, l.nav, l.main, l.footer].filter(Boolean).length;
    const missing = (["header", "nav", "main", "footer"] as const).filter((k) => !l[k]).join(", ");
    out.push(
      befund("landmarks", have === 4 ? "erfüllt" : have >= 2 ? "teilweise" : "fehlt", have === 4 ? "header, nav, main, footer vorhanden." : `Es fehlt: ${missing}.`)
    );
  }

  // alt
  {
    const { total, withAlt } = f.images;
    if (total === 0) {
      out.push(befund("altText", "nicht_gemessen", "Keine Inhaltsbilder im HTML (nicht anwendbar)."));
    } else {
      const share = withAlt / total;
      const pct = Math.round(share * 100);
      out.push(
        befund("altText", share >= 0.9 ? "erfüllt" : share >= 0.5 ? "teilweise" : "fehlt", `${withAlt} von ${total} Bildern mit Alt-Text (${pct} %).`)
      );
    }
  }

  // JSON-LD
  if (f.jsonLdValid > 0) out.push(befund("jsonLd", "erfüllt", `${f.jsonLdValid} JSON-LD-Block/Blöcke, ${f.jsonLdNodes.length} Schema-Knoten.`));
  else if (f.jsonLdInvalid > 0) out.push(befund("jsonLd", "teilweise", `${f.jsonLdInvalid} JSON-LD-Block/Blöcke, aber nicht lesbar (ungültiges JSON).`));
  else out.push(befund("jsonLd", "fehlt", "Keine strukturierten Daten gefunden."));

  // Organization / LocalBusiness
  {
    const orgs = f.jsonLdNodes.filter((n) => n.types.some((t) => ORG_TYPE_RE.test(t)));
    if (orgs.length === 0) {
      out.push(befund("orgSchema", "fehlt", "Weder Organization noch LocalBusiness im Schema."));
    } else {
      const named = orgs.find((n) => typeof n.node.name === "string" && (n.node.name as string).trim());
      const type = (named ?? orgs[0]!).types[0];
      out.push(
        named
          ? befund("orgSchema", "erfüllt", `${type} mit Name vorhanden.`)
          : befund("orgSchema", "teilweise", `${type} vorhanden, aber ohne Namen.`)
      );
    }
  }

  // FAQ sichtbar + passendes Schema
  {
    const faqSchemaQuestions: string[] = [];
    for (const n of f.jsonLdNodes) {
      if (!n.types.includes("FAQPage")) continue;
      const me = n.node.mainEntity;
      for (const q of Array.isArray(me) ? me : me ? [me] : []) {
        if (q && typeof q === "object" && typeof (q as Record<string, unknown>).name === "string") {
          faqSchemaQuestions.push((q as Record<string, string>).name);
        }
      }
    }
    const hasFaqSchema = f.jsonLdNodes.some((n) => n.types.includes("FAQPage"));
    const visibleFaq = f.accordionQuestions >= 2 || f.questions.length >= 3;
    if (hasFaqSchema && !visibleFaq) {
      out.push(befund("faqSchema", "fehlt", "FAQPage-Schema ohne sichtbare FAQ auf der Seite (Schema muss zum sichtbaren Inhalt passen)."));
    } else if (!visibleFaq) {
      out.push(befund("faqSchema", "fehlt", "Keine FAQ auf der Startseite."));
    } else if (!hasFaqSchema) {
      out.push(befund("faqSchema", "teilweise", `${f.questions.length} Fragen sichtbar, aber kein FAQPage-Schema.`));
    } else {
      const matched = faqSchemaQuestions.filter((q) => f.bodyNorm.includes(norm(q))).length;
      const share = faqSchemaQuestions.length > 0 ? matched / faqSchemaQuestions.length : 0;
      out.push(
        share >= 0.8
          ? befund("faqSchema", "erfüllt", `${matched} von ${faqSchemaQuestions.length} Schema-Fragen stehen sichtbar auf der Seite.`)
          : befund("faqSchema", "teilweise", `Nur ${matched} von ${faqSchemaQuestions.length} Schema-Fragen stehen sichtbar auf der Seite.`)
      );
    }
  }

  // Inhalt ohne JavaScript
  {
    const w = f.words;
    out.push(
      befund(
        "noJsContent",
        w >= 150 ? "erfüllt" : w >= 50 ? "teilweise" : "fehlt",
        `${w} Wörter sichtbarer Text im Roh-HTML${w >= 150 ? "" : " (Ziel ab 150; wenig Text deutet auf Nachladen per JavaScript hin)"}.`
      )
    );
  }

  // Fragen-Überschriften
  {
    const n = f.questions.length;
    out.push(
      befund(
        "questionHeadings",
        n >= 3 ? "erfüllt" : n >= 1 ? "teilweise" : "fehlt",
        n === 0 ? "Keine als Frage formulierten Überschriften." : `${n} Frage-Überschrift(en) (Ziel ab 3).`
      )
    );
  }

  return out;
}

export function evaluateSiteLevel(inputs: SiteInputs): Befund[] {
  const out: Befund[] = [];

  // Sitemap
  {
    const s = inputs.sitemap;
    if (s.state === "livegang") out.push(befund("sitemap", "bei_livegang", "Wird mit der Domain erzeugt (absolute URLs nötig); heute nicht als erfüllt gezählt."));
    else if (s.state === "error") out.push(befund("sitemap", "nicht_gemessen", s.message ?? "Sitemap nicht abrufbar."));
    else if (s.state === "missing") out.push(befund("sitemap", "fehlt", "Keine sitemap.xml gefunden (auch kein Verweis in der robots.txt)."));
    else if ((s.count ?? 0) > 0) out.push(befund("sitemap", "erfüllt", `${s.approx ? "Mindestens " : ""}${s.count} URL(s) in der Sitemap.`));
    else out.push(befund("sitemap", "teilweise", "Sitemap vorhanden, aber ohne URLs."));
  }

  // Unterseiten
  {
    const sp = inputs.subpages;
    if (!sp) {
      out.push(befund("subpages", "nicht_gemessen", "Anzahl der Unterseiten nicht ermittelbar."));
    } else {
      const src = sp.quelle === "artifact" ? "Seiten im Build" : sp.quelle === "sitemap" ? "URLs laut Sitemap (Näherung)" : "interne Links der Startseite (Näherung)";
      const n = sp.count;
      out.push(
        befund(
          "subpages",
          n >= 5 ? "erfüllt" : n >= 2 ? "teilweise" : "fehlt",
          `${sp.approx ? "Mindestens " : ""}${n} indexierbare Seiten ohne Rechtstexte, Quelle: ${src}. Ziel ab 5.`
        )
      );
    }
  }

  // robots.txt: KI-Such-Crawler
  {
    const r = inputs.robots;
    if (r.state === "error") {
      out.push(befund("robotsAi", "nicht_gemessen", `robots.txt nicht abrufbar (${r.message}).`));
    } else if (r.state === "missing" || (r.state === "ok" && looksLikeHtml(r.text))) {
      out.push(befund("robotsAi", "teilweise", "Keine robots.txt: Crawler sind nicht ausgesperrt, es gibt aber weder Steuerung noch Sitemap-Verweis."));
    } else if (r.state === "ok") {
      const { groups } = parseRobots(r.text);
      const blocked = AI_SEARCH_BOTS.filter((b) => isRootBlocked(groups, b));
      if (blocked.length === 0) out.push(befund("robotsAi", "erfüllt", "robots.txt vorhanden, kein KI-Such-Crawler von der Startseite ausgesperrt."));
      else if (blocked.length < AI_SEARCH_BOTS.length) out.push(befund("robotsAi", "teilweise", `Ausgesperrt: ${blocked.join(", ")}.`));
      else out.push(befund("robotsAi", "fehlt", "Alle KI-Such-Crawler sind per robots.txt ausgesperrt."));
    }
  }

  // llms.txt
  {
    const l = inputs.llms;
    if (l.state === "error") out.push(befund("llmsTxt", "nicht_gemessen", `llms.txt nicht abrufbar (${l.message}).`));
    else if (l.state === "missing" || (l.state === "ok" && (looksLikeHtml(l.text) || !l.text.trim()))) out.push(befund("llmsTxt", "fehlt", "Keine llms.txt gefunden."));
    else if (l.state === "ok" && /^\s*#\s+\S/.test(l.text)) out.push(befund("llmsTxt", "erfüllt", "llms.txt im Markdown-Format vorhanden (optionales, experimentelles Format)."));
    else out.push(befund("llmsTxt", "teilweise", "llms.txt vorhanden, aber ohne Markdown-Titelzeile (# Name)."));
  }

  return out;
}

const ORDER = new Map(KRITERIEN.map((k, i) => [k.id, i]));

export function sortBefunde(b: Befund[]): Befund[] {
  return [...b].sort((x, y) => (ORDER.get(x.id) ?? 0) - (ORDER.get(y.id) ?? 0));
}

/** Alle Kriterien als `nicht_gemessen` (Seite nicht abrufbar). */
export function unmeasured(reason: string): Befund[] {
  return KRITERIEN.map((k) => befund(k.id, "nicht_gemessen", reason));
}

export function evaluateSite(inputs: SiteInputs): Befund[] {
  if (inputs.html === null) return unmeasured(inputs.htmlError ? `Seite nicht abrufbar: ${inputs.htmlError}` : "Seite nicht abrufbar.");
  const facts = analyzeHtml(inputs.html);
  return sortBefunde([...evaluatePageFacts(facts, { livegangPending: inputs.livegangPending }), ...evaluateSiteLevel(inputs)]);
}

// ─── Scores ───────────────────────────────────────────────────────────────────

const POINTS: Record<BefundStatus, number | null> = {
  erfüllt: 1,
  teilweise: 0.5,
  fehlt: 0,
  bei_livegang: 0,
  nicht_gemessen: null,
};

export interface ScoreOptions {
  /** Nur diese Kriterien werten (gemeinsame Vergleichsbasis). */
  nurIds?: ReadonlySet<KriteriumId>;
  /** `bei_livegang` wie `erfüllt` werten (Potenzial mit Domain). */
  livegangAlsErfuellt?: boolean;
}

export function computeScores(befunde: Befund[], opts: ScoreOptions = {}): Scores {
  const sum: Record<Gruppe, { pts: number; w: number }> = { seo: { pts: 0, w: 0 }, geo: { pts: 0, w: 0 } };
  for (const b of befunde) {
    if (opts.nurIds && !opts.nurIds.has(b.id)) continue;
    let p = POINTS[b.status];
    if (b.status === "bei_livegang" && opts.livegangAlsErfuellt) p = 1;
    if (p === null) continue;
    sum[b.gruppe].pts += p * b.gewicht;
    sum[b.gruppe].w += b.gewicht;
  }
  const pct = (g: { pts: number; w: number }) => (g.w > 0 ? Math.round((g.pts / g.w) * 100) : null);
  const totalW = sum.seo.w + sum.geo.w;
  return {
    seo: pct(sum.seo),
    geo: pct(sum.geo),
    gesamt: totalW > 0 ? Math.round(((sum.seo.pts + sum.geo.pts) / totalW) * 100) : null,
    gemessenGewicht: totalW,
  };
}

/** Kriterien, die in allen übergebenen Befundlisten gemessen wurden (Schnittmenge). */
export function commonMeasuredIds(lists: Befund[][]): Set<KriteriumId> {
  const ids = new Set<KriteriumId>(KRITERIEN.map((k) => k.id));
  for (const list of lists) {
    const measured = new Set(list.filter((b) => b.status !== "nicht_gemessen").map((b) => b.id));
    for (const id of Array.from(ids)) if (!measured.has(id)) ids.delete(id);
  }
  return ids;
}
