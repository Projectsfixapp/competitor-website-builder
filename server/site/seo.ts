/**
 * SEO/GEO-Ausgaben: <head>-Tags, JSON-LD, sitemap.xml, robots.txt, llms.txt.
 * Regeln: docs/build/GEO_RULES.md 12-14 (nur sichtbarer Inhalt, sameAs nur aus dem Modell, llms.txt ohne Rankingversprechen).
 */
import type { Block, SiteModel, SitePage } from "../../shared/siteModel";
import { escapeAttr, escapeHtml, escapeXml, safeJsonLd } from "./escape";
import { isSafeImageSrc } from "./blocks/context";
import { absoluteUrl, routeHref } from "./links";

export interface SeoOptions {
  preview: boolean;
}

export interface RobotsOptions {
  preview: boolean;
  /**
   * Training-Bots (GPTBot, Google-Extended, ClaudeBot, CCBot).
   * `true` (Default) = nichts blockieren. `false` = je Bot eigene Gruppe mit `Disallow: /`.
   * Das ist eine Geschäftsentscheidung des Kunden, kein technischer Default.
   */
  allowTrainingBots: boolean;
}

/** Such-/Retrieval-Bots: liefern Antworten mit Quellenlink, daher ausdrücklich erlaubt (je Bot eigene Gruppe). */
export const SEARCH_BOTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
] as const;

export const TRAINING_BOTS = ["GPTBot", "Google-Extended", "ClaudeBot", "CCBot"] as const;

export function canonicalFor(model: SiteModel, page: SitePage): string | null {
  return model.siteUrl ? absoluteUrl(model.siteUrl, page.slug) : null;
}

// ─── Hilfen ───────────────────────────────────────────────────────────────────

function collectImages(page: SitePage): string[] {
  const out: string[] = [];
  for (const b of page.blocks as Block[]) {
    if ((b.type === "hero" || b.type === "textMedia") && b.image) out.push(b.image.src);
    if (b.type === "scrollStory") for (const s of b.scenes) if (s.image) out.push(s.image.src);
    if (b.type === "gallery") for (const i of b.images) out.push(i.src);
  }
  return out;
}

