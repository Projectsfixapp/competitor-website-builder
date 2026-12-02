/**
 * assets/site.css. Gestaltungsprinzipien (an LIMpact-Qualität orientiert, ohne dessen Branding):
 * vollflächige Bilder, Rhythmus aus hellen/getönten/dunklen Bändern, große Display-Typo, wenig Karten-Raster,
 * ruhige Bewegung (nur transform/opacity, ease-out), Farben ausschließlich aus Custom-Properties.
 *
 * Schrift: System-Font-Stack. Keine Google-Fonts-Einbindung, damit kein Besucher-IP-Transfer an Dritte
 * stattfindet (Datenschutz, kein Einwilligungsbanner nötig) und keine zusätzliche Anfrage den LCP verzögert.
 */
import type { Theme } from "./color";
import { gridCss } from "./blocks/grid";

export function buildCss(t: Theme): string {
  return `/* Generiert vom Site-Compiler. Farbwerte: WCAG-AA-geprüft (siehe color.ts). */
:root{
  --bg:${t.bg};--surface:${t.surface};--surface-2:${t.surface2};--text:${t.text};--muted:${t.muted};--border:${t.border};
  --primary:${t.primary};--on-primary:${t.onPrimary};--link:${t.link};--accent:${t.accent};--accent-ink:${t.accentInk};
  --dark:${t.dark};--on-dark:${t.onDark};--on-dark-muted:${t.onDarkMuted};--accent-on-dark:${t.accentOnDark};
  --focus:${t.link};--card-bg:${t.surface};
  --font:system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif;
  --font-display:"Segoe UI Variable Display","SF Pro Display",system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --radius:22px;--radius-sm:14px;
  --shadow-sm:0 1px 2px rgba(11,17,24,.06),0 2px 8px rgba(11,17,24,.05);
  --shadow-md:0 2px 6px rgba(11,17,24,.05),0 18px 40px -14px rgba(11,17,24,.18);
  --shadow-lg:0 6px 16px rgba(11,17,24,.06),0 40px 80px -28px rgba(11,17,24,.32);
  --gutter:clamp(20px,5vw,56px);--section:clamp(72px,10vw,148px);--header-h:64px;--bar-h:84px;
  --ease:cubic-bezier(.22,1,.36,1);
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:calc(var(--header-h) + 16px)}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font);font-size:clamp(1rem,.96rem + .2vw,1.0625rem);line-height:1.65;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:clip}
img,svg{display:block;max-width:100%}
img{height:auto}
h1,h2,h3{font-family:var(--font-display);margin:0;letter-spacing:-.025em;line-height:1.08;text-wrap:balance;font-weight:740}
p{margin:0;text-wrap:pretty}
ul,ol{margin:0;padding:0}
a{color:var(--link);text-underline-offset:.2em}
a:hover{text-decoration-thickness:2px}
button,input,textarea{font:inherit;color:inherit}
:focus-visible{outline:3px solid var(--focus);outline-offset:3px;border-radius:6px}
::selection{background:var(--surface-2)}
.visually-hidden{position:absolute!important;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* Skip-Link: ohne Fokus vollständig unsichtbar (visibility, nicht nur verschoben), nur bei Tastaturfokus sichtbar */
.skip-link{position:fixed;left:16px;top:12px;z-index:300;background:var(--primary);color:var(--on-primary);padding:.75rem 1.1rem;border-radius:var(--radius-sm);font-weight:600;text-decoration:none;transform:translateY(-300%);opacity:0;visibility:hidden;pointer-events:none}
.skip-link:focus,.skip-link:focus-visible{transform:none;opacity:1;visibility:visible;pointer-events:auto;outline-color:var(--text);transition:transform .2s var(--ease),opacity .2s}
main:focus{outline:none}
.container{width:min(100% - 2*var(--gutter),1240px);margin-inline:auto}
.container--narrow{width:min(100% - 2*var(--gutter),840px)}
.icon{width:24px;height:24px;flex:none}
.icon--sm{width:18px;height:18px}

/* Typografie */
.eyebrow{display:inline-flex;align-items:center;gap:.6rem;margin:0 0 1.25rem;font-size:.8rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-ink)}
.eyebrow::before{content:"";width:34px;height:2px;border-radius:2px;background:currentColor}
.lead{font-size:clamp(1.08rem,1rem + .4vw,1.3rem);line-height:1.6;color:var(--muted)}
.section{padding-block:var(--section)}
.tinted{background:var(--surface);--card-bg:var(--bg)}
.section__head{max-width:760px;margin-bottom:clamp(36px,5vw,68px)}
.section__title{font-size:clamp(2rem,1.2rem + 3vw,3.7rem);letter-spacing:-.03em}
.section__intro{margin-top:1.1rem}

/* Buttons */
.btn{position:relative;isolation:isolate;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:.6rem;min-height:50px;padding:.85rem 1.6rem;border-radius:999px;border:1.5px solid transparent;font-weight:650;font-size:1rem;line-height:1.2;text-decoration:none;cursor:pointer;translate:var(--bx,0px) var(--by,0px);transition:transform .25s var(--ease),translate .35s var(--ease),box-shadow .25s var(--ease),background-color .2s,background-size .45s var(--ease),color .25s,border-color .2s}
.btn:active{transform:translateY(0) scale(.97)}
/* Glanzstreifen: läuft beim Hover einmal über den Button (nur transform, liegt unter dem Text) */
.btn--primary::after,.btn--accent::after,.btn--light::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:linear-gradient(105deg,transparent 32%,color-mix(in srgb,#fff 55%,transparent) 50%,transparent 68%);transform:translateX(-115%);pointer-events:none}
.btn--primary:hover::after,.btn--accent:hover::after,.btn--light:hover::after{transform:translateX(115%);transition:transform .8s var(--ease)}
.btn--primary{background:var(--primary);color:var(--on-primary);box-shadow:0 10px 24px -10px var(--primary)}
.btn--primary:hover{transform:translateY(-2px);box-shadow:0 18px 34px -12px var(--primary);text-decoration:none}
/* Konturbuttons füllen sich beim Hover von links (background-size, Text wechselt die Farbe) */
.btn--ghost{border-color:var(--text);color:var(--text);background:linear-gradient(var(--text),var(--text)) no-repeat left center/0% 100%}
.btn--ghost:hover{background-size:100% 100%;color:var(--bg);text-decoration:none}
.btn--light{background:#fff;color:var(--dark)}
.btn--light:hover{transform:translateY(-2px);text-decoration:none;box-shadow:0 18px 36px -16px rgba(0,0,0,.45)}
.btn--accent{background:var(--accent-on-dark);color:var(--dark);box-shadow:0 14px 34px -12px var(--accent-on-dark)}
.btn--accent:hover{transform:translateY(-2px);text-decoration:none;box-shadow:0 22px 44px -12px var(--accent-on-dark)}
.btn--outline-light{border-color:color-mix(in srgb,#fff 70%,transparent);color:#fff;background:linear-gradient(#fff,#fff) no-repeat left center/0% 100%,color-mix(in srgb,#fff 6%,transparent);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.btn--outline-light:hover{background-size:100% 100%,auto;color:var(--dark);text-decoration:none}
.btn--sm{min-height:42px;padding:.55rem 1.15rem;font-size:.95rem}
.btn .icon{transition:transform .3s var(--ease)}
.btn:hover .icon{transform:translateX(4px)}

/* Header: schrumpft beim Scrollen */
.site-header{position:sticky;top:0;z-index:100;background:color-mix(in srgb,var(--bg) 90%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid transparent;transition:border-color .25s,box-shadow .25s}
.site-header.is-scrolled{border-bottom-color:var(--border);box-shadow:0 8px 24px -18px rgba(11,17,24,.35)}
.header__bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:var(--bar-h);transition:min-height .3s var(--ease)}
.is-scrolled .header__bar{min-height:var(--header-h)}
.brand{display:inline-flex;align-items:center;gap:.75rem;color:var(--text);text-decoration:none;font-weight:750;font-size:1.15rem;letter-spacing:-.01em}
.brand:hover{text-decoration:none}
.brand__mark{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:var(--primary);color:var(--on-primary);font-weight:800;font-size:1.1rem}
.brand__logo{height:52px;width:auto;max-width:240px;object-fit:contain;transition:height .3s var(--ease)}
.is-scrolled .brand__logo{height:42px}
@media (max-width:700px){.brand__logo{height:44px;max-width:180px}.is-scrolled .brand__logo{height:38px}:root{--bar-h:72px}}
.nav-toggle{display:inline-grid;place-items:center;width:46px;height:46px;border:1.5px solid var(--border);border-radius:14px;background:var(--bg);cursor:pointer}
.nav-toggle__bars,.nav-toggle__bars::before,.nav-toggle__bars::after{display:block;width:20px;height:2px;border-radius:2px;background:var(--text);transition:transform .3s var(--ease),background-color .2s}
.nav-toggle__bars{position:relative}
.nav-toggle__bars::before,.nav-toggle__bars::after{content:"";position:absolute;left:0}
.nav-toggle__bars::before{top:-6px}
.nav-toggle__bars::after{top:6px}
.nav-toggle[aria-expanded="true"] .nav-toggle__bars{background:transparent}
.nav-toggle[aria-expanded="true"] .nav-toggle__bars::before{transform:translateY(6px) rotate(45deg)}
.nav-toggle[aria-expanded="true"] .nav-toggle__bars::after{transform:translateY(-6px) rotate(-45deg)}
.nav__list{list-style:none;display:flex;flex-direction:column;gap:2px}
.nav__link{position:relative;display:block;padding:.75rem 1rem;border-radius:12px;color:var(--text);font-weight:560;text-decoration:none;white-space:nowrap;transition:background-color .2s,color .2s}
.nav__link:hover{background:var(--surface-2);text-decoration:none}
.nav__link[aria-current="page"]{color:var(--link);background:var(--surface)}
.nav__cta{margin-top:.75rem}
html.js .nav{display:none;position:absolute;left:0;right:0;top:100%;padding:12px var(--gutter) 24px;background:var(--bg);border-bottom:1px solid var(--border);box-shadow:0 24px 40px -24px rgba(11,17,24,.35)}
html.js .nav.is-open{display:block}
html:not(.js) .nav-toggle{display:none}
html:not(.js) .header__bar{flex-wrap:wrap;padding-block:10px}
html:not(.js) .nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px;width:100%}
html:not(.js) .nav__list{flex-direction:row;flex-wrap:wrap}
html:not(.js) .nav__cta{margin-top:0}
@media (min-width:1180px){
  .nav-toggle{display:none!important}
  html.js .nav,html:not(.js) .nav{display:flex!important;position:static;align-items:center;gap:.5rem;padding:0;border:0;box-shadow:none;background:transparent;width:auto}
  .nav__list{flex-direction:row;gap:2px}
  .nav__link{padding:.55rem .9rem;font-size:.97rem}
  .nav__cta{margin:0 0 0 .5rem}
}

/* Breadcrumb + Seitenkopf */
.breadcrumb{font-size:.9rem;color:var(--muted);padding-block:1rem 0}
.breadcrumb ol{list-style:none;display:flex;flex-wrap:wrap;gap:.5rem}
.breadcrumb li+li::before{content:"/";margin-right:.5rem;opacity:.6}
.breadcrumb a{color:var(--muted)}
.breadcrumb [aria-current]{color:var(--text);font-weight:600}
.page-head{padding-block:clamp(32px,5vw,80px) clamp(24px,3vw,40px)}
.page-head__title{font-size:clamp(2.3rem,1.5rem + 3.8vw,4.4rem);max-width:18ch;letter-spacing:-.034em}
.page-head__lead{margin-top:1.25rem;max-width:62ch}
.page-head+.section{padding-top:clamp(24px,3vw,48px)}

/* Hero: Unterseiten = split (Text + Bild) */
.hero--split{position:relative;isolation:isolate;overflow:clip;padding-block:clamp(40px,7vw,104px) clamp(56px,8vw,120px);background:radial-gradient(60% 70% at 92% 0%,color-mix(in srgb,var(--accent) 17%,transparent),transparent 70%),radial-gradient(55% 60% at 0% 12%,color-mix(in srgb,var(--primary) 12%,transparent),transparent 72%)}
.hero__grid{display:grid;gap:clamp(36px,5vw,72px);align-items:center}
.hero--split .hero__title{font-size:clamp(2.3rem,1.4rem + 3.8vw,4.4rem);letter-spacing:-.034em;line-height:1.04;font-weight:760;max-width:19ch}
.hero--split.hero--long .hero__title{font-size:clamp(2.1rem,1.3rem + 3vw,3.6rem);max-width:24ch}
.hero--split.hero--xlong .hero__title{font-size:clamp(1.95rem,1.2rem + 2.4vw,3rem);max-width:28ch}
.hero--split .hero__lead{margin-top:1.5rem;max-width:58ch}
.hero__actions{display:flex;flex-wrap:wrap;gap:.9rem;margin-top:2.2rem}
.hero__frame,.frame{position:relative;border-radius:calc(var(--radius) + 6px);overflow:hidden;box-shadow:var(--shadow-lg);aspect-ratio:4/3;background:var(--surface-2)}
.frame{border-radius:var(--radius);box-shadow:var(--shadow-md)}
.hero__frame img,.frame img{width:100%;height:100%;object-fit:cover}
.frame img{transition:scale .9s var(--ease)}
.frame:hover img{scale:1.045}
.hero__media{position:relative}
.hero__media::before{content:"";position:absolute;inset:-14px -14px 14px 14px;border:2px solid var(--accent);border-radius:calc(var(--radius) + 14px);opacity:.35;z-index:-1}
@media (min-width:960px){.hero--media .hero__grid{grid-template-columns:1.08fr .92fr}.hero__frame{aspect-ratio:5/6}}

/* Hero: Startseite = immersiv (vollflächiges Bild + dunkler Verlauf, weiße Typo; ohne Bild Markenverlauf) */
.hero--immersive{position:relative;isolation:isolate;display:flex;align-items:flex-end;min-height:min(90vh,940px);min-height:min(90svh,940px);color:#fff;background:var(--dark);overflow:clip}
.hero__bg{position:absolute;inset:0;z-index:-2;overflow:hidden}
.hero__bgimg{width:100%;height:100%;object-fit:cover}
.hero__bg--brand{background:radial-gradient(60% 80% at 88% 8%,color-mix(in srgb,var(--accent-on-dark) 42%,transparent),transparent 62%),radial-gradient(70% 90% at 0% 100%,color-mix(in srgb,var(--primary) 55%,var(--dark)),transparent 72%),var(--dark)}
.hero__bg--brand::after{content:"";position:absolute;inset:0;background-image:linear-gradient(color-mix(in srgb,#fff 5%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,#fff 5%,transparent) 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:radial-gradient(70% 70% at 70% 30%,#000,transparent);mask-image:radial-gradient(70% 70% at 70% 30%,#000,transparent)}
.hero__shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,color-mix(in srgb,var(--dark) 40%,transparent) 0%,transparent 34%,color-mix(in srgb,var(--dark) 66%,transparent) 100%),linear-gradient(95deg,color-mix(in srgb,var(--dark) 84%,transparent) 0%,color-mix(in srgb,var(--dark) 52%,transparent) 46%,transparent 100%)}
.hero--plain .hero__shade{display:none}
.hero__inner{padding-block:clamp(120px,16vw,200px) clamp(56px,8vw,120px)}
.hero--immersive .hero__copy{max-width:min(100%,880px)}
.hero--immersive .hero__title{font-size:clamp(2.6rem,1.3rem + 5.6vw,6.1rem);letter-spacing:-.04em;line-height:1;font-weight:780;max-width:14ch;color:#fff;text-shadow:0 2px 30px rgba(0,0,0,.25)}
.hero--immersive.hero--long .hero__title{font-size:clamp(2.35rem,1.2rem + 4.3vw,4.7rem);max-width:19ch;line-height:1.04}
.hero--immersive.hero--xlong .hero__title{font-size:clamp(2.1rem,1.1rem + 3.4vw,3.8rem);max-width:24ch;line-height:1.06}
.hero--immersive .hero__eyebrow{color:var(--accent-on-dark)}
.hero--immersive .hero__lead{margin-top:1.6rem;max-width:56ch;font-size:clamp(1.1rem,1rem + .5vw,1.4rem);line-height:1.55;color:color-mix(in srgb,#fff 90%,transparent)}
.hero--immersive .hero__actions{margin-top:2.4rem}
.hero--immersive :focus-visible{outline-color:#fff}
/* Überschrift Wort für Wort: jedes Wort steigt aus einer Maske auf (Text bleibt im DOM unverändert lesbar) */
.w{display:inline-block;overflow:clip;vertical-align:top;padding-bottom:.14em;margin-bottom:-.14em}
.w__i{display:inline-block}
/* Licht folgt dem Mauszeiger (nur feiner Zeiger, gesetzt von site.js) */
.hero__glow{position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .6s var(--ease);background:radial-gradient(560px circle at var(--hx,70%) var(--hy,30%),color-mix(in srgb,var(--accent-on-dark) 30%,transparent),transparent 62%)}
.hero--split .hero__glow{background:radial-gradient(520px circle at var(--hx,70%) var(--hy,30%),color-mix(in srgb,var(--accent) 20%,transparent),transparent 62%)}
.hero.is-lit .hero__glow{opacity:1}
/* Scroll-Hinweis unten im immersiven Hero */
.hero__cue{position:absolute;left:50%;bottom:24px;width:26px;height:42px;margin-left:-13px;border:2px solid color-mix(in srgb,#fff 70%,transparent);border-radius:14px;display:none}
.hero__cue-dot{display:block;width:4px;height:8px;margin:7px auto 0;border-radius:2px;background:#fff}
@media (min-height:640px) and (min-width:700px){.hero__cue{display:block}}
@media (prefers-reduced-motion:no-preference){
  .hero__copy>:not(.hero__title){animation:heroIn 1s var(--ease) both}
  .hero__copy>.hero__lead{animation-delay:.4s}
  .hero__copy>.hero__actions{animation-delay:.58s}
  .hero__title .w__i{animation:wIn 1s var(--ease) calc(.1s + var(--w,0) * 60ms) both}
  .hero--img .hero__bgimg{animation:kb 2.8s var(--ease) both}
  .hero__media{animation:mediaIn 1.2s var(--ease) .2s both}
  .hero__cue-dot{animation:cue 1.9s ease-in-out 1.6s infinite}
  .hero--immersive .btn--accent::after{animation:shine 6s ease-in-out 2.4s infinite}
  html.js .hero--immersive .hero__inner{transform:translate3d(0,calc(var(--hp,0) * -90px),0);opacity:calc(1 - var(--hp,0) * .9)}
  @keyframes heroIn{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:none}}
  @keyframes wIn{from{transform:translate3d(0,110%,0) rotate(6deg)}to{transform:none}}
  @keyframes kb{from{scale:1.1}to{scale:1}}
  @keyframes mediaIn{from{opacity:0;transform:translate3d(0,40px,0) scale(.94) rotate(-1.5deg)}to{opacity:1;transform:none}}
  @keyframes cue{0%{transform:none;opacity:1}70%{transform:translateY(14px);opacity:0}100%{transform:none;opacity:0}}
  @keyframes shine{0%,78%{transform:translateX(-115%)}100%{transform:translateX(115%)}}
}

/* Parallax (nur mit JS und erlaubter Bewegung): Bild leicht überdimensioniert, Versatz aus site.js */
@media (prefers-reduced-motion:no-preference){
  html.js [data-parallax] img{transform:translate3d(0,var(--py,0px),0) scale(1.14);will-change:transform}
}

/* Raster: 12 Spalten ab 960px, Spans aus blocks/grid.ts (keine verwaisten Einzelkarten) */
.grid{list-style:none;display:grid;gap:clamp(16px,2vw,28px);grid-template-columns:minmax(0,1fr)}
@media (min-width:640px) and (max-width:959px){
  .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .grid>:last-child:nth-child(odd){grid-column:1/-1}
}
@media (min-width:960px){
  .grid{grid-template-columns:repeat(12,minmax(0,1fr))}
${gridCss()}
}
.grid--n1.grid--quotes{max-width:860px}

/* Karten */
.card{position:relative;padding:clamp(24px,2.6vw,38px);background:var(--card-bg);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;transition:translate .35s var(--ease),box-shadow .35s var(--ease),border-color .35s}
.card::before{content:"";position:absolute;left:0;top:0;height:3px;width:100%;background:var(--accent);transform:scaleX(0);transform-origin:left center;transition:transform .5s var(--ease)}
.card:hover{translate:0 -6px;box-shadow:0 26px 54px -26px color-mix(in srgb,var(--primary) 48%,transparent),var(--shadow-md);border-color:color-mix(in srgb,var(--accent) 45%,var(--border))}
.card:hover::before{transform:scaleX(1)}
/* Lichtkegel folgt dem Zeiger (--mx/--my aus site.js), Inhalt liegt darüber */
.card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .4s var(--ease);background:radial-gradient(380px circle at var(--mx,50%) var(--my,0%),color-mix(in srgb,var(--accent) 20%,transparent),transparent 48%)}
.card:hover::after{opacity:1}
.card>*{position:relative;z-index:1}
.card__top{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:1.5rem}
.card__icon{display:grid;place-items:center;width:56px;height:56px;border-radius:18px;background:linear-gradient(135deg,var(--surface-2),color-mix(in srgb,var(--accent) 24%,var(--surface-2)));color:var(--link);transition:background-color .3s,color .3s,transform .5s cubic-bezier(.16,1,.3,1),box-shadow .4s var(--ease)}
.card:hover .card__icon{background:var(--primary);color:var(--on-primary);transform:rotate(-8deg) scale(1.1);box-shadow:0 14px 26px -12px var(--primary)}
.card__no{transition:color .3s,opacity .3s}
.card:hover .card__no{color:var(--link);opacity:1}
.card__icon .icon{width:27px;height:27px}
.card__no{font-family:var(--font-display);font-size:.9rem;font-weight:700;letter-spacing:.08em;color:var(--muted);opacity:.7}
.card__title{font-size:clamp(1.2rem,1.1rem + .4vw,1.45rem);letter-spacing:-.015em;margin-bottom:.65rem}
.card__text{color:var(--muted)}

/* Text + Medien */
.tm__grid{display:grid;gap:clamp(32px,5vw,88px);align-items:center}
.tm--text .tm__grid{max-width:840px}
.prose p+p{margin-top:1.15em}
.prose .lead{color:var(--text);font-size:clamp(1.12rem,1.04rem + .4vw,1.34rem)}
.tm__copy .section__title{margin-bottom:1.5rem}
.tm .frame{aspect-ratio:5/4;border-radius:calc(var(--radius) + 8px);box-shadow:var(--shadow-lg)}
@media (min-width:960px){.tm:not(.tm--text) .tm__grid{grid-template-columns:1fr 1.05fr}.tm--reverse .tm__media{order:-1}.tm--reverse:not(.tm--text) .tm__grid{grid-template-columns:1.05fr 1fr}}

/* Schritte */
.steps__list{counter-reset:s}
.step{position:relative;display:flex;flex-direction:column;gap:1.1rem}
.step__num{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--primary);color:var(--on-primary);font-weight:780;font-size:1.2rem;box-shadow:0 8px 20px -8px var(--primary)}
.step__title{font-size:1.25rem;margin-bottom:.45rem}
.step__body p{color:var(--muted)}
@media (min-width:960px){.steps__list:not(.steps__list--multi) .step:not(:last-child)::after{content:"";position:absolute;top:26px;left:72px;right:-20px;height:2px;background:linear-gradient(90deg,var(--border),transparent)}}

/* FAQ */
.faq__list{border-top:1px solid var(--border)}
.faq__item{border-bottom:1px solid var(--border)}
.faq__summary{display:flex;align-items:center;justify-content:space-between;gap:1.5rem;min-height:56px;padding:1.3rem 0;cursor:pointer;list-style:none;transition:color .2s}
.faq__summary:hover{color:var(--link)}
.faq__summary::-webkit-details-marker{display:none}
.faq__q{font-size:clamp(1.05rem,1rem + .3vw,1.25rem);font-weight:650;letter-spacing:-.01em}
.faq__chev{flex:none;width:12px;height:12px;border-right:2px solid var(--link);border-bottom:2px solid var(--link);transform:rotate(45deg) translate(-2px,-2px);transition:transform .3s var(--ease)}
.faq__item[open] .faq__chev{transform:rotate(-135deg) translate(-2px,-2px)}
.faq__a{padding:0 3rem 1.6rem 0;color:var(--muted)}
.faq__a p+p{margin-top:.8em}
@media (prefers-reduced-motion:no-preference){.faq__item[open] .faq__a{animation:faqIn .4s var(--ease)}@keyframes faqIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}}

/* CTA: weicher Lichtfleck wandert durch das Panel */
.cta__panel::before{content:"";position:absolute;left:-14%;top:-55%;width:58%;aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--primary) 55%,transparent),transparent);pointer-events:none}
.cta__panel{position:relative;overflow:clip;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:1.75rem;padding:clamp(36px,6.5vw,92px);border-radius:calc(var(--radius) + 12px);background:radial-gradient(70% 120% at 100% 0%,color-mix(in srgb,var(--accent-on-dark) 34%,transparent),transparent 65%),var(--dark);color:var(--on-dark);box-shadow:var(--shadow-lg)}
.cta__panel::after{content:"";position:absolute;right:-8%;bottom:-40%;width:46%;aspect-ratio:1;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--accent-on-dark) 35%,transparent);box-shadow:0 0 0 38px color-mix(in srgb,var(--accent-on-dark) 6%,transparent),0 0 0 90px color-mix(in srgb,var(--accent-on-dark) 4%,transparent);pointer-events:none}
.cta__copy,.cta__panel .btn{position:relative;z-index:1}
.cta__title{font-size:clamp(2rem,1.3rem + 2.8vw,3.5rem);max-width:20ch;color:var(--on-dark)}
.cta__text{margin-top:1rem;max-width:56ch;color:var(--on-dark-muted);font-size:1.12rem}
.cta :focus-visible,.site-footer :focus-visible,.story :focus-visible,.stats--dark :focus-visible{outline-color:#fff}
@media (min-width:860px){.cta__panel{flex-direction:row;align-items:center}}

/* Kontakt */
.contact__grid{display:grid;gap:clamp(32px,5vw,72px);align-items:start}
@media (min-width:900px){.contact__grid:not(.contact__grid--single){grid-template-columns:1fr 1fr}}
.contact__info .prose{margin-top:1.1rem}
.contact__list{list-style:none;display:grid;gap:1.1rem;margin-top:1.8rem}
.contact__list li{display:flex;gap:1rem;align-items:flex-start}
.contact__list .icon{color:var(--link);margin-top:.2rem}
.contact__label{display:block;font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.contact__list address{font-style:normal}
.contact__list a{color:var(--text);font-weight:600}
.form{padding:clamp(22px,3vw,40px);background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow-sm)}
.form fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:1.1rem}
.form fieldset:disabled{opacity:.7}
.field{display:grid;gap:.4rem}
.field label{font-weight:600;font-size:.95rem}
.field input,.field textarea{width:100%;padding:.85rem 1rem;border:1.5px solid var(--muted);border-radius:12px;background:var(--bg);resize:vertical;transition:border-color .2s,box-shadow .2s}
.field input:focus,.field textarea:focus{outline:3px solid var(--focus);outline-offset:1px;border-color:var(--focus)}
.form__note{font-size:.88rem;color:var(--muted)}

/* Kennzahlen: dunkles, kontrastreiches Band */
.stats--dark{position:relative;overflow:clip;background:radial-gradient(60% 120% at 100% 0%,color-mix(in srgb,var(--accent-on-dark) 22%,transparent),transparent 65%),var(--dark);color:var(--on-dark)}
.stats--dark .section__title{color:var(--on-dark)}
.stats--light{background:var(--surface)}
.stats--light .stat{border-top-color:var(--border)}
.stats--light .stat::before{background:var(--accent)}
.stats--light .stat__value{color:var(--link)}
.stats--light .stat__label{color:var(--muted)}
.stats__list{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:clamp(28px,4vw,56px)}
.stat{position:relative;padding-top:1.6rem;border-top:1px solid color-mix(in srgb,var(--on-dark) 22%,transparent)}
.stat::before{content:"";position:absolute;left:0;top:-2px;width:56px;height:3px;border-radius:3px;background:var(--accent-on-dark)}
.stat__value{display:block;font-family:var(--font-display);font-size:clamp(2.6rem,1.7rem + 3.2vw,4.4rem);font-weight:780;letter-spacing:-.04em;line-height:1;color:var(--on-dark);font-variant-numeric:tabular-nums}
.stat__label{display:block;margin-top:.9rem;color:var(--on-dark-muted);font-size:1.05rem;max-width:26ch}
.quote{padding:clamp(26px,3vw,40px);background:var(--card-bg);border:1px solid var(--border);border-radius:var(--radius);margin:0;transition:translate .35s var(--ease),box-shadow .35s var(--ease)}
.quote:hover{translate:0 -4px;box-shadow:var(--shadow-md)}
.quote figure{margin:0;display:grid;gap:1.25rem}
.quote blockquote{margin:0;font-size:1.15rem;line-height:1.6}
.quote blockquote::before{content:"\\201C";display:block;font-family:var(--font-display);font-size:3.6rem;line-height:.8;color:var(--accent-ink)}
.quote figcaption{font-weight:650;color:var(--muted)}

/* Bildstrecke */
.gallery{padding-block:clamp(48px,7vw,112px) clamp(8px,2vw,24px);overflow:clip}
.gallery+.cta{padding-top:clamp(32px,4vw,56px)}
.gallery__heading{font-size:clamp(1.8rem,1.2rem + 2.2vw,3rem);margin-bottom:clamp(20px,3vw,40px)}
.gallery__viewport{overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;padding-inline:var(--gutter)}
.gallery__viewport::-webkit-scrollbar{display:none}
.gallery__track{list-style:none;display:flex;align-items:center;gap:clamp(12px,1.6vw,24px);width:max-content;padding-block:34px}
.gallery__item{flex:none;width:clamp(240px,29vw,430px);aspect-ratio:4/5;border-radius:var(--radius);overflow:hidden;scroll-snap-align:start;background:var(--surface-2);box-shadow:var(--shadow-md)}
.gallery__item--1{aspect-ratio:1/1}
.gallery__item--2{aspect-ratio:4/5}
.gallery__img{width:100%;height:100%;object-fit:cover;transition:scale .9s var(--ease)}
.gallery__item:hover .gallery__img{scale:1.06}
@media (prefers-reduced-motion:no-preference){
  .gallery--live .gallery__viewport{overflow:hidden}
  .gallery--live .gallery__track{transform:translate3d(var(--gx,0px),0,0);will-change:transform}
  .gallery--live .gallery__item--0{translate:0 calc((.5 - var(--gp,.5)) * 56px)}
  .gallery--live .gallery__item--1{translate:0 calc((var(--gp,.5) - .5) * 56px)}
  .gallery--live .gallery__item--2{translate:0 calc((.5 - var(--gp,.5)) * 24px)}
}

/* Footer */
.site-footer{background:var(--dark);color:var(--on-dark-muted);padding-top:clamp(56px,7vw,104px)}
.site-footer a{color:var(--on-dark)}
.footer__grid{display:grid;gap:36px;padding-bottom:clamp(32px,4vw,56px)}
@media (min-width:760px){.footer__grid{grid-template-columns:1.4fr 1fr 1.2fr 1fr}}
.footer__logo{display:inline-block;margin-bottom:1.1rem;padding:.7rem 1rem;border-radius:var(--radius-sm);background:#fff}
.footer__logoimg{height:44px;width:auto;max-width:200px;object-fit:contain}
.footer__name{font-family:var(--font-display);font-size:1.4rem;font-weight:750;color:var(--on-dark)}
.footer__tag{margin-top:.6rem;max-width:34ch}
.footer__h{font-size:.8rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--on-dark);margin-bottom:1rem}
.footer__col ul{list-style:none;display:grid;gap:.55rem}
.footer__col a{text-decoration:none}
.footer__col a:hover{text-decoration:underline}
.footer__col .contact__label{color:var(--on-dark-muted)}
.footer__col .contact__list{margin-top:0;gap:.9rem}
.footer__col .contact__list .icon{color:var(--accent-on-dark)}
.footer__col .contact__list a{color:var(--on-dark);font-weight:500}
.footer__bottom{border-top:1px solid color-mix(in srgb,var(--on-dark) 16%,transparent);padding-block:1.4rem;font-size:.9rem}

/* 404 */
.notfound__list{list-style:none;display:flex;flex-wrap:wrap;gap:.6rem;margin:1.75rem 0}
.notfound__list a{display:inline-block;padding:.5rem 1rem;border:1.5px solid var(--border);border-radius:999px;color:var(--text);text-decoration:none}

/* Scroll-Story: ohne JS / reduced motion = normale, untereinander stehende Szenen */
.story{background:var(--dark);color:var(--on-dark);padding-block:var(--section)}
.story__heading{font-size:clamp(2rem,1.3rem + 2.6vw,3.4rem);color:var(--on-dark);max-width:22ch;margin-bottom:clamp(28px,4vw,56px)}
.story__scenes{list-style:none;display:grid;gap:clamp(48px,7vw,96px)}
.story__scene{display:grid;gap:clamp(20px,3vw,40px);align-items:center}
@media (min-width:900px){.story__scene{grid-template-columns:1fr 1fr}}
.story__count{display:block;margin-bottom:1rem;font-size:.85rem;font-weight:700;letter-spacing:.14em;color:var(--accent-on-dark)}
.story__title{font-size:clamp(1.8rem,1.2rem + 2.4vw,3.2rem);color:var(--on-dark);margin-bottom:1rem}
.story__text p{font-size:clamp(1.05rem,1rem + .35vw,1.25rem);color:var(--on-dark-muted);max-width:46ch}
.story .frame{box-shadow:0 30px 60px -30px rgba(0,0,0,.7);border:1px solid color-mix(in srgb,var(--on-dark) 14%,transparent)}
.story__progress{display:none}
@media (prefers-reduced-motion:no-preference){
  .story--live{padding:0}
  .story--live .story__track{height:calc(100vh - var(--header-h) + (var(--n) - 1) * 85vh);height:calc(100svh - var(--header-h) + (var(--n) - 1) * 85svh)}
  .story--live .story__sticky{position:sticky;top:var(--header-h);height:calc(100vh - var(--header-h));height:calc(100svh - var(--header-h));display:flex;align-items:center;overflow:hidden;background:radial-gradient(60% 80% at 100% 0%,color-mix(in srgb,var(--accent-on-dark) 16%,transparent),transparent 70%)}
  .story--live .story__inner{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(12px,2.5vh,28px);height:100%;padding-block:clamp(16px,3.5vh,40px)}
  .story--live .story__heading{margin:0;font-size:clamp(1.15rem,.9rem + 1.2vw,1.9rem);max-width:none;opacity:.92}
  .story--live .story__scenes{display:grid;grid-template-areas:"s";gap:0;align-items:center;min-height:0}
  .story--live .story__scene{grid-area:s;opacity:var(--sv,0);transform:translate3d(0,calc(var(--so,0) * 40px),0);will-change:opacity,transform;pointer-events:none;align-self:center;min-height:0}
  .story--live .story__scene[data-on="1"]{pointer-events:auto}
  .story--live .story__media .frame{transform:scale(calc(.92 + var(--sv,0) * .08))}
  .story--live .story__media .frame img{scale:calc(1.18 - var(--sv,0) * .14)}
  .story--live .story__media .frame{aspect-ratio:auto;height:min(54vh,500px);height:min(54svh,500px)}
  .story--live .story__title{font-size:clamp(2rem,1.2rem + 3vw,4rem)}
  .story--live .story__progress{display:flex;align-items:center;gap:1rem}
  .story__bar{flex:1;height:3px;border-radius:3px;background:color-mix(in srgb,var(--on-dark) 22%,transparent);position:relative;overflow:hidden}
  .story__bar::after{content:"";position:absolute;inset:0;background:var(--accent-on-dark);transform-origin:left center;transform:scaleX(var(--p,0))}
  .story__dots{display:flex;gap:.45rem}
  .story__dot{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--on-dark) 28%,transparent);transition:background-color .3s,transform .3s var(--ease)}
  .story__dot.is-active{background:var(--accent-on-dark);transform:scale(1.35)}
  @media (max-width:899px){.story--live .story__scene{grid-template-columns:1fr;gap:16px}.story--live .story__media{order:-1}.story--live .story__media .frame{height:min(30vh,280px);height:min(30svh,280px)}.story--live .story__title{font-size:clamp(1.5rem,1.2rem + 2vw,2rem)}}
}

/* Scroll-Fortschritt (oben) und Gewerk-Motiv im Seitenhintergrund (fixiert, dezent, unter dem Inhalt) */
.progress{display:none}
.bgfx{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;color:var(--link);opacity:.075}
.bgfx .mf{position:absolute;left:0;top:0;width:100%;height:135%}
.hero__motif{position:absolute;inset:0;z-index:-1;pointer-events:none;color:var(--accent-on-dark);opacity:.6;mix-blend-mode:screen}
.hero--split .hero__motif{color:var(--accent);opacity:.3;mix-blend-mode:normal;-webkit-mask-image:linear-gradient(100deg,transparent 0%,transparent 30%,#000 70%);mask-image:linear-gradient(100deg,transparent 0%,transparent 30%,#000 70%)}
.mf{display:block;width:100%;height:100%;fill:currentColor;stroke:currentColor;stroke-width:1.5}
.mf .m-rise,.mf .m-fall{transform:translate(var(--x),var(--y0)) scale(var(--s))}
.mf .m-fall path+path{stroke-width:1}
.mf .m-drift{stroke-width:2;opacity:.55}
.mf .m-trace{opacity:.3}
.mf .m-pulse{stroke-width:2.6;stroke-dasharray:.07 .93;opacity:.95}
.mf .m-blink{opacity:.5}
.mf .m-grid{stroke-width:1;opacity:.28}
.mf .m-draw{stroke-width:2.2}
.mf .m-flicker{opacity:.09;transform-box:fill-box;transform-origin:center}
.mf .m-float{opacity:.32;transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:no-preference){
  html.js .progress{display:block;position:fixed;left:0;right:0;top:0;height:3px;z-index:200;pointer-events:none;background:linear-gradient(90deg,var(--accent),var(--primary));transform-origin:left center;transform:scaleX(var(--sp,0))}
  html.js .bgfx .mf{transform:translate3d(0,calc(var(--sp,0) * -26%),0);will-change:transform}
  .mf .m-rise{animation:m-rise var(--t) linear var(--d) infinite}
  .mf .m-fall{animation:m-fall var(--t) linear var(--d) infinite}
  .mf .m-drift{animation:m-drift var(--t) linear infinite}
  .mf .m-pulse{animation:m-pulse var(--t) linear var(--d) infinite}
  .mf .m-blink{animation:m-blink 2.4s ease-in-out var(--d) infinite}
  .mf .m-draw{stroke-dasharray:1;animation:m-draw var(--t) var(--ease) var(--d) infinite}
  .mf .m-flicker{animation:m-flicker var(--t) ease-in-out var(--d) infinite}
  .mf .m-float{animation:m-float var(--t) ease-in-out var(--d) infinite alternate}
  .is-paused .mf *{animation-play-state:paused}
  .cta__panel::before{animation:ctaDrift 14s ease-in-out infinite alternate}
  @keyframes m-rise{0%{transform:translate(var(--x),860px) scale(var(--s));opacity:0}12%,85%{opacity:1}100%{transform:translate(calc(var(--x) + var(--dx)),-60px) scale(var(--s));opacity:0}}
  @keyframes m-fall{0%{transform:translate(var(--x),-60px) rotate(0deg) scale(var(--s));opacity:0}10%,88%{opacity:1}100%{transform:translate(calc(var(--x) + var(--dx) + 140px),860px) rotate(300deg) scale(var(--s));opacity:0}}
  @keyframes m-drift{to{transform:translateX(-400px)}}
  @keyframes m-pulse{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
  @keyframes m-blink{0%,100%{opacity:.2}50%{opacity:1}}
  @keyframes m-draw{0%{stroke-dashoffset:1}40%,70%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
  @keyframes m-flicker{0%,100%{opacity:.06;transform:scale(1)}50%{opacity:.13;transform:scale(1.08)}}
  @keyframes m-float{to{transform:translate(var(--fx),var(--fy)) scale(1.12)}}
  @keyframes ctaDrift{to{transform:translate3d(70%,45%,0) scale(1.25)}}
  @keyframes iconDraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}

  /* Icons zeichnen sich beim Einblenden selbst; beim Karten-Hover erneut */
  html.js .reveal .icon :is(path,circle,rect,polyline,line,ellipse){stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.3s var(--ease) calc(.25s + min(var(--i,0),4) * 90ms)}
  html.js .reveal.is-in .icon :is(path,circle,rect,polyline,line,ellipse){stroke-dashoffset:0}
  .card:hover .card__icon .icon :is(path,circle,rect,polyline,line,ellipse){stroke-dasharray:1;animation:iconDraw .9s var(--ease)}

  /* Karten: 3D-Neigung zum Zeiger (Werte aus site.js), beim Verlassen weich zurück */
  html.js .card.reveal.is-in{transform:perspective(1000px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))}
  html.js .card.is-tilt{transition:transform .14s linear,translate .35s var(--ease),box-shadow .35s var(--ease),border-color .35s}

  /* Abschnittstitel: Akzentlinie wächst beim Einblenden */
  html.js .reveal .section__title::after{transform:scaleX(0);transition:transform .9s var(--ease) .3s}
  html.js .reveal.is-in .section__title::after{transform:none}

  /* Schritte: Nummer wächst ein, Verbindungslinie zeichnet sich */
  html.js .step.reveal .step__num{transform:scale(.4);opacity:0;transition:transform .8s cubic-bezier(.16,1,.3,1) calc(.15s + min(var(--i,0),4) * 110ms),opacity .4s calc(.15s + min(var(--i,0),4) * 110ms)}
  html.js .step.reveal.is-in .step__num{transform:none;opacity:1}
  html.js .step.reveal::after{transform:scaleX(0);transform-origin:left center;transition:transform 1.1s var(--ease) calc(.5s + min(var(--i,0),4) * 110ms)}
  html.js .step.reveal.is-in::after{transform:none}

  /* Bilder neben Text: Vorhang öffnet sich von unten */
  html.js .tm__media.reveal .frame{clip-path:inset(100% 0 0 0 round var(--radius));transition:clip-path 1.2s var(--ease) .15s}
  html.js .tm__media.reveal.is-in .frame{clip-path:inset(0 0 0 0 round var(--radius))}
}
.section__head .section__title::after,.tm__copy .section__title::after{content:"";display:block;width:72px;height:4px;margin-top:.55em;border-radius:4px;background:linear-gradient(90deg,var(--accent),var(--primary));transform-origin:left center}
.step__num{transition:box-shadow .3s var(--ease)}
.step:hover .step__num{box-shadow:0 0 0 8px color-mix(in srgb,var(--primary) 16%,transparent),0 8px 20px -8px var(--primary)}

/* Reveal-on-scroll: Startzustand nur mit JS und nur bei erlaubter Bewegung (ohne JS ist alles sichtbar) */
@media (prefers-reduced-motion:no-preference){
  html.js .reveal{opacity:0;transform:translateY(18px);transition:opacity .5s var(--ease),transform .5s var(--ease),translate .35s var(--ease),box-shadow .35s var(--ease),border-color .35s;transition-delay:calc(min(var(--i,0),4) * 60ms),calc(min(var(--i,0),4) * 60ms),0s,0s,0s}
  html.js .reveal.is-in{opacity:1;transform:none}
}
@media print{.site-header,.nav-toggle,.skip-link,.progress,.bgfx,.hero__motif,.hero__glow,.hero__cue{display:none}.reveal{opacity:1!important;transform:none!important}.story__track{height:auto!important}.story__sticky{position:static!important;height:auto!important}}
`;
}
