import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, itemStyle } from "./context";

/** Kennzahlen: nur mit Evidenz (Claim Validator wirft sonst vor dem Rendern). */
export function renderStats(b: BlockOf<"stats">, ctx: BlockCtx): string {
  const items = b.items
    .map(
      (it, i) => `<li class="stat reveal"${itemStyle(i)}><span class="stat__value" data-count>${escapeHtml(it.value)}</span><span class="stat__label">${escapeHtml(it.label)}</span></li>`
    )
    .join("");
  const labelled = b.heading
    ? `aria-labelledby="${ctx.headingId}"`
    : `aria-label="Kennzahlen"`;
  return `<section class="section stats ${ctx.tone === "tint" ? "stats--light" : "stats--dark"}" id="${ctx.sectionId}" ${labelled}>
  <div class="container">
    ${b.heading ? `<div class="section__head reveal"><h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2></div>` : ""}
    <ul class="stats__list" role="list">${items}</ul>
  </div>
</section>`;
}