/** OG-Bilder müssen absolute https-URLs sein (keine data:-URIs). */
function ogImage(model: SiteModel, page: SitePage): string | null {
  const candidates = [...collectImages(page), model.brand.logo?.src ?? ""];
  return candidates.find((s) => /^https:\/\//i.test(s) && isSafeImageSrc(s)) ?? null;
}

function ogLocale(locale: string): string {
  return locale.replace("-", "_");
}

export function faqBlocks(page: SitePage): Extract<Block, { type: "faq" }>[] {
  return page.blocks.filter((b): b is Extract<Block, { type: "faq" }> => b.type === "faq");
}

// ─── JSON-LD ──────────────────────────────────────────────────────────────────

function organizationNode(model: SiteModel): Record<string, unknown> {
  const b = model.business;
  const site = model.siteUrl;
  const node: Record<string, unknown> = {
    "@type": b.schemaType,
    name: model.brand.name,
  };
  if (site) {
    node["@id"] = `${absoluteUrl(site, "")}#organization`;
    node.url = absoluteUrl(site, "");
  }
  if (b.legalName) node.legalName = b.legalName;
  if (model.brand.logo && /^https:\/\//i.test(model.brand.logo.src)) node.logo = model.brand.logo.src;
  const address: Record<string, unknown> = {};
  if (b.street) address.streetAddress = b.street;
  if (b.postalCode) address.postalCode = b.postalCode;
  if (b.city) address.addressLocality = b.city;
  if (Object.keys(address).length > 0) node.address = { "@type": "PostalAddress", ...address, addressCountry: b.country };
  if (b.phone) node.telephone = b.phone;
  if (b.email) node.email = b.email;
  if (b.areaServed.length > 0) node.areaServed = b.areaServed;
  if (b.sameAs.length > 0) node.sameAs = b.sameAs;
  return node;
}

function orgRef(model: SiteModel): Record<string, unknown> {
  return model.siteUrl ? { "@id": `${absoluteUrl(model.siteUrl, "")}#organization` } : { "@type": model.business.schemaType, name: model.brand.name };
}

/**
 * Baut den JSON-LD-@graph einer Seite.
 *  - WebSite + Organization/LocalBusiness: überall (nur gesetzte Felder).
 *  - BreadcrumbList: nur auf Unterseiten UND nur mit siteUrl (Schema.org verlangt absolute URLs; ohne Live-Domain wäre es ungültig).
 *  - FAQPage: nur wenn die Seite sichtbar einen faq-Block hat; Text identisch zum sichtbaren Text.
 *  - Service: nur für kind=service.
 */
export function buildJsonLd(model: SiteModel, page: SitePage): Record<string, unknown> {
  const site = model.siteUrl;
  const graph: Record<string, unknown>[] = [];

  const website: Record<string, unknown> = { "@type": "WebSite", name: model.brand.name, inLanguage: model.locale };
  if (site) {
    website["@id"] = `${absoluteUrl(site, "")}#website`;
    website.url = absoluteUrl(site, "");
    website.publisher = orgRef(model);
  }
  graph.push(website, organizationNode(model));

  if (page.slug !== "" && site) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Startseite", item: absoluteUrl(site, "") },
        { "@type": "ListItem", position: 2, name: page.navLabel, item: absoluteUrl(site, page.slug) },
      ],
    });
  }

  const faqs = faqBlocks(page);
  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.flatMap((b) =>
        b.items.map((it) => ({
          "@type": "Question",
          name: it.question,
          acceptedAnswer: { "@type": "Answer", text: it.answer },
        }))
      ),
    });
  }

  if (page.kind === "service") {
    const service: Record<string, unknown> = {
      "@type": "Service",
      name: page.h1,
      description: page.metaDescription,
      provider: orgRef(model),
    };
    if (site) service.url = absoluteUrl(site, page.slug);
    if (model.business.areaServed.length > 0) service.areaServed = model.business.areaServed;
    graph.push(service);
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

// ─── <head> ───────────────────────────────────────────────────────────────────

export function buildHeadTags(model: SiteModel, page: SitePage, opts: SeoOptions): string {
  const lines: string[] = [];
  lines.push(`<title>${escapeHtml(page.title)}</title>`);
  lines.push(`<meta name="description" content="${escapeAttr(page.metaDescription)}">`);
  lines.push(`<meta name="robots" content="${opts.preview ? "noindex,nofollow" : "index,follow"}">`);

  const canonical = opts.preview ? null : canonicalFor(model, page);
  if (canonical) lines.push(`<link rel="canonical" href="${escapeAttr(canonical)}">`);

  const image = ogImage(model, page);
  lines.push(`<meta property="og:type" content="website">`);
  lines.push(`<meta property="og:site_name" content="${escapeAttr(model.brand.name)}">`);
  lines.push(`<meta property="og:locale" content="${escapeAttr(ogLocale(model.locale))}">`);
  lines.push(`<meta property="og:title" content="${escapeAttr(page.title)}">`);
  lines.push(`<meta property="og:description" content="${escapeAttr(page.metaDescription)}">`);
  if (canonical) lines.push(`<meta property="og:url" content="${escapeAttr(canonical)}">`);
  if (image) lines.push(`<meta property="og:image" content="${escapeAttr(image)}">`);
  lines.push(`<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`);
  lines.push(`<meta name="twitter:title" content="${escapeAttr(page.title)}">`);
  lines.push(`<meta name="twitter:description" content="${escapeAttr(page.metaDescription)}">`);
  if (image) lines.push(`<meta name="twitter:image" content="${escapeAttr(image)}">`);

  lines.push(`<script type="application/ld+json">${safeJsonLd(buildJsonLd(model, page))}</script>`);
  return lines.join("\n");
}

// ─── sitemap / robots / llms ──────────────────────────────────────────────────

/**
 * sitemap.xml nur mit siteUrl und nur im Live-Build.
 * Begründung: Das Sitemap-Protokoll (sitemaps.org) verlangt vollständige, absolute URLs in <loc>; relative Pfade
 * wären ungültig. Im Preview ist die Seite noindex und gehört nicht in eine Sitemap. Ohne siteUrl liefert
 * `artifact.routes` die Routenliste. <lastmod> entfällt bewusst (Determinismus: keine Zeitstempel im Build).
 */
export function buildSitemap(model: SiteModel, preview: boolean): string | null {
  if (preview || !model.siteUrl) return null;
  const urls = model.pages
    .map((p) => `  <url><loc>${escapeXml(absoluteUrl(model.siteUrl as string, p.slug))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function buildRobots(model: SiteModel, opts: RobotsOptions): string {
  if (opts.preview) {
    return "# Vorschau: nicht für Suchmaschinen oder KI-Crawler bestimmt.\nUser-agent: *\nDisallow: /\n";
  }
  const out: string[] = [];
  out.push("# Such- und Retrieval-Bots: liefern Antworten mit Quellenlink und sind ausdrücklich erlaubt.");
  for (const bot of SEARCH_BOTS) out.push(`User-agent: ${bot}\nAllow: /\n`);
  if (opts.allowTrainingBots) {
    out.push("# Training-Bots: nicht blockiert (Option allowTrainingBots=true).");
  } else {
    out.push("# Training-Bots: blockiert (Option allowTrainingBots=false).");
    for (const bot of TRAINING_BOTS) out.push(`User-agent: ${bot}\nDisallow: /\n`);
  }
  out.push("# Alle übrigen Crawler\nUser-agent: *\nAllow: /\n");
  if (model.siteUrl) out.push(`Sitemap: ${absoluteUrl(model.siteUrl, "").replace(/\/$/, "")}/sitemap.xml`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

/** llms.txt (llmstxt.org, Markdown). Optional und experimentell, keine Rankingwirkung zugesichert. */
export function buildLlmsTxt(model: SiteModel): string {
  const b = model.business;
  const url = (p: SitePage) => (model.siteUrl ? absoluteUrl(model.siteUrl, p.slug) : routeHref("", p.slug));
  const line = (p: SitePage) => `- [${p.navLabel}](${url(p)}): ${p.metaDescription}`;
  const main = model.pages.filter((p) => p.kind !== "legal");
  const legal = model.pages.filter((p) => p.kind === "legal");
  const out: string[] = [];
  out.push(`# ${model.brand.name}`, "");
  const home = model.pages.find((p) => p.slug === "");
  const summary = model.brand.tagline || home?.metaDescription;
  if (summary) out.push(`> ${summary.replace(/\s+/g, " ")}`, "");
  out.push(
    "Hinweis: llms.txt ist ein optionales, experimentelles Format. Es ersetzt keine sichtbaren Inhalte und es wird kein Einfluss auf Rankings oder KI-Antworten zugesichert.",
    ""
  );
  out.push("## Seiten", "", ...main.map(line), "");
  const facts: string[] = [];
  const address = [b.street, [b.postalCode, b.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  if (address) facts.push(`- Anschrift: ${address}`);
  if (b.phone) facts.push(`- Telefon: ${b.phone}`);
  if (b.email) facts.push(`- E-Mail: ${b.email}`);
  if (b.areaServed.length) facts.push(`- Einsatzgebiet: ${b.areaServed.join(", ")}`);
  if (facts.length) out.push("## Kontakt", "", ...facts, "");
  if (legal.length) out.push("## Optional", "", ...legal.map(line), "");
  return out.join("\n").trimEnd() + "\n";
}
