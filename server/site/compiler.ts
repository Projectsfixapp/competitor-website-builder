/**
 * Site-Compiler: SiteModel → SiteArtifact (statische, mehrseitige Website).
 *
 * Eigenschaften:
 *  - deterministisch: gleiche Eingabe ⇒ gleiche Bytes ⇒ gleicher buildHash (keine Zeitstempel, keine Zufallswerte),
 *  - alle Modelltexte werden escaped (escape.ts), kein Roh-HTML aus dem Modell,
 *  - harte Abbrüche (SiteCompileError) bei fehlender Evidenz, kaputten internen Links, doppelten Slugs, unsicheren Bild-URLs,
 *  - relative Pfade (siehe links.ts), funktioniert unter jedem Basis-Pfad.
 */
import { createHash } from "node:crypto";
import {
  type Block,
  type SiteArtifact,
  type SiteFile,
  type SiteModel,
  SITE_MODEL_VERSION,
  siteModelSchema,
} from "../../shared/siteModel";
import { type RenderCtx, isSafeImageSrc, pageAnchors } from "./blocks/context";
import { render404, renderDocument } from "./blocks/layout";
import { type ClaimIssue, hasErrors, validateClaims } from "./claimValidator";
import { buildTheme } from "./color";
import { buildCss } from "./css";
import { SITE_JS } from "./js";
import { resolveHref } from "./links";
import { buildHeadTags, buildLlmsTxt, buildRobots, buildSitemap } from "./seo";
import { buildStyleCss, styleColors } from "./styles";
import { GLASS_NAV_JS, hasGlassNav } from "./blocks/glassNav";

export interface CompileOptions {
  /** Vorschau-Build: noindex/nofollow, robots Disallow, keine Sitemap, Formulare deaktiviert. */
  preview?: boolean;
  /** Training-Bots (GPTBot, Google-Extended, ClaudeBot, CCBot) erlauben. Default true = nichts blockieren. */
  allowTrainingBots?: boolean;
}

export class SiteCompileError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Site-Compile abgebrochen:\n- ${issues.join("\n- ")}`);
    this.name = "SiteCompileError";
  }
}

export interface CompileReport {
  artifact: SiteArtifact;
  /** Heuristik-Warnungen des Claim Validators (nicht blockierend). */
  warnings: ClaimIssue[];
  /** Farben, die für WCAG AA angepasst wurden. */
  themeAdjustments: string[];
}

function blockImages(block: Block): string[] {
  switch (block.type) {
    case "hero":
    case "textMedia":
      return block.image ? [block.image.src] : [];
    case "scrollStory":
      return block.scenes.flatMap((s) => (s.image ? [s.image.src] : []));
    case "gallery":
      return block.images.map((i) => i.src);
    default:
      return [];
  }
}

function blockLinks(block: Block): string[] {
  switch (block.type) {
    case "hero":
      return [block.primaryCta.href, ...(block.secondaryCta ? [block.secondaryCta.href] : [])];
    case "cta":
      return [block.cta.href];
    default:
      return [];
  }
}

/** Strukturfehler, die das Rendern unsicher oder die Site kaputt machen würden. Leere Liste = ok. */
export function validateStructure(model: SiteModel): string[] {
  const errors: string[] = [];
  const slugs = model.pages.map((p) => p.slug);
  if (new Set(slugs).size !== slugs.length) errors.push("Doppelte Seiten-Slugs.");
  if (!slugs.includes("")) errors.push('Es fehlt die Startseite (slug "").');
  const evIds = model.evidence.map((e) => e.id);
  if (new Set(evIds).size !== evIds.length) errors.push("Doppelte Evidence-IDs.");

  const routes = new Set(slugs);
  for (const page of model.pages) {
    const anchors = pageAnchors(page);
    const label = page.slug === "" ? "Startseite" : `/${page.slug}`;
    page.blocks.forEach((block, i) => {
      for (const href of blockLinks(block)) {
        const r = resolveHref(href, page.slug, routes);
        if (r.kind === "invalid") errors.push(`${label}, Block ${i} (${block.type}): ungültiger oder toter Link „${href}“.`);
        else if (r.kind === "anchor" && !anchors.has(r.anchor!)) errors.push(`${label}, Block ${i} (${block.type}): Anker „${href}“ existiert auf der Seite nicht.`);
      }
      for (const src of blockImages(block)) {
        if (!isSafeImageSrc(src)) errors.push(`${label}, Block ${i} (${block.type}): unsichere oder nicht erlaubte Bildquelle.`);
      }
    });
  }
  if (model.brand.logo && !isSafeImageSrc(model.brand.logo.src)) errors.push("Logo: unsichere oder nicht erlaubte Bildquelle.");
  return errors;
}

const TYPES = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
} as const;

function file(path: string, contentType: string, content: string): SiteFile {
  return { path, contentType, content, encoding: "utf8" };
}

export function computeBuildHash(files: SiteFile[]): string {
  const h = createHash("sha256");
  for (const f of [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    h.update(`${f.path}\0${f.encoding}\0${f.content}\0`);
  }
  return h.digest("hex");
}

export function compileSiteWithReport(input: SiteModel, opts: CompileOptions = {}): CompileReport {
  const model = siteModelSchema.parse(input);
  const preview = opts.preview === true;
  const allowTrainingBots = opts.allowTrainingBots !== false;

  const issues = validateClaims(model);
  const problems = [
    ...issues.filter((i) => i.severity === "error").map((i) => `Claim: ${i.pageSlug === "" && i.blockIndex < 0 ? "business" : `/${i.pageSlug} Block ${i.blockIndex}`}: ${i.message}`),
    ...validateStructure(model),
  ];
  if (hasErrors(issues) || problems.length > 0) throw new SiteCompileError(problems);

  // D-011: Designstil. Ohne Stil identische Ausgabe wie vorher (Altbestand byte-gleich).
  const style = model.brand.style;
  const theme = buildTheme(styleColors(model.brand.colors, style));
  const css = buildCss(theme) + buildStyleCss(style);
  const routes = new Set(model.pages.map((p) => p.slug));
  const files: SiteFile[] = [];

  for (const page of model.pages) {
    const ctx: RenderCtx = { model, page, routes, preview };
    const html = renderDocument({ ctx, headTags: buildHeadTags(model, page, { preview }), themeColor: theme.bg });
    files.push(file(page.slug === "" ? "index.html" : `${page.slug}/index.html`, TYPES.html, html));
  }

  files.push(file("assets/site.css", TYPES.css, css));
  files.push(file("assets/site.js", TYPES.js, hasGlassNav(style) ? SITE_JS + GLASS_NAV_JS : SITE_JS));
  const sitemap = buildSitemap(model, preview);
  if (sitemap) files.push(file("sitemap.xml", TYPES.xml, sitemap));
  files.push(file("robots.txt", TYPES.txt, buildRobots(model, { preview, allowTrainingBots })));
  files.push(file("llms.txt", TYPES.txt, buildLlmsTxt(model)));
  files.push(file("404.html", TYPES.html, render404(model, css, model.siteUrl, theme.bg)));

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const artifact: SiteArtifact = {
    modelVersion: SITE_MODEL_VERSION,
    buildHash: computeBuildHash(files),
    files,
    routes: model.pages.map((p) => p.slug),
  };
  return { artifact, warnings: issues.filter((i) => i.severity === "warning"), themeAdjustments: theme.adjustments };
}

/** Öffentliche Hauptfunktion laut Vertrag. */
export function compileSite(model: SiteModel, opts?: CompileOptions): SiteArtifact {
  return compileSiteWithReport(model, opts).artifact;
}
