import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, itemStyle, toneClass } from "./context";
import { gridClass } from "./grid";

export function renderSteps(b: BlockOf<"steps">, ctx: BlockCtx): string {
  const items = b.items
    .map(
      (it, i) => `<li class="step reveal"${itemStyle(i)}>
        <span class="step__num" aria-hidden="true">${i + 1}</span>
        <div class="step__body">
          <h3 class="step__title">${escapeHtml(it.title)}</h3>
          <p>${escapeHtml(it.text)}</p>
        </div>
      </li>`
    )
    .join("");
  return `<section class="section steps${toneClass(ctx)}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container">
    <div class="section__head reveal"><h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2></div>
    <ol class="${gridClass(b.items.length)} steps__list${b.items.length > 4 ? " steps__list--multi" : ""}" role="list">${items}</ol>
  </div>
</section>`;
}
