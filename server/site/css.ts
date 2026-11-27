/**
 * assets/site.css. Gestaltungsprinzipien (an LIMpact-Qualität orientiert, ohne dessen Branding):
 * großzügiger Weißraum (fluid Section-Abstände), klare Typo-Hierarchie, weiche Karten mit Schatten,
 * ruhige Bewegung (nur transform/opacity, ease-out), Farben ausschließlich aus Custom-Properties.
 *
 * Schrift: System-Font-Stack. Keine Google-Fonts-Einbindung, damit kein Besucher-IP-Transfer an Dritte
 * stattfindet (Datenschutz, kein Einwilligungsbanner nötig) und keine zusätzliche Anfrage den LCP verzögert.
 */
import type { Theme } from "./color";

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
  --gutter:clamp(20px,5vw,48px);--section:clamp(64px,9vw,128px);--header-h:72px;
  --ease:cubic-bezier(.22,1,.36,1);
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:calc(var(--header-h) + 16px)}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font);font-size:clamp(1rem,.96rem + .2vw,1.0625rem);line-height:1.65;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:clip}
img,svg{display:block;max-width:100%}
img{height:auto}
h1,h2,h3{font-family:var(--font-display);margin:0;letter-spacing:-.022em;line-height:1.1;text-wrap:balance;font-weight:720}
p{margin:0;text-wrap:pretty}
ul,ol{margin:0;padding:0}
a{color:var(--link);text-underline-offset:.2em}
a:hover{text-decoration-thickness:2px}
button,input,textarea{font:inherit;color:inherit}
:focus-visible{outline:3px solid var(--focus);outline-offset:3px;border-radius:6px}
::selection{background:var(--surface-2)}
.visually-hidden{position:absolute!important;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.skip-link{position:fixed;left:16px;top:-80px;z-index:300;background:var(--primary);color:var(--on-primary);padding:.75rem 1.1rem;border-radius:var(--radius-sm);font-weight:600;text-decoration:none;transition:top .2s}
.skip-link:focus{top:12px;outline-color:var(--text)}
main:focus{outline:none}
.container{width:min(100% - 2*var(--gutter),1200px);margin-inline:auto}
.container--narrow{width:min(100% - 2*var(--gutter),820px)}
.icon{width:24px;height:24px;flex:none}
.icon--sm{width:18px;height:18px}

/* Typografie */
.eyebrow{display:inline-flex;align-items:center;gap:.5rem;margin:0 0 1.1rem;font-size:.8rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--accent-ink)}
.eyebrow::before{content:"";width:28px;height:2px;border-radius:2px;background:currentColor}
.lead{font-size:clamp(1.08rem,1rem + .4vw,1.3rem);line-height:1.6;color:var(--muted)}
.section{padding-block:var(--section)}
.tinted{background:var(--surface);--card-bg:var(--bg)}
.section__head{max-width:720px;margin-bottom:clamp(32px,4.5vw,60px)}
.section__title{font-size:clamp(1.85rem,1.3rem + 2.2vw,3.1rem)}
.section__intro{margin-top:1rem}

/* Buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.6rem;min-height:48px;padding:.8rem 1.5rem;border-radius:999px;border:1.5px solid transparent;font-weight:650;font-size:1rem;line-height:1.2;text-decoration:none;cursor:pointer;transition:transform .25s var(--ease),box-shadow .25s var(--ease),background-color .2s}
.btn--primary{background:var(--primary);color:var(--on-primary);box-shadow:0 10px 24px -10px var(--primary)}
.btn--primary:hover{transform:translateY(-2px);box-shadow:0 16px 30px -12px var(--primary);text-decoration:none}
.btn--ghost{border-color:var(--text);color:var(--text);background:transparent}
.btn--ghost:hover{background:var(--surface-2);text-decoration:none}
.btn--light{background:#fff;color:var(--dark)}
.btn--light:hover{transform:translateY(-2px);text-decoration:none}
.btn--sm{min-height:42px;padding:.55rem 1.15rem;font-size:.95rem}
.btn .icon{transition:transform .25s var(--ease)}
.btn:hover .icon{transform:translateX(3px)}

/* Header */
.site-header{position:sticky;top:0;z-index:100;background:color-mix(in srgb,var(--bg) 88%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid transparent;transition:border-color .25s,box-shadow .25s}
.site-header.is-scrolled{border-bottom-color:var(--border);box-shadow:0 8px 24px -18px rgba(11,17,24,.35)}
.header__bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:var(--header-h)}
.brand{display:inline-flex;align-items:center;gap:.7rem;color:var(--text);text-decoration:none;font-weight:750;font-size:1.15rem;letter-spacing:-.01em}
.brand:hover{text-decoration:none}
.brand__mark{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:var(--primary);color:var(--on-primary);font-weight:800;font-size:1.05rem}
.brand__logo{height:40px;width:auto;max-width:180px;object-fit:contain}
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
.nav__link{display:block;padding:.75rem 1rem;border-radius:12px;color:var(--text);font-weight:560;text-decoration:none;white-space:nowrap}
.nav__link:hover{background:var(--surface-2);text-decoration:none}
.nav__link[aria-current="page"]{color:var(--link);background:var(--surface)}
.nav__cta{margin-top:.75rem}
html.js .nav{display:none;position:absolute;left:0;right:0;top:var(--header-h);padding:12px var(--gutter) 24px;background:var(--bg);border-bottom:1px solid var(--border);box-shadow:0 24px 40px -24px rgba(11,17,24,.35)}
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
.page-head{padding-block:clamp(32px,5vw,72px) clamp(24px,3vw,40px)}
.page-head__title{font-size:clamp(2.2rem,1.5rem + 3.4vw,4rem);max-width:18ch;letter-spacing:-.03em}
.page-head__lead{margin-top:1.25rem;max-width:62ch}
.page-head+.section{padding-top:clamp(24px,3vw,48px)}

/* Hero */
.hero{position:relative;padding-block:clamp(40px,7vw,104px) clamp(56px,8vw,120px);background:radial-gradient(60% 70% at 92% 0%,color-mix(in srgb,var(--accent) 17%,transparent),transparent 70%),radial-gradient(55% 60% at 0% 12%,color-mix(in srgb,var(--primary) 12%,transparent),transparent 72%)}
.hero__grid{display:grid;gap:clamp(36px,5vw,72px);align-items:center}
.hero__title{font-size:clamp(2.45rem,1.5rem + 4.3vw,4.9rem);letter-spacing:-.034em;line-height:1.02;font-weight:760}
.hero__lead{margin-top:1.5rem;max-width:58ch}
.hero__actions{display:flex;flex-wrap:wrap;gap:.9rem;margin-top:2.1rem}
.hero__frame,.frame{position:relative;border-radius:calc(var(--radius) + 6px);overflow:hidden;box-shadow:var(--shadow-lg);aspect-ratio:4/3;background:var(--surface-2)}
.frame{border-radius:var(--radius);box-shadow:var(--shadow-md)}
.hero__frame img,.frame img{width:100%;height:100%;object-fit:cover}
.hero__media{position:relative}
.hero__media::before{content:"";position:absolute;inset:-14px -14px 14px 14px;border:2px solid var(--accent);border-radius:calc(var(--radius) + 14px);opacity:.35;z-index:-1}
@media (min-width:960px){.hero--media .hero__grid{grid-template-columns:1.08fr .92fr}.hero__frame{aspect-ratio:5/6}}

