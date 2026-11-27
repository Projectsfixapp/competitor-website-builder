import { escapeHtml } from "../escape";
import { icon } from "../icons";
import { type BlockCtx, type BlockOf, hrefAttr } from "./context";

export function renderCta(b: BlockOf<"cta">, ctx: BlockCtx): string {
  return `<section class="section cta" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container">
    <div class="cta__panel reveal">
      <div class="cta__copy">
        <h2 id="${ctx.headingId}" class="cta__title">${escapeHtml(b.heading)}</h2>
        <p class="cta__text">${escapeHtml(b.text)}</p>
      </div>
      <a class="btn btn--light" ${hrefAttr(ctx, b.cta.href)}>${escapeHtml(b.cta.label)}${icon("arrow", "icon icon--sm")}</a>
    </div>
  </div>
</section>`;
}
