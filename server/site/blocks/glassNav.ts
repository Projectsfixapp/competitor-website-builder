/**
 * Glas-Leiste (D-016): Navigation der Glas-Stile "glass" und "glass-extreme" nach Dennis' Vorlage vom 06.12.2026
 * (Bildschirmaufnahme "Clevr AI"-Seitenleiste).
 *
 *  - Desktop (>= 1180 px): schwebende Mattglas-Leiste links, eingeklappt nur Symbole (Tooltip beim Zeigen),
 *    aufgeklappt mit Beschriftung, Abschnitten und aufklappbaren Gruppen (Leistungen, Ratgeber).
 *  - Eine helle Glas-Pille liegt auf der aktuellen Seite und gleitet unter Maus/Fokus mit.
 *  - "Kontakt" verwandelt die Leiste in ein Kontakt-Fenster (Telefon, E-Mail, Anschrift), "Zurück" wieder zurück.
 *  - Mobil (< 1180 px): Kopfzeile mit Menüknopf, dieselbe Leiste fährt als Schublade von links herein.
 *  - Ohne JS: Leiste bleibt bedienbar (Links), mobil als statische Liste; das Kontakt-Fenster steht darunter.
 *  - Nichts erfunden: keine Suche, kein Nachtmodus, keine Zähler außer der echten Anzahl Unterseiten.
 *
 * Andere Stile bekommen weder Markup noch CSS noch JS hiervon (Altbestand baut byte-gleich).
 */
import type { DesignStyleId } from "../../../shared/designStyles";
import type { SitePage } from "../../../shared/siteModel";
import { escapeAttr, escapeHtml } from "../escape";
import { icon } from "../icons";
import { routeHref } from "../links";
import { contactRows, telHref } from "./contact";
import { type RenderCtx, imgHtml } from "./context";

export function hasGlassNav(style: DesignStyleId | undefined): boolean {
  return style === "glass" || style === "glass-extreme";
}

const CHEVRON = `<svg class="icon icon--sm" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m10 6 6 6-6 6"/></svg>`;

const KIND_ICON: Record<SitePage["kind"], string> = {
  home: "home",
  service: "sparkle",
  about: "users",
  guide: "document",
  faq: "lightbulb",
  contact: "mail",
  legal: "document",
};

function item(ctx: RenderCtx, p: SitePage, ico: string, extra = ""): string {
  const current = p.slug === ctx.page.slug ? ` aria-current="page"` : "";
  return `<a class="gnav__item" href="${escapeAttr(routeHref(ctx.page.slug, p.slug))}"${current}><span class="gnav__ico">${icon(ico)}</span><span class="gnav__txt">${escapeHtml(p.navLabel)}</span>${extra}</a>`;
}

function group(ctx: RenderCtx, id: string, label: string, ico: string, pages: SitePage[]): string {
  const open = pages.some((p) => p.slug === ctx.page.slug);
  const sub = pages
    .map((p, i) => {
      const current = p.slug === ctx.page.slug ? ` aria-current="page"` : "";
      return `<li><a class="gnav__item gnav__item--sub" href="${escapeAttr(routeHref(ctx.page.slug, p.slug))}"${current}><span class="gnav__dot" style="--d:${i % 3}" aria-hidden="true"></span><span class="gnav__txt">${escapeHtml(p.navLabel)}</span></a></li>`;
    })
    .join("");
  return `<li class="gnav__grp" data-open="${open ? "1" : "0"}"><button class="gnav__item" type="button" aria-expanded="${open ? "true" : "false"}" aria-controls="${id}" data-gnav-grp><span class="gnav__ico">${icon(ico)}</span><span class="gnav__txt">${escapeHtml(label)}</span><span class="gnav__badge" aria-label="${pages.length} Seiten">${pages.length}</span><span class="gnav__caret" aria-hidden="true">${CHEVRON}</span></button><ul class="gnav__sub" id="${id}" role="list">${sub}</ul></li>`;
}

