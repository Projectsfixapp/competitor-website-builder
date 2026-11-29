import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, imgHtml, toneClass } from "./context";

export function renderTextMedia(b: BlockOf<"textMedia">, ctx: BlockCtx): string {
  const image = imgHtml(b.image, { sizes: "(min-width: 960px) 520px, 92vw", className: "tm__img" });
  // Der erste Absatz bleibt unverändert und steht zuerst (answer-first); er wird nur typografisch hervorgehoben.
  const paragraphs = b.paragraphs
    .map((p, i) => `<p${i === 0 ? ' class="lead"' : ""}>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<section class="section tm${toneClass(ctx)}${b.reverse ? " tm--reverse" : ""}${image ? "" : " tm--text"}" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container tm__grid">
    <div class="tm__copy reveal">
      <h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2>
      <div class="prose">${paragraphs}</div>
    </div>
    ${image ? `<div class="tm__media reveal" style="--i:1"><div class="frame" data-parallax="0.05">${image}</div></div>` : ""}
  </div>
</section>`;
}
