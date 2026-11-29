import { escapeHtml, paragraphsHtml } from "../escape";
import { type BlockCtx, type BlockOf, toneClass } from "./context";

/**
 * FAQ als natives <details>/<summary>: funktioniert ohne JavaScript, Tastatur und Screenreader inklusive.
 * Der sichtbare Text (Frage + Antwort) ist identisch mit dem FAQPage-JSON-LD (siehe seo.ts).
 */
export function renderFaq(b: BlockOf<"faq">, ctx: BlockCtx): string {
  const items = b.items
    .map(
      (it) => `<details class="faq__item">
        <summary class="faq__summary"><h3 class="faq__q">${escapeHtml(it.question)}</h3><span class="faq__chev" aria-hidden="true"></span></summary>
        <div class="faq__a">${paragraphsHtml(it.answer)}</div>
      </details>`
    )
    .join("");
  return `<section class="section faq${toneClass(ctx)}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container container--narrow">
    <div class="section__head reveal"><h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2></div>
    <div class="faq__list reveal">${items}</div>
  </div>
</section>`;
}