function mainItems(ctx: RenderCtx): string {
  const pages = ctx.model.pages.filter((p) => p.kind !== "legal" && p.kind !== "contact");
  const services = pages.filter((p) => p.kind === "service");
  const guides = pages.filter((p) => p.kind === "guide");
  const out: string[] = [];
  let servicesDone = false;
  let guidesDone = false;
  for (const p of pages) {
    if (p.kind === "service" && services.length > 1) {
      if (!servicesDone) out.push(group(ctx, "gnav-leistungen", "Leistungen", "sparkle", services));
      servicesDone = true;
    } else if (p.kind === "guide" && guides.length > 1) {
      if (!guidesDone) out.push(group(ctx, "gnav-ratgeber", "Ratgeber", "document", guides));
      guidesDone = true;
    } else {
      out.push(`<li>${item(ctx, p, KIND_ICON[p.kind])}</li>`);
    }
  }
  return out.join("");
}

function ctaHtml(ctx: RenderCtx, contact: SitePage | undefined): string {
  const b = ctx.model.business;
  const [href, ico, title, sub] = b.phone
    ? [telHref(b.phone), "phone", "Jetzt anrufen", b.phone]
    : b.email
      ? [`mailto:${b.email}`, "mail", "E-Mail schreiben", b.email]
      : contact
        ? [routeHref(ctx.page.slug, contact.slug), "mail", contact.navLabel, "Anfrage senden"]
        : [null, "", "", ""];
  if (!href) return "";
  return `<div class="gnav__foot"><a class="gnav__cta" href="${escapeAttr(href)}"><span class="gnav__ava">${icon(ico)}</span><span class="gnav__txt"><b>${escapeHtml(title)}</b><small>${escapeHtml(sub)}</small></span></a></div>`;
}

/** Kopfzeile (mobil) + Glas-Leiste. Ersetzt für die Glas-Stile die normale Kopfzeile. */
export function renderGlassNav(ctx: RenderCtx): string {
  const { model, page } = ctx;
  const home = routeHref(page.slug, "");
  const initial = escapeHtml(Array.from(model.brand.name.trim())[0]?.toUpperCase() ?? "");
  const logo = imgHtml(model.brand.logo ?? undefined, { eager: true, className: "gnav__logo" });
  const nameHtml = logo || `<b>${escapeHtml(model.brand.name)}</b>`;
  const tagline = model.brand.tagline ? `<small>${escapeHtml(model.brand.tagline)}</small>` : "";
  const contact = model.pages.find((p) => p.kind === "contact");
  const rows = contactRows(model);

  // "Kontakt" verwandelt die Leiste (mit JS); ohne JS führt der Link zur Kontaktseite bzw. zum Kontakt-Fenster.
  let contactItem = "";
  if (rows) {
    const href = contact ? routeHref(page.slug, contact.slug) : "#gnav-kontakt";
    const current = contact && contact.slug === page.slug ? ` aria-current="page"` : "";
    contactItem = `<li><a class="gnav__item" href="${escapeAttr(href)}"${current} data-gnav-go aria-controls="gnav-kontakt"><span class="gnav__ico">${icon("mail")}</span><span class="gnav__txt">${escapeHtml(contact?.navLabel ?? "Kontakt")}</span><span class="gnav__caret" aria-hidden="true">${CHEVRON}</span></a></li>`;
  } else if (contact) {
    contactItem = `<li>${item(ctx, contact, "mail")}</li>`;
  }

  const contactView = rows
    ? `<div class="gnav__view gnav__view--kontakt" id="gnav-kontakt" data-gnav-view="kontakt" aria-hidden="true" inert>
      <div class="gnav__head"><button class="gnav__back" type="button" data-gnav-back aria-label="Zurück zur Navigation">${CHEVRON}</button><span class="gnav__name"><b>${escapeHtml(contact?.navLabel ?? "Kontakt")}</b><small>${escapeHtml(model.brand.name)}</small></span></div>
      <div class="gnav__rows">${rows}</div>
      ${contact ? `<a class="btn btn--primary gnav__more" href="${escapeAttr(routeHref(page.slug, contact.slug))}">Zur Kontaktseite${icon("arrow", "icon icon--sm")}</a>` : ""}
    </div>`
    : "";

  return `<header class="site-header gnav-top" data-header>
  <div class="container header__bar">
    <a class="brand" href="${escapeAttr(home)}" aria-label="${escapeAttr(model.brand.name)} – zur Startseite">${logo ? imgHtml(model.brand.logo ?? undefined, { eager: true, className: "brand__logo" }) : `<span class="brand__mark" aria-hidden="true">${initial}</span><span class="brand__name">${escapeHtml(model.brand.name)}</span>`}</a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="gnav" data-gnav-open>
      <span class="visually-hidden">Menü</span><span class="nav-toggle__bars" aria-hidden="true"></span>
    </button>
  </div>
</header>
<aside class="gnav" id="gnav" data-gnav data-state="rail" data-view="main" aria-label="Seitennavigation">
  <div class="gnav__glass">
    <div class="gnav__view gnav__view--main" data-gnav-view="main">
      <div class="gnav__head">
        <a class="gnav__brand" href="${escapeAttr(home)}" aria-label="${escapeAttr(model.brand.name)} – zur Startseite"><span class="gnav__mark" aria-hidden="true">${initial}</span><span class="gnav__name">${nameHtml}${tagline}</span></a>
        <button class="gnav__toggle" type="button" aria-expanded="false" aria-controls="gnav" data-gnav-toggle><span class="visually-hidden">Navigation auf- oder zuklappen</span>${CHEVRON}<span class="gnav__tip" aria-hidden="true">Aufklappen</span></button>
      </div>
      <nav class="gnav__nav" aria-label="Hauptnavigation">
        <span class="gnav__pill" aria-hidden="true"></span>
        <p class="gnav__label">Seiten</p>
        <ul class="gnav__list" role="list">${mainItems(ctx)}</ul>
        ${contactItem ? `<p class="gnav__label">Direkt</p><ul class="gnav__list" role="list">${contactItem}</ul>` : ""}
      </nav>
      ${ctaHtml(ctx, contact)}
    </div>
    ${contactView}
  </div>
</aside>
<div class="gnav__scrim" aria-hidden="true"></div>`;
}

