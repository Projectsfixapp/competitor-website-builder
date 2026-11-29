import type { Block, SiteModel, SitePage } from "../../../shared/siteModel";
import { escapeAttr } from "../escape";
import { resolveHref } from "../links";

export type ImageValue = { src: string; alt: string; width: number | null; height: number | null };

export interface RenderCtx {
  model: SiteModel;
  page: SitePage;
  routes: ReadonlySet<string>;
  preview: boolean;
}

export interface BlockCtx extends RenderCtx {
  /** Position des Blocks auf der Seite. */
  index: number;
  /** id der <section>. */
  sectionId: string;
  /** id der Überschrift (für aria-labelledby). */
  headingId: string;
  /** Block ist der erste Block der Seite und ein Hero → liefert die einzige H1. */
  isLeadingHero: boolean;
  /** Hintergrundton des Abschnitts für den Rhythmus hell/getönt (dunkle Blöcke bringen ihren eigenen mit). */
  tone: "plain" | "tint";
}

export type BlockOf<T extends Block["type"]> = Extract<Block, { type: T }>;

/** Anker-IDs, die auf einer Seite existieren (für #-Links). */
export function sectionIdFor(page: SitePage, index: number): string {
  const block = page.blocks[index];
  if (block.type === "contact" && page.blocks.findIndex((b) => b.type === "contact") === index) return "kontakt";
  return `abschnitt-${index + 1}`;
}

export function pageAnchors(page: SitePage): Set<string> {
  const ids = new Set<string>(["inhalt"]);
  page.blocks.forEach((_, i) => ids.add(sectionIdFor(page, i)));
  return ids;
}

const IMAGE_SRC = /^(https:\/\/|http:\/\/localhost|data:image\/(png|jpe?g|webp|gif|avif|svg\+xml)[;,])/i;

export function isSafeImageSrc(src: string): boolean {
  return IMAGE_SRC.test(src.trim());
}

/** `href="…"` plus rel für externe Ziele. Ungültiges wird zu "#" (nie unsicher), die Validierung meldet es vorher. */
export function hrefAttr(ctx: RenderCtx, raw: string): string {
  const r = resolveHref(raw, ctx.page.slug, ctx.routes);
  if (r.kind === "invalid") return `href="#"`;
  if (r.kind === "external" && /^https?:/i.test(r.href)) return `href="${escapeAttr(r.href)}" rel="noopener"`;
  return `href="${escapeAttr(r.href)}"`;
}

export interface ImgOptions {
  eager?: boolean;
  sizes?: string;
  className?: string;
}

/** `<img>` mit width/height (gegen CLS), lazy per Default. Leerer String bei unsicherer Quelle. */
export function imgHtml(image: ImageValue | undefined, opts: ImgOptions = {}): string {
  if (!image || !isSafeImageSrc(image.src)) return "";
  const dims = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : "";
  const cls = opts.className ? ` class="${escapeAttr(opts.className)}"` : "";
  const loading = opts.eager ? ` loading="eager" fetchpriority="high"` : ` loading="lazy"`;
  const sizes = opts.sizes ? ` sizes="${escapeAttr(opts.sizes)}"` : "";
  return `<img${cls} src="${escapeAttr(image.src.trim())}" alt="${escapeAttr(image.alt)}"${dims}${sizes}${loading} decoding="async">`;
}

export function toneClass(ctx: Pick<BlockCtx, "tone">): string {
  return ctx.tone === "tint" ? " tinted" : "";
}

export function itemStyle(i: number): string {
  return ` style="--i:${i}"`;
}