/* Karten */
.grid{list-style:none;display:grid;gap:clamp(16px,2vw,26px)}
.grid--cards{grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
/* 4 Karten: 2x2 statt 3+1 (keine verwaiste Einzelkarte) */
@media (min-width:760px){.grid--cards-2{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:960px){.grid--cards:not(.grid--cards-2){grid-template-columns:repeat(3,minmax(0,1fr))}}
.grid--quotes{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
.card{padding:clamp(24px,2.6vw,36px);background:var(--card-bg);border:1px solid var(--border);border-radius:var(--radius);transition:translate .35s var(--ease),box-shadow .35s var(--ease)}
.card:hover{translate:0 -4px;box-shadow:var(--shadow-md)}
.card__icon{display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:var(--surface-2);color:var(--link);margin-bottom:1.25rem}
.card__icon .icon{width:26px;height:26px}
.card__title{font-size:1.25rem;letter-spacing:-.012em;margin-bottom:.6rem}
.card__text{color:var(--muted)}

/* Text + Medien */
.tm__grid{display:grid;gap:clamp(32px,5vw,72px);align-items:center}
.tm--text .tm__grid{max-width:820px}
.prose p+p{margin-top:1.15em}
.prose .lead{color:var(--text);font-size:clamp(1.12rem,1.04rem + .4vw,1.32rem)}
.tm__copy .section__title{margin-bottom:1.4rem}
@media (min-width:960px){.tm:not(.tm--text) .tm__grid{grid-template-columns:1fr 1fr}.tm--reverse .tm__media{order:-1}}

/* Schritte */
.steps__list{list-style:none;display:grid;gap:clamp(20px,2.4vw,32px);counter-reset:s}
@media (min-width:760px){.steps__list{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}}
.step{position:relative;display:flex;flex-direction:column;gap:1rem}
.step__num{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--primary);color:var(--on-primary);font-weight:780;font-size:1.15rem;box-shadow:0 8px 20px -8px var(--primary)}
.step__title{font-size:1.2rem;margin-bottom:.4rem}
.step__body p{color:var(--muted)}
@media (min-width:760px){.step:not(:last-child)::after{content:"";position:absolute;top:24px;left:64px;right:-16px;height:2px;background:linear-gradient(90deg,var(--border),transparent)}}

/* FAQ */
.faq__list{border-top:1px solid var(--border)}
.faq__item{border-bottom:1px solid var(--border)}
.faq__summary{display:flex;align-items:center;justify-content:space-between;gap:1.5rem;min-height:56px;padding:1.2rem 0;cursor:pointer;list-style:none}
.faq__summary::-webkit-details-marker{display:none}
.faq__q{font-size:clamp(1.05rem,1rem + .3vw,1.22rem);font-weight:650;letter-spacing:-.01em}
.faq__chev{flex:none;width:12px;height:12px;border-right:2px solid var(--link);border-bottom:2px solid var(--link);transform:rotate(45deg) translate(-2px,-2px);transition:transform .3s var(--ease)}
.faq__item[open] .faq__chev{transform:rotate(-135deg) translate(-2px,-2px)}
.faq__a{padding:0 3rem 1.5rem 0;color:var(--muted)}
.faq__a p+p{margin-top:.8em}
@media (prefers-reduced-motion:no-preference){.faq__item[open] .faq__a{animation:faqIn .4s var(--ease)}@keyframes faqIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}}

/* CTA */
.cta__panel{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:1.75rem;padding:clamp(32px,6vw,76px);border-radius:calc(var(--radius) + 10px);background:radial-gradient(70% 120% at 100% 0%,color-mix(in srgb,var(--accent-on-dark) 30%,transparent),transparent 65%),var(--dark);color:var(--on-dark);box-shadow:var(--shadow-lg)}
.cta__title{font-size:clamp(1.8rem,1.3rem + 2vw,2.8rem);max-width:20ch;color:var(--on-dark)}
.cta__text{margin-top:.9rem;max-width:56ch;color:var(--on-dark-muted);font-size:1.1rem}
.cta :focus-visible,.site-footer :focus-visible,.story :focus-visible{outline-color:#fff}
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
.form{padding:clamp(22px,3vw,36px);background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow-sm)}
.form fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:1.1rem}
.form fieldset:disabled{opacity:.7}
.field{display:grid;gap:.4rem}
.field label{font-weight:600;font-size:.95rem}
.field input,.field textarea{width:100%;padding:.85rem 1rem;border:1.5px solid var(--muted);border-radius:12px;background:var(--bg);resize:vertical}
.field input:focus,.field textarea:focus{outline:3px solid var(--focus);outline-offset:1px;border-color:var(--focus)}
.form__note{font-size:.88rem;color:var(--muted)}

/* Kennzahlen + Stimmen */
.stats__list{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:clamp(20px,3vw,40px)}
.stat{padding-top:1.25rem;border-top:3px solid var(--accent)}
.stat__value{display:block;font-family:var(--font-display);font-size:clamp(2.3rem,1.6rem + 3vw,3.8rem);font-weight:780;letter-spacing:-.03em;line-height:1;color:var(--link)}
.stat__label{display:block;margin-top:.6rem;color:var(--muted)}
.quote{padding:clamp(24px,3vw,36px);background:var(--card-bg);border:1px solid var(--border);border-radius:var(--radius);margin:0}
.quote figure{margin:0;display:grid;gap:1.25rem}
.quote blockquote{margin:0;font-size:1.12rem;line-height:1.6}
.quote blockquote::before{content:"\\201C";display:block;font-family:var(--font-display);font-size:3.2rem;line-height:.8;color:var(--accent-ink)}
.quote figcaption{font-weight:650;color:var(--muted)}

