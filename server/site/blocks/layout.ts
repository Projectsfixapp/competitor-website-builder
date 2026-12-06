import type { SiteModel, SitePage } from "../../../shared/siteModel";
import { escapeAttr, escapeHtml } from "../escape";
import { icon } from "../icons";
import { assetHref, routeHref } from "../links";
import { detectMotif, motifSvg } from "../motif";
import { contactRows, telHref } from "./contact";
import { hasGlassNav, renderGlassNav } from "./glassNav";
import { type RenderCtx, imgHtml } from "./context";
import { hasLeadingHero, renderBlocks } from "./index";

function brandHtml(model: SiteModel, fromSlug: string): string {
  const logo = imgHtml(model.brand.logo ?? undefined, { eager: true, className: "brand__logo" });
  const initial = escapeHtml(Array.from(model.brand.name.trim())[0]?.toUpperCase() ?? "");
  const mark = logo || `<span class="brand__mark" aria-hidden="true">${initial}</span>`;
  const name = logo && model.brand.logo?.alt ? "" : `<span class="brand__name">${escapeHtml(model.brand.name)}</span>`;
  return `<a class="brand" href="${escapeAttr(routeHref(fromSlug, ""))}" aria-label="${escapeAttr(model.brand.name)} – zur Startseite">${mark}${name}</a>`;
}

export function navPages(model: SiteModel): SitePage[] {
  return model.pages.filter((p) => p.kind !== "legal" && p.kind !== "contact");
}

export function renderHeader(ctx: RenderCtx): string {
  const { model, page } = ctx;
  if (hasGlassNav(model.brand.style)) return renderGlassNav(ctx);
  const items = navPages(model)
    .map((p) => {
      const current = p.slug === page.slug ? ` aria-current="page"` : "";
      return `<li><a class="nav__link" href="${escapeAttr(routeHref(page.slug, p.slug))}"${current}>${escapeHtml(p.navLabel)}</a></li>`;
    })
    .join("");
  const contact = model.pages.find((p) => p.kind === "contact");
  const cta = contact
    ? `<a class="btn btn--primary btn--sm nav__cta" href="${escapeAttr(routeHref(page.slug, contact.slug))}"${contact.slug === page.slug ? ' aria-current="page"' : ""}>${escapeHtml(contact.navLabel)}</a>`
    : "";
  return `<header class="site-header" data-header>
  <div class="container header__bar">
    ${brandHtml(model, page.slug)}
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" data-nav-toggle>
      <span class="visually-hidden">Menü</span><span class="nav-toggle__bars" aria-hidden="true"></span>
    </button>
    <nav id="site-nav" class="nav" aria-label="Hauptnavigation" data-nav>
      <ul class="nav__list" role="list">${items}</ul>
      ${cta}
    </nav>
  </div>
</header>`;
}

export function renderFooter(ctx: RenderCtx): string {
  const { model, page } = ctx;
  const nav = [...navPages(model), ...model.pages.filter((p) => p.kind === "contact")]
    .map((p) => `<li><a href="${escapeAttr(routeHref(page.slug, p.slug))}">${escapeHtml(p.navLabel)}</a></li>`)
    .join("");
  const legal = model.pages
    .filter((p) => p.kind === "legal")
    .map((p) => `<li><a href="${escapeAttr(routeHref(page.slug, p.slug))}">${escapeHtml(p.navLabel)}</a></li>`)
    .join("");
  const contact = contactRows(model);
  const footerLogo = imgHtml(model.brand.logo ?? undefined, { className: "footer__logoimg" });
  return `<footer class="site-footer">
  <div class="container footer__grid">
    <div class="footer__brand">
      ${footerLogo ? `<span class="footer__logo">${footerLogo}</span>` : ""}
      <p class="footer__name">${escapeHtml(model.brand.name)}</p>
      ${model.brand.tagline ? `<p class="footer__tag">${escapeHtml(model.brand.tagline)}</p>` : ""}
    </div>
    <nav class="footer__col" aria-label="Seiten"><h2 class="footer__h">Seiten</h2><ul role="list">${nav}</ul></nav>
    ${contact ? `<div class="footer__col"><h2 class="footer__h">Kontakt</h2>${contact}</div>` : ""}
    ${legal ? `<nav class="footer__col" aria-label="Rechtliches"><h2 class="footer__h">Rechtliches</h2><ul role="list">${legal}</ul></nav>` : ""}
  </div>
  <div class="container footer__bottom"><p>© ${escapeHtml(model.brand.name)}</p></div>
</footer>`;
}

