import { escapeHtml } from "../escape";
import { type BlockCtx, type BlockOf, imgHtml } from "./context";

/**
 * Scroll-Story (MASTER §8, deterministische Ebenen-Animation, kein Video/Canvas).
 *
 * Ohne JavaScript und bei prefers-reduced-motion ist das hier eine ganz normale, untereinander
 * stehende Liste aller Szenen (alle Inhalte sichtbar). Nur wenn site.js die Klasse `story--live` setzt
 * UND Bewegung erlaubt ist, wird `.story__track` hoch und `.story__sticky` per position:sticky gepinnt
 * (kein Scroll-Hijack: die Seite scrollt normal weiter). site.js schreibt Fortschritt 0..1 als --p
 * und je Szene Sichtbarkeit --sv sowie Versatz --so (vorwärts und rückwärts identisch, reine Funktion von p).
 */
export function renderScrollStory(b: BlockOf<"scrollStory">, ctx: BlockCtx): string {
  const n = b.scenes.length;
  const scenes = b.scenes
    .map((s, i) => {
      const img = imgHtml(s.image, { sizes: "(min-width: 960px) 520px, 92vw", className: "story__img" });
      return `<li class="story__scene" data-scene="${i}">
          <div class="story__text">
            <span class="story__count" aria-hidden="true">${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</span>
            <h3 class="story__title">${escapeHtml(s.title)}</h3>
            <p>${escapeHtml(s.text)}</p>
          </div>
          ${img ? `<div class="story__media"><div class="frame">${img}</div></div>` : ""}
        </li>`;
    })
    .join("");
  const dots = b.scenes.map((_, i) => `<span class="story__dot" data-dot="${i}"></span>`).join("");
  return `<section class="story" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}" data-story style="--n:${n}">
  <div class="story__track">
    <div class="story__sticky">
      <div class="container story__inner">
        <h2 id="${ctx.headingId}" class="story__heading">${escapeHtml(b.heading)}</h2>
        <ol class="story__scenes" role="list">${scenes}</ol>
        <div class="story__progress" aria-hidden="true"><span class="story__bar"></span><span class="story__dots">${dots}</span></div>
      </div>
    </div>
  </div>
</section>`;
}