/* Footer */
.site-footer{background:var(--dark);color:var(--on-dark-muted);padding-top:clamp(48px,6vw,88px)}
.site-footer a{color:var(--on-dark)}
.footer__grid{display:grid;gap:36px;padding-bottom:clamp(32px,4vw,56px)}
@media (min-width:760px){.footer__grid{grid-template-columns:1.4fr 1fr 1.2fr 1fr}}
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
.story__heading{font-size:clamp(1.85rem,1.3rem + 2.2vw,3.1rem);color:var(--on-dark);max-width:22ch;margin-bottom:clamp(28px,4vw,56px)}
.story__scenes{list-style:none;display:grid;gap:clamp(48px,7vw,96px)}
.story__scene{display:grid;gap:clamp(20px,3vw,40px);align-items:center}
@media (min-width:900px){.story__scene{grid-template-columns:1fr 1fr}}
.story__count{display:block;margin-bottom:1rem;font-size:.85rem;font-weight:700;letter-spacing:.14em;color:var(--accent-on-dark)}
.story__title{font-size:clamp(1.7rem,1.2rem + 2.2vw,2.9rem);color:var(--on-dark);margin-bottom:1rem}
.story__text p{font-size:clamp(1.05rem,1rem + .35vw,1.25rem);color:var(--on-dark-muted);max-width:46ch}
.story .frame{box-shadow:0 30px 60px -30px rgba(0,0,0,.7);border:1px solid color-mix(in srgb,var(--on-dark) 14%,transparent)}
.story__progress{display:none}
@media (prefers-reduced-motion:no-preference){
  .story--live{padding:0}
  .story--live .story__track{height:calc(100vh - var(--header-h) + (var(--n) - 1) * 85vh);height:calc(100svh - var(--header-h) + (var(--n) - 1) * 85svh)}
  .story--live .story__sticky{position:sticky;top:var(--header-h);height:calc(100vh - var(--header-h));height:calc(100svh - var(--header-h));display:flex;align-items:center;overflow:hidden}
  .story--live .story__inner{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(12px,2.5vh,28px);height:100%;padding-block:clamp(16px,3.5vh,40px)}
  .story--live .story__heading{margin:0;font-size:clamp(1.15rem,.9rem + 1.2vw,1.9rem);max-width:none;opacity:.92}
  .story--live .story__scenes{display:grid;grid-template-areas:"s";gap:0;align-items:center;min-height:0}
  .story--live .story__scene{grid-area:s;opacity:var(--sv,0);transform:translate3d(0,calc(var(--so,0) * 40px),0);will-change:opacity,transform;pointer-events:none;align-self:center;min-height:0}
  .story--live .story__scene[data-on="1"]{pointer-events:auto}
  .story--live .story__media .frame{transform:scale(calc(.93 + var(--sv,0) * .07))}
  .story--live .story__media .frame{aspect-ratio:auto;height:min(52vh,460px);height:min(52svh,460px)}
  .story--live .story__progress{display:flex;align-items:center;gap:1rem}
  .story__bar{flex:1;height:3px;border-radius:3px;background:color-mix(in srgb,var(--on-dark) 22%,transparent);position:relative;overflow:hidden}
  .story__bar::after{content:"";position:absolute;inset:0;background:var(--accent-on-dark);transform-origin:left center;transform:scaleX(var(--p,0))}
  .story__dots{display:flex;gap:.45rem}
  .story__dot{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--on-dark) 28%,transparent);transition:background-color .3s,transform .3s var(--ease)}
  .story__dot.is-active{background:var(--accent-on-dark);transform:scale(1.35)}
  @media (max-width:899px){.story--live .story__scene{grid-template-columns:1fr;gap:16px}.story--live .story__media{order:-1}.story--live .story__media .frame{height:min(30vh,280px);height:min(30svh,280px)}.story--live .story__title{font-size:clamp(1.5rem,1.2rem + 2vw,2rem)}}
}

/* Reveal-on-scroll: Startzustand nur mit JS und nur bei erlaubter Bewegung (ohne JS ist alles sichtbar) */
@media (prefers-reduced-motion:no-preference){
  html.js .reveal{opacity:0;transform:translateY(24px);transition:opacity .8s var(--ease),transform .8s var(--ease),translate .35s var(--ease),box-shadow .35s var(--ease);transition-delay:calc(var(--i,0) * 90ms),calc(var(--i,0) * 90ms),0s,0s}
  html.js .reveal.is-in{opacity:1;transform:none}
}
@media print{.site-header,.nav-toggle,.skip-link{display:none}.reveal{opacity:1!important;transform:none!important}.story__track{height:auto!important}.story__sticky{position:static!important;height:auto!important}}
`;
}
