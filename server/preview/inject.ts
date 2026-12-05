/**
 * Serverseitige Preview-Injektion und Antwort-Header.
 *
 * EHRLICH: Wasserzeichen, Submit-/Link-Sperre und die Tastatur-/Kontextmenü-Bremse sind ABSCHRECKUNG,
 * keine Schutzmaßnahme. Wer HTML ausliefert bekommt, kann es im Browser immer lesen (Netzwerk-Tab, DevTools,
 * Screenshots). Der eigentliche Schutz ist: kein ZIP/Quelltext-Export ohne Entitlement (siehe download.ts) und
 * kurzlebige, an den Build gebundene Token.
 */

export const PREVIEW_WATERMARK_TEXT = "Vorschau – nicht zur Veröffentlichung";

const WATERMARK_SVG = (() => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="260">` +
    `<text x="50%" y="50%" text-anchor="middle" transform="rotate(-24 210 130)" ` +
    `font-family="sans-serif" font-size="20" font-weight="700" fill="rgba(0,0,0,0.07)">${PREVIEW_WATERMARK_TEXT}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
})();

const OVERLAY_CSS =
  `#__pv_wm{position:fixed;inset:0;z-index:2147483646;pointer-events:none;user-select:none;` +
  `background-image:url("${WATERMARK_SVG}");background-repeat:repeat}` +
  `#__pv_wm_pill{position:fixed;left:12px;bottom:12px;z-index:2147483647;pointer-events:none;user-select:none;` +
  `background:rgba(17,17,17,.82);color:#fff;font:600 12px/1.2 system-ui,sans-serif;padding:7px 11px;border-radius:999px}` +
  `#__pv_toast{position:fixed;left:50%;bottom:56px;transform:translateX(-50%);z-index:2147483647;` +
  `background:#111;color:#fff;font:500 13px/1.35 system-ui,sans-serif;padding:10px 14px;border-radius:8px;max-width:80vw}`;

const OVERLAY_HTML =
  `<div id="__pv_wm" aria-hidden="true"></div><div id="__pv_wm_pill" aria-hidden="true">${PREVIEW_WATERMARK_TEXT}</div>`;

const PREVIEW_SCRIPT = `(function(){
var m=location.pathname.match(/^\\/preview\\/[^\\/]+\\//);var base=m?m[0]:"/";
function toast(msg){var t=document.getElementById("__pv_toast");if(t)t.remove();t=document.createElement("div");t.id="__pv_toast";t.textContent=msg;(document.body||document.documentElement).appendChild(t);setTimeout(function(){t.remove()},3600)}
document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;var h=a.getAttribute("href")||"";
if(h.charAt(0)==="#")return;
if(/^(mailto|tel|sms):/i.test(h)){e.preventDefault();toast("Vorschau: Kontaktlinks sind deaktiviert.");return}
if(h.charAt(0)==="/"&&h.charAt(1)!=="/"){e.preventDefault();location.href=base+h.slice(1);return}
var u;try{u=new URL(h,location.href)}catch(x){e.preventDefault();return}
if(u.host!==location.host||u.protocol!==location.protocol){e.preventDefault();toast("Vorschau: Externer Link ("+u.host+") wird nicht geöffnet.")}},true);
document.addEventListener("submit",function(e){e.preventDefault();e.stopPropagation();toast("Vorschau: Formulare werden nicht abgesendet.")},true);
document.addEventListener("contextmenu",function(e){e.preventDefault()},true);
document.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&/^[sup]$/i.test(e.key)){e.preventDefault();toast("Vorschau: Speichern, Quelltext und Drucken sind deaktiviert.")}},true);
function ensure(){if(!document.getElementById("__pv_wm")&&document.body){document.body.insertAdjacentHTML("beforeend",${JSON.stringify(OVERLAY_HTML)})}}
new MutationObserver(ensure).observe(document.documentElement,{childList:true,subtree:true});
function nav(){try{parent.postMessage({type:"pv:nav",path:location.pathname.slice(base.length)},"*")}catch(x){}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",nav);else nav();
})();`;

