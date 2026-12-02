import { escapeHtml } from "../escape";
import { icon } from "../icons";
import { detectMotif, motifSvg } from "../motif";
import { type BlockCtx, type BlockOf, hrefAttr, imgHtml } from "./context";

/**
 * Überschrift Wort für Wort für die Einblend-Animation. Der Text bleibt 1:1 (Wörter mit normalen Leerzeichen
 * verbunden), Suchmaschinen und Screenreader lesen dieselbe Überschrift. Jedes Wort wird einzeln escaped.
 */
export function splitWords(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((w, i) => `<span class="w"><span class="w__i" style="--w:${Math.min(i, 12)}">${escapeHtml(w)}</span></span>`)
    .join(" ");
}

function motifLayer(ctx: BlockCtx): string {
  return `<div class="hero__motif" aria-hidden="true" data-motif-layer>${motifSvg(detectMotif(ctx.model), "hero", ctx.model.brand.name)}</div>`;
}

/** Hero-Varianten: Startseite „immersiv" (vollflächiges Bild oder Markenverlauf), Unterseiten „split". */
export type HeroVariant = "immersive" | "split";

export function heroVariant(ctx: Pick<BlockCtx, "page" | "isLeadingHero">): HeroVariant {
  return ctx.isLeadingHero && ctx.page.slug === "" ? "immersive" : "split";
}

/** Typografische Begrenzung für lange H1 (kein 5-Zeiler): Klasse je Zeichenzahl. */
export function headingLengthClass(text: string): string {
  const n = Array.from(text).length;
  return n > 80 ? " hero--xlong" : n > 52 ? " hero--long" : "";
}

export function renderHero(b: BlockOf<"hero">, ctx: BlockCtx): string {
  const tag = ctx.isLeadingHero ? "h1" : "h2";
  const variant = heroVariant(ctx);
  const long = headingLengthClass(b.heading);
  const secondary = (cls: string) =>
    b.secondaryCta ? `<a class="btn ${cls}" ${hrefAttr(ctx, b.secondaryCta.href)}>${escapeHtml(b.secondaryCta.label)}</a>` : "";

  if (variant === "immersive") {
    const bg = imgHtml(b.image, { eager: ctx.isLeadingHero, sizes: "100vw", className: "hero__bgimg" });
    return `<section class="hero hero--immersive${bg ? " hero--img" : " hero--plain"}${long}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}" data-hero>
  ${bg ? `<div class="hero__bg" data-parallax="0.12">${bg}</div>` : `<div class="hero__bg hero__bg--brand" aria-hidden="true"></div>`}
  <div class="hero__shade" aria-hidden="true"></div>
  ${motifLayer(ctx)}
  <div class="hero__glow" aria-hidden="true"></div>
  <div class="container hero__inner">
    <div class="hero__copy">
      ${b.eyebrow ? `<p class="eyebrow hero__eyebrow">${escapeHtml(b.eyebrow)}</p>` : ""}
      <${tag} id="${ctx.headingId}" class="hero__title">${splitWords(b.heading)}</${tag}>
      <p class="hero__lead">${escapeHtml(b.subheading)}</p>
      <div class="hero__actions">
        <a class="btn btn--accent" ${hrefAttr(ctx, b.primaryCta.href)}>${escapeHtml(b.primaryCta.label)}${icon("arrow", "icon icon--sm")}</a>
        ${secondary("btn--outline-light")}
      </div>
    </div>
  </div>
  <span class="hero__cue" aria-hidden="true"><span class="hero__cue-dot"></span></span>
</section>`;
  }

  const image = imgHtml(b.image, { eager: ctx.isLeadingHero, sizes: "(min-width: 960px) 540px, 92vw", className: "hero__img" });
  return `<section class="hero hero--split${image ? " hero--media" : ""}${long}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}" data-hero>
  ${motifLayer(ctx)}
  <div class="hero__glow" aria-hidden="true"></div>
  <div class="container hero__grid">
    <div class="hero__copy">
      ${b.eyebrow ? `<p class="eyebrow hero__eyebrow">${escapeHtml(b.eyebrow)}</p>` : ""}
      <${tag} id="${ctx.headingId}" class="hero__title">${splitWords(b.heading)}</${tag}>
      <p class="lead hero__lead">${escapeHtml(b.subheading)}</p>
      <div class="hero__actions">
        <a class="btn btn--primary" ${hrefAttr(ctx, b.primaryCta.href)}>${escapeHtml(b.primaryCta.label)}${icon("arrow", "icon icon--sm")}</a>
        ${secondary("btn--ghost")}
      </div>
    </div>
    ${image ? `<div class="hero__media"><div class="hero__frame" data-parallax="0.06">${image}</div></div>` : ""}
  </div>
</section>`;
}