/** CSS der Glas-Leiste; Farben über --gn-* (je Glas-Stil gesetzt), sonst nur Theme-Variablen. */
export const GLASS_NAV_CSS = `
/* Glas-Leiste (D-016) */
.gnav{--gn-w:76px;--gn-open:292px;position:fixed;z-index:120;top:16px;bottom:16px;left:16px;width:var(--gn-w);color:var(--gn-text,var(--text));transition:width .55s var(--ease),transform .5s var(--ease),visibility 0s}
.gnav[data-state="open"]{width:var(--gn-open)}
.gnav__glass{position:relative;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);height:100%;border-radius:30px;background:var(--gn-bg);border:1px solid var(--gn-edge);-webkit-backdrop-filter:blur(28px) saturate(1.9);backdrop-filter:blur(28px) saturate(1.9);box-shadow:inset 0 1px 0 var(--gn-shine),inset 0 0 0 1px color-mix(in srgb,#fff 4%,transparent),0 30px 70px -30px rgba(0,0,0,.45)}
.gnav__view{grid-area:1/1;display:flex;flex-direction:column;min-width:0;min-height:0;padding:14px 12px;transition:opacity .38s var(--ease),transform .5s var(--ease),filter .45s var(--ease),visibility 0s}
.gnav__view--kontakt{opacity:0;visibility:hidden;transform:translateX(16%) scale(.97);filter:blur(8px)}
.gnav[data-view="kontakt"] .gnav__view--main{opacity:0;visibility:hidden;transform:translateX(-12%) scale(.96);filter:blur(8px)}
.gnav[data-view="kontakt"] .gnav__view--kontakt{opacity:1;visibility:visible;transform:none;filter:none}
.gnav__head{position:relative;display:flex;align-items:center;gap:10px;min-height:52px;padding:0 2px 10px}
.gnav__brand{display:flex;align-items:center;gap:12px;min-width:0;color:inherit;text-decoration:none}
.gnav__brand:hover{text-decoration:none}
.gnav__mark,.gnav__ava{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--primary);color:var(--on-primary);font-weight:800;font-size:1.15rem;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 45%,transparent),0 8px 22px -8px var(--primary)}
.gnav__ava .icon{width:20px;height:20px}
.gnav__name{display:flex;flex-direction:column;min-width:0;line-height:1.2}
.gnav__name b{font-size:1.02rem;font-weight:720;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gnav__name small,.gnav__cta small{font-size:.78rem;color:var(--gn-muted,var(--muted));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gnav__logo{display:block;max-height:34px;max-width:170px;width:auto;object-fit:contain}
.gnav__toggle,.gnav__back{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:1px solid var(--gn-edge);background:var(--gn-pill);color:inherit;cursor:pointer;transition:transform .5s var(--ease),background-color .2s}
.gnav__toggle{position:absolute;right:-26px;top:9px;box-shadow:0 6px 16px -6px rgba(0,0,0,.35)}
.gnav[data-state="open"] .gnav__toggle{right:4px;transform:rotate(180deg)}
.gnav__back{transform:rotate(180deg)}
.gnav__tip{position:absolute;left:calc(100% + 10px);top:50%;translate:0 -50%;padding:.3rem .65rem;border-radius:9px;background:var(--gn-tip,var(--text));color:var(--gn-tip-text,var(--bg));font-size:.8rem;font-weight:600;white-space:nowrap;opacity:0;pointer-events:none;transform:rotate(0);transition:opacity .2s}
.gnav[data-state="rail"] .gnav__toggle:hover .gnav__tip,.gnav[data-state="rail"] .gnav__toggle:focus-visible .gnav__tip{opacity:1}
.gnav[data-state="open"] .gnav__tip{display:none}
.gnav__nav{position:relative;flex:1;min-height:0;padding-block:4px}
.gnav[data-state="open"] .gnav__nav{overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
.gnav__label{margin:14px 0 6px 14px;font-size:.68rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gn-muted,var(--muted));white-space:nowrap}
.gnav__list,.gnav__sub{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px}
.gnav__item{position:relative;z-index:1;display:flex;align-items:center;gap:12px;width:100%;min-height:46px;padding:0 13px;border:0;border-radius:16px;background:none;color:inherit;font:inherit;font-weight:560;font-size:.97rem;text-align:left;text-decoration:none;cursor:pointer;transition:transform .25s var(--ease)}
.gnav__item:hover{text-decoration:none}
.gnav__item:active{transform:scale(.97)}
.gnav__item[aria-current="page"]{font-weight:700}
.gnav__item:focus-visible{outline:2px solid var(--focus);outline-offset:1px}
.gnav__ico{flex:none;display:grid;place-items:center;width:24px}
.gnav__ico .icon{width:20px;height:20px}
.gnav__txt{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .3s var(--ease) .12s,transform .45s var(--ease) .08s}
.gnav__badge{flex:none;min-width:24px;padding:0 7px;border-radius:99px;background:var(--gn-pill);border:1px solid var(--gn-edge);font-size:.74rem;font-weight:700;line-height:20px;text-align:center}
.gnav__caret{flex:none;display:grid;opacity:.65;transition:transform .35s var(--ease)}
.gnav__grp[data-open="1"] > .gnav__item .gnav__caret{transform:rotate(90deg)}
html.js .gnav__grp[data-open="0"] > .gnav__sub{display:none}
.gnav__sub{position:relative;margin:2px 0 4px 25px;padding-left:12px}
.gnav__sub::before{content:"";position:absolute;left:0;top:6px;bottom:6px;width:1px;background:var(--gn-edge)}
.gnav__item--sub{min-height:36px;padding:0 10px;font-size:.9rem;font-weight:520}
.gnav__dot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--primary)}
.gnav__dot[style*="--d:1"]{background:var(--accent)}
.gnav__dot[style*="--d:2"]{background:var(--link)}
.gnav__pill{position:absolute;z-index:0;left:0;top:0;width:0;height:0;border-radius:16px;background:var(--gn-pill);border:1px solid var(--gn-edge);box-shadow:inset 0 1px 0 var(--gn-shine),0 10px 24px -14px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:transform .42s var(--ease),width .42s var(--ease),height .42s var(--ease),opacity .25s}
.gnav__foot{padding-top:10px;margin-top:6px;border-top:1px solid var(--gn-edge)}
.gnav__cta{display:flex;align-items:center;gap:12px;padding:6px 2px;border-radius:18px;color:inherit;text-decoration:none}
.gnav__cta:hover{text-decoration:none}
.gnav__cta b{display:block;font-size:.95rem}
.gnav__cta .gnav__txt{display:flex;flex-direction:column}
.gnav__rows{flex:1;min-height:0;overflow-y:auto;padding-top:6px}
.gnav__rows .contact__list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.gnav__rows li{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:18px;background:var(--gn-pill);border:1px solid var(--gn-edge);box-shadow:inset 0 1px 0 var(--gn-shine);opacity:0;transform:translateY(10px);filter:blur(6px);transition:opacity .4s var(--ease),transform .5s var(--ease),filter .4s var(--ease)}
.gnav__rows li .icon{flex:none;width:20px;height:20px;margin-top:2px;color:var(--link)}
.gnav__rows li:nth-child(2){transition-delay:.06s}
.gnav__rows li:nth-child(3){transition-delay:.12s}
.gnav[data-view="kontakt"] .gnav__rows li{opacity:1;transform:none;filter:none}
.gnav__rows .contact__label{display:block;font-size:.74rem;color:var(--gn-muted,var(--muted))}
.gnav__rows address{font-style:normal}
.gnav__rows a{color:inherit;font-weight:650;word-break:break-word}
.gnav__more{margin-top:12px;justify-content:center}
.gnav__scrim{display:none}
/* eingeklappt: nur Symbole, Beschriftung als Tooltip */
.gnav[data-state="rail"] .gnav__name,.gnav[data-state="rail"] .gnav__label,.gnav[data-state="rail"] .gnav__badge,.gnav[data-state="rail"] .gnav__caret,.gnav[data-state="rail"] .gnav__sub{display:none}
.gnav[data-state="rail"] .gnav__head{justify-content:center}
.gnav[data-state="rail"] .gnav__list{align-items:center}
.gnav[data-state="rail"] .gnav__list+.gnav__label+.gnav__list,.gnav[data-state="rail"] .gnav__list+.gnav__list{margin-top:12px;padding-top:12px;border-top:1px solid var(--gn-edge)}
.gnav[data-state="rail"] .gnav__item{justify-content:center;width:48px;padding:0}
.gnav[data-state="rail"] .gnav__item .gnav__txt{position:absolute;left:calc(100% + 18px);top:50%;flex:none;overflow:visible;padding:.3rem .65rem;border-radius:9px;background:var(--gn-tip,var(--text));color:var(--gn-tip-text,var(--bg));font-size:.8rem;font-weight:600;opacity:0;pointer-events:none;transform:translate(-6px,-50%);transition:opacity .18s,transform .25s var(--ease)}
.gnav[data-state="rail"] .gnav__item:hover .gnav__txt,.gnav[data-state="rail"] .gnav__item:focus-visible .gnav__txt{opacity:1;transform:translate(0,-50%)}
.gnav[data-state="rail"] .gnav__cta{justify-content:center}
.gnav[data-state="rail"] .gnav__cta .gnav__txt{display:none}
.gnav[data-state="open"] .gnav__txt{animation:gnTxt .45s var(--ease) both}
@keyframes gnTxt{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
.gnav-top{display:none}
@media (min-width:1180px){body{padding-left:108px}}
@media (max-width:1179px){
  .gnav-top{display:block}
  .gnav-top .nav-toggle{display:inline-grid!important}
  .gnav{--gn-open:min(320px,calc(100vw - 24px));top:12px;bottom:12px;left:12px;width:var(--gn-open);transform:translateX(calc(-100% - 24px));visibility:hidden;transition:transform .5s var(--ease),visibility 0s .5s}
  .gnav[data-state="open"]{transform:none;visibility:visible;transition:transform .5s var(--ease),visibility 0s}
  .gnav__toggle{display:none}
  .gnav__scrim{display:block;position:fixed;inset:0;z-index:110;background:rgba(0,0,0,.28);opacity:0;pointer-events:none;transition:opacity .4s}
  .gnav[data-state="open"]+.gnav__scrim{opacity:1;pointer-events:auto}
  html:not(.js) .gnav{position:static;transform:none;visibility:visible;width:auto;margin:12px}
}
html:not(.js) .gnav__view--kontakt{position:static;opacity:1;visibility:visible;transform:none;filter:none}
html:not(.js) .gnav__rows li{opacity:1;transform:none;filter:none}
html:not(.js) .gnav__glass{display:block}
@media (prefers-reduced-motion:reduce){.gnav,.gnav *,.gnav__scrim{transition:none!important;animation:none!important}}
`;

