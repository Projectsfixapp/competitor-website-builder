import { escapeHtml } from "../escape";
import { icon } from "../icons";
import { type BlockCtx, type BlockOf, itemStyle } from "./context";

export function renderFeatures(b: BlockOf<"features">, ctx: BlockCtx): string {
  const cards = b.items
    .map(
      (it, i) => `<li class="card reveal"${itemStyle(i)}>
        <span class="card__icon">${icon(it.icon)}</span>
        <h3 class="card__title">${escapeHtml(it.title)}</h3>
        <p class="card__text">${escapeHtml(it.text)}</p>
      </li>`
    )
    .join("");
  return `<section class="section features" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container">
    <div class="section__head reveal">
      <h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2>
      ${b.intro ? `<p class="lead section__intro">${escapeHtml(b.intro)}</p>` : ""}
    </div>
    <ul class="grid grid--cards${b.items.length === 4 ? " grid--cards-2" : ""}" role="list">${cards}</ul>
  </div>
</section>`;
}