/** Schreibt wurzelrelative Verweise ("/x") unter das Token-Präfix um, damit Navigation im iframe funktioniert. */
export function rewriteRootRelative(html: string, prefix: string): string {
  return html.replace(/(\s(?:href|src|poster|data-src)\s*=\s*)(["'])\/(?!\/)/gi, `$1$2${prefix}`);
}

export function rewriteCssUrls(css: string, prefix: string): string {
  return css.replace(/url\(\s*(["']?)\/(?!\/)/gi, `url($1${prefix}`);
}

/** Läuft vor allen Seitenskripten: legt fetch("/x") und XHR auf "/x" unter das Token-Präfix (D-014, Chat/Kalender). */
export const FETCH_BASE_SCRIPT = `(function(){var m=location.pathname.match(/^\\/preview\\/[^\\/]+\\//);if(!m)return;var b=m[0];
function fix(u){return typeof u==="string"&&u.charAt(0)==="/"&&u.charAt(1)!=="/"&&u.indexOf(b)!==0?b+u.slice(1):u}
var f=window.fetch;if(f)window.fetch=function(i,o){return f.call(this,typeof i==="string"?fix(i):i,o)};
var x=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(me,u){arguments[1]=fix(u);return x.apply(this,arguments)};})();`;

/** Injiziert Overlay + Schutzskript vor </body>. `nonce` nur im Legacy-Modus (CSP ohne 'unsafe-inline'). */
export function injectPreview(html: string, opts: { prefix: string; nonce?: string }): string {
  const rewritten = rewriteRootRelative(html, opts.prefix);
  const nonceAttr = opts.nonce ? ` nonce="${opts.nonce}"` : "";
  const block =
    `<style${nonceAttr}>${OVERLAY_CSS}</style>${OVERLAY_HTML}<script${nonceAttr}>${PREVIEW_SCRIPT}</script>`;
  const idx = rewritten.toLowerCase().lastIndexOf("</body>");
  const mitBlock = idx === -1 ? rewritten + block : rewritten.slice(0, idx) + block + rewritten.slice(idx);
  const kopf = `<script${nonceAttr}>${FETCH_BASE_SCRIPT}</script>`;
  const h = mitBlock.search(/<head(\s[^>]*)?>/i);
  if (h === -1) return kopf + mitBlock;
  const ende = mitBlock.indexOf(">", h) + 1;
  return mitBlock.slice(0, ende) + kopf + mitBlock.slice(ende);
}

/**
 * Antwort-Header für JEDE Preview-Antwort.
 * - CSP: keine Netzwerkziele außer 'self'; Bilder zusätzlich data: und https:; frame-ancestors 'self' (nur die App darf einbetten).
 * - Access-Control-Allow-Origin: * ist nötig, weil das iframe ohne allow-same-origin eine opake Origin hat; Module-Skripte
 *   und Webfonts werden per CORS geladen. Unkritisch: Antworten sind token-gebunden und enthalten keine Cookies/Credentials.
 */
export function previewHeaders(opts: { nonce?: string } = {}): Record<string, string> {
  const script = opts.nonce ? `script-src 'nonce-${opts.nonce}'` : `script-src 'self' 'unsafe-inline'`;
  // Eigene Preview-Origin (PREVIEW_ORIGIN): dann muss die App-Origin einbetten dürfen.
  const appOrigin = process.env.PREVIEW_ORIGIN?.trim() ? process.env.PUBLIC_APP_URL?.trim().replace(/\/+$/, "") : "";
  const frameAncestors = appOrigin ? `frame-ancestors 'self' ${appOrigin}` : "frame-ancestors 'self'";
  const csp = [
    "default-src 'none'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "media-src 'self' data: https:",
    "connect-src 'self'",
    "form-action 'none'",
    "base-uri 'self'",
    frameAncestors,
  ].join("; ");
  return {
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Cache-Control": "no-store",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": csp,
    "Referrer-Policy": "no-referrer",
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
  };
}
