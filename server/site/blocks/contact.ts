import { escapeAttr, escapeHtml, paragraphsHtml } from "../escape";
import { icon } from "../icons";
import type { BlockCtx, BlockOf } from "./context";

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Kontaktzeilen nur aus tatsächlich gesetzten business-Feldern (Evidenz prüft der Claim Validator). */
export function contactRows(model: BlockCtx["model"]): string {
  const b = model.business;
  const rows: string[] = [];
  const addressParts = [b.street, [b.postalCode, b.city].filter(Boolean).join(" ")].filter(Boolean);
  if (addressParts.length) {
    rows.push(
      `<li>${icon("pin")}<div><span class="contact__label">Anschrift</span><address>${addressParts.map((p) => escapeHtml(p)).join("<br>")}</address></div></li>`
    );
  }
  if (b.phone) {
    rows.push(
      `<li>${icon("phone")}<div><span class="contact__label">Telefon</span><a href="${escapeAttr(telHref(b.phone))}">${escapeHtml(b.phone)}</a></div></li>`
    );
  }
  if (b.email) {
    rows.push(
      `<li>${icon("mail")}<div><span class="contact__label">E-Mail</span><a href="mailto:${escapeAttr(b.email)}">${escapeHtml(b.email)}</a></div></li>`
    );
  }
  return rows.length ? `<ul class="contact__list" role="list">${rows.join("")}</ul>` : "";
}

/**
 * Das Modell kennt keinen Formular-Endpunkt. Eine Attrappe wäre eine funktionslose Zusage (MASTER §7.1), deshalb:
 *  - Preview: Formular sichtbar, aber vollständig deaktiviert, mit ehrlichem Hinweis.
 *  - Live mit E-Mail-Adresse: Formular sendet über das Mail-Programm des Besuchers (mailto), mit Hinweis.
 *  - Live ohne E-Mail-Adresse: kein Formular.
 */
function formHtml(b: BlockOf<"contact">, ctx: BlockCtx): string {
  if (!b.showForm) return "";
  const email = ctx.model.business.email;
  if (!ctx.preview && !email) return "";
  const disabled = ctx.preview ? " disabled" : "";
  const action = !ctx.preview && email ? ` action="mailto:${escapeAttr(email)}" method="post" enctype="text/plain"` : ` action="#"`;
  const note = ctx.preview
    ? "Vorschau: Das Formular ist hier deaktiviert und wird erst mit der veröffentlichten Website aktiv."
    : "Beim Absenden öffnet sich Ihr E-Mail-Programm mit Ihrer Nachricht.";
  const idp = `f${ctx.index}`;
  return `<form class="form"${action} aria-labelledby="${ctx.headingId}">
      <fieldset${disabled}>
        <legend class="visually-hidden">Nachricht senden</legend>
        <div class="field"><label for="${idp}-name">Name</label><input id="${idp}-name" name="name" type="text" autocomplete="name" required></div>
        <div class="field"><label for="${idp}-mail">E-Mail</label><input id="${idp}-mail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="${idp}-msg">Ihre Nachricht</label><textarea id="${idp}-msg" name="message" rows="5" required></textarea></div>
        <button class="btn btn--primary" type="submit">Nachricht senden</button>
        <p class="form__note">${escapeHtml(note)}</p>
      </fieldset>
    </form>`;
}

export function renderContact(b: BlockOf<"contact">, ctx: BlockCtx): string {
  const form = formHtml(b, ctx);
  return `<section class="section contact tinted" id="${ctx.sectionId}" aria-labelledby="${ctx.headingId}">
  <div class="container contact__grid${form ? "" : " contact__grid--single"}">
    <div class="contact__info reveal">
      <h2 id="${ctx.headingId}" class="section__title">${escapeHtml(b.heading)}</h2>
      ${b.text ? `<div class="prose">${paragraphsHtml(b.text, "lead")}</div>` : ""}
      ${contactRows(ctx.model)}
    </div>
    ${form ? `<div class="contact__form reveal" style="--i:1">${form}</div>` : ""}
  </div>
</section>`;
}
