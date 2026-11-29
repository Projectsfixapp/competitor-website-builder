import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, type ImageValue, imgHtml, isSafeImageSrc } from "./context";

/**
 * Bildstrecke aus den eigenen Bildern des Kunden. Ohne JS: horizontal scrollbarer Streifen (Scroll-Snap).
 * Mit JS und erlaubter Bewegung: der Streifen driftet mit dem Scrollen seitlich, Bilder bewegen sich leicht versetzt.
 */
export function renderGalleryHtml(images: ImageValue[], id: string, headingId: string, heading?: string): string {
  const figs = images
    .filter((i) => isSafeImageSrc(i.src))
    .map((i, k) => {
      const img = imgHtml(i, { sizes: "(min-width: 960px) 30vw, 70vw", className: "gallery__img" });
      return `<li class="gallery__item gallery__item--${k % 3}">${img}</li>`;
    })
    .join("");
  return `<section class="gallery" id="${id}" aria-labelledby="${headingId}" data-gallery>
  <h2 id="${headingId}" class="${heading ? "gallery__heading container" : "visually-hidden"}">${escapeHtml(heading ?? "Bildergalerie")}</h2>
  <div class="gallery__viewport"><ul class="gallery__track" role="list" data-gallery-track>${figs}</ul></div>
</section>`;
}

export function renderGallery(b: BlockOf<"gallery">, ctx: BlockCtx): string {
  return renderGalleryHtml(b.images, ctx.sectionId, ctx.headingId, b.heading);
}