/**
 * Verhalten der Glas-Leiste, wird nur für die Glas-Stile an assets/site.js gehängt.
 * Zustände: data-state rail|open, data-view main|kontakt; Pille = ein Element, gleitet per transform.
 */
export const GLASS_NAV_JS = `
(function(){
"use strict";
var d=document,w=window,g=d.querySelector("[data-gnav]");
if(!g)return;
var nav=g.querySelector(".gnav__nav"),pill=g.querySelector(".gnav__pill");
var tg=[].slice.call(d.querySelectorAll("[data-gnav-toggle],[data-gnav-open]"));
var views=[].slice.call(g.querySelectorAll("[data-gnav-view]"));
var isOpen=function(){return g.getAttribute("data-state")==="open"};
function place(el){
  if(!pill||!nav)return;
  el=el||nav.querySelector(".gnav__item[aria-current]");
  if(!el||!el.offsetWidth||g.getAttribute("data-view")!=="main"){pill.style.opacity="0";return}
  var r=el.getBoundingClientRect(),n=nav.getBoundingClientRect();
  pill.style.cssText="opacity:1;width:"+r.width+"px;height:"+r.height+"px;transform:translate("+(r.left-n.left)+"px,"+(r.top-n.top+nav.scrollTop)+"px)";
}
function view(v){
  g.setAttribute("data-view",v);
  views.forEach(function(x){var a=x.getAttribute("data-gnav-view")===v;x.inert=!a;x.setAttribute("aria-hidden",a?"false":"true")});
  place();
}
function set(o){
  g.setAttribute("data-state",o?"open":"rail");
  tg.forEach(function(b){b.setAttribute("aria-expanded",o?"true":"false")});
  if(!o&&g.getAttribute("data-view")!=="main")view("main");
  place();
}
function visibleToggle(){for(var i=0;i<tg.length;i++)if(tg[i].offsetWidth)return tg[i];return null}
tg.forEach(function(b){b.addEventListener("click",function(e){e.stopPropagation();set(!isOpen())})});
g.addEventListener("transitionend",function(e){if(e.target===g)place()});
if(nav){
  nav.addEventListener("pointerover",function(e){var t=e.target.closest&&e.target.closest(".gnav__item");if(t)place(t)});
  nav.addEventListener("focusin",function(e){var t=e.target.closest&&e.target.closest(".gnav__item");if(t)place(t)});
  nav.addEventListener("pointerleave",function(){place()});
}
g.addEventListener("click",function(e){
  var t=e.target.closest&&e.target.closest("[data-gnav-grp],[data-gnav-go],[data-gnav-back]");
  if(!t)return;
  if(t.hasAttribute("data-gnav-grp")){
    var li=t.parentNode,o=!isOpen()||li.getAttribute("data-open")!=="1";
    li.setAttribute("data-open",o?"1":"0");t.setAttribute("aria-expanded",o?"true":"false");
    set(true);place(t);return;
  }
  e.preventDefault();
  if(t.hasAttribute("data-gnav-back")){view("main");var k=g.querySelector("[data-gnav-go]");if(k)k.focus();return}
  set(true);view("kontakt");
  var bk=g.querySelector("[data-gnav-back]");if(bk)setTimeout(function(){bk.focus({preventScroll:true})},80);
});
d.addEventListener("keydown",function(e){
  if(e.key!=="Escape")return;
  if(g.getAttribute("data-view")!=="main"){view("main");return}
  if(isOpen()){set(false);var b=visibleToggle();if(b)b.focus()}
});
d.addEventListener("click",function(e){if(isOpen()&&!g.contains(e.target))set(false)});
var wide=w.matchMedia&&w.matchMedia("(min-width: 1180px)");
if(wide&&wide.addEventListener)wide.addEventListener("change",function(){set(false)});
w.addEventListener("resize",function(){place()},{passive:true});
view("main");
})();
`;
