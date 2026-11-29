import { escapeHtml } from "../escape";
import { icon } from "../icons";
import { type BlockCtx, type BlockOf, itemStyle, toneClass } from "./context";
import { gridClass } from "./grid";

export function renderFeatures(b: BlockOf<"features">, ctx: BlockCtx): string {
  const cards = b.items
    .map(
      (it, i) => `<li class="card reveal"${itemStyle(i)}>
        <span class="card__top"><span class="card__icon">${icon(it.icon)}</span><span class="card__no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span></span>
        <h3 class="card__title">${escapeHtml(it.title)}</h3>
        <p class="card__text">${escapeHtml(it.text)}</p>
      </li>`
    )
    .join("");
  return `<section class="section features${toneClass(ctx)}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container">
    <div class="section__head reveal">
      <h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2>
      ${b.intro ? `<p class="lead section__intro">${escapeHtml(b.intro)}</p>` : ""}
    </div>
    <ul class="${gridClass(b.items.length)} grid--cards" role="list">${cards}</ul>
  </div>
</section>`;
}
