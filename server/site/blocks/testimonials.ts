import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, itemStyle } from "./context";

/** Kundenstimmen: nur mit Evidenz (Claim Validator). */
export function renderTestimonials(b: BlockOf<"testimonials">, ctx: BlockCtx): string {
  const items = b.items
    .map(
      (it, i) => `<li class="quote reveal"${itemStyle(i)}>
        <figure>
          <blockquote><p>${escapeHtml(it.quote)}</p></blockquote>
          <figcaption>${escapeHtml(it.author)}</figcaption>
        </figure>
      </li>`
    )
    .join("");
  return `<section class="section testimonials tinted" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container">
    <div class="section__head reveal"><h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2></div>
    <ul class="grid grid--quotes" role="list">${items}</ul>
  </div>
</section>`;
}
