import { escapeHtml } from "../escape";
import { icon } from "../icons";
import { type BlockCtx, type BlockOf, hrefAttr, imgHtml } from "./context";

export function renderHero(b: BlockOf<"hero">, ctx: BlockCtx): string {
  const tag = ctx.isLeadingHero ? "h1" : "h2";
  const image = imgHtml(b.image, { eager: ctx.isLeadingHero, sizes: "(min-width: 960px) 540px, 92vw", className: "hero__img" });
  const secondary = b.secondaryCta
    ? `<a class="btn btn--ghost" ${hrefAttr(ctx, b.secondaryCta.href)}>${escapeHtml(b.secondaryCta.label)}</a>`
    : "";
  return `<section class="hero${image ? " hero--media" : ""}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container hero__grid">
    <div class="hero__copy">
      ${b.eyebrow ? `<p class="eyebrow hero__eyebrow">${escapeHtml(b.eyebrow)}</p>` : ""}
      <${tag} id="${ctx.headingId}" class="hero__title">${escapeHtml(b.heading)}</${tag}>
      <p class="lead hero__lead">${escapeHtml(b.subheading)}</p>
      <div class="hero__actions">
        <a class="btn btn--primary" ${hrefAttr(ctx, b.primaryCta.href)}>${escapeHtml(b.primaryCta.label)}${icon("arrow", "icon icon--sm")}</a>
        ${secondary}
      </div>
    </div>
    ${image ? `<div class="hero__media"><div class="hero__frame">${image}</div></div>` : ""}
  </div>
</section>`;
}