export function renderBreadcrumb(ctx: RenderCtx): string {
  const { page } = ctx;
  if (page.slug === "") return "";
  return `<nav class="breadcrumb" aria-label="Brotkrumen"><div class="container"><ol role="list">
    <li><a href="${escapeAttr(routeHref(page.slug, ""))}">Startseite</a></li>
    <li aria-current="page">${escapeHtml(page.navLabel)}</li>
  </ol></div></nav>`;
}

function renderPageHead(ctx: RenderCtx): string {
  const { page } = ctx;
  return `<header class="page-head"><div class="container"><h1 class="page-head__title">${escapeHtml(page.h1)}</h1><p class="lead page-head__lead">${escapeHtml(page.metaDescription)}</p></div></header>`;
}

export interface DocumentParts {
  ctx: RenderCtx;
  /** Fertige <head>-Tags aus seo.ts (Title, Meta, OG, JSON-LD). */
  headTags: string;
  themeColor: string;
}

/** Komplettes HTML-Dokument einer Seite. */
export function renderDocument({ ctx, headTags, themeColor }: DocumentParts): string {
  const { model, page } = ctx;
  const css = assetHref(page.slug, "assets/site.css");
  const js = assetHref(page.slug, "assets/site.js");
  const lead = hasLeadingHero(page);
  const motif = detectMotif(model);
  return `<!doctype html>
<html lang="${escapeAttr(model.locale)}" data-motif="${motif}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${escapeAttr(themeColor)}">
<script>document.documentElement.classList.add("js")</script>
${headTags}
<link rel="stylesheet" href="${escapeAttr(css)}">
<script src="${escapeAttr(js)}" defer></script>
</head>
<body>
<a class="skip-link" href="#inhalt">Zum Inhalt springen</a>
<div class="progress" aria-hidden="true" data-progress></div>
<div class="bgfx" aria-hidden="true" data-bgfx>${motifSvg(motif, "bg", model.brand.name)}</div>
${renderHeader(ctx)}
<main id="inhalt" tabindex="-1">
${renderBreadcrumb(ctx)}
${lead ? "" : renderPageHead(ctx)}
${renderBlocks(ctx)}
</main>
${renderFooter(ctx)}
</body>
</html>
`;
}

export function render404(model: SiteModel, css: string, siteUrl: string | null, themeColor: string): string {
  const base = siteUrl ? siteUrl.replace(/\/+$/, "") : null;
  const link = (route: string) => (base ? (route === "" ? `${base}/` : `${base}/${route}/`) : routeHref("", route));
  const items = [...navPages(model), ...model.pages.filter((p) => p.kind === "contact")]
    .map((p) => `<li><a href="${escapeAttr(link(p.slug))}">${escapeHtml(p.navLabel)}</a></li>`)
    .join("");
  return `<!doctype html>
<html lang="${escapeAttr(model.locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${escapeAttr(themeColor)}">
<meta name="robots" content="noindex,nofollow">
<title>Seite nicht gefunden – ${escapeHtml(model.brand.name)}</title>
<style>${css}</style>
</head>
<body>
<header class="site-header"><div class="container header__bar"><a class="brand" href="${escapeAttr(link(""))}"><span class="brand__mark" aria-hidden="true">${escapeHtml(Array.from(model.brand.name.trim())[0]?.toUpperCase() ?? "")}</span><span class="brand__name">${escapeHtml(model.brand.name)}</span></a></div></header>
<main id="inhalt" tabindex="-1">
<section class="page-head notfound"><div class="container">
<p class="eyebrow">Fehler 404</p>
<h1 class="page-head__title">Diese Seite gibt es nicht</h1>
<p class="lead page-head__lead">Der Link ist veraltet oder wurde falsch eingegeben. Hier geht es zu den wichtigsten Seiten:</p>
<ul class="notfound__list" role="list">${items}</ul>
<p><a class="btn btn--primary" href="${escapeAttr(link(""))}">Zur Startseite${icon("arrow", "icon icon--sm")}</a></p>
</div></section>
</main>
</body>
</html>
`;
}

export { telHref };
