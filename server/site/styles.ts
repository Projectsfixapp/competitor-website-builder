/**
 * Designstile (D-011): eine Stil-Ebene, die NACH der Basis-CSS (css.ts) in assets/site.css landet.
 *
 * Regeln:
 *  - Nur Overrides auf bestehende Klassen und Custom-Properties, kein neues Markup.
 *    Ausnahme D-016: die Glas-Stile bekommen die Glas-Leiste (blocks/glassNav.ts, eigenes Markup + JS).
 *  - Farben kommen weiter aus dem WCAG-geprüften Theme (color.ts). Dunkle Stile ersetzen nur Hintergrund und
 *    Textfarbe VOR buildTheme, damit alle abgeleiteten Kontraste neu berechnet werden.
 *  - Schriften nur aus System-Stacks (keine Fremd-Fonts, kein IP-Transfer an Dritte, siehe css.ts).
 *  - Bewegung nur unter prefers-reduced-motion:no-preference.
 *  - Kein Stil gesetzt → leere Ebene, Altbestand baut byte-gleich.
 */
import { type DesignStyleId, designStyleInfo } from "../../shared/designStyles";
import { GLASS_NAV_CSS } from "./blocks/glassNav";
import { type BrandColors, contrastRatio, ensureContrast } from "./color";

const DARK_BG: Partial<Record<DesignStyleId, string>> = {
  "glass-extreme": "#070812",
  futuristic: "#04060c",
  "ai-dark": "#0a0a0f",
};
const DARK_TEXT = "#f3f5fa";

/** Markenfarben an den Stil anpassen (nur dunkle Stile). Ergebnis geht in buildTheme. */
export function styleColors(colors: BrandColors, style: DesignStyleId | undefined): BrandColors {
  if (!style || !designStyleInfo(style).dark) return colors;
  const background = DARK_BG[style] ?? "#0a0a0f";
  // Buttons/Flächen in Markenfarbe müssen sich auf dem dunklen Grund abheben (WCAG 1.4.11: 3:1).
  const lift = (c: string) => (contrastRatio(c, background) >= 3 ? c : ensureContrast(c, background, 3));
  return { primary: lift(colors.primary), accent: lift(colors.accent), background, text: DARK_TEXT };
}

const SERIF = `"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,"Times New Roman",serif`;
const DIDONE = `Didot,"Bodoni 72","Bodoni MT","Iowan Old Style","Palatino Linotype",Georgia,serif`;
const MONO = `ui-monospace,"SF Mono","Cascadia Code","Segoe UI Mono",Menlo,Consolas,monospace`;
const HEAVY = `"Arial Black","Helvetica Neue",Arial,system-ui,sans-serif`;

const CSS: Record<DesignStyleId, string> = {
  minimal: `
:root{--radius:12px;--radius-sm:8px;--shadow-md:none;--shadow-lg:none;--section:clamp(84px,11vw,172px)}
h1,h2,h3{font-weight:620;letter-spacing:-.032em}
.hero--immersive .hero__title{font-weight:650}
.hero--split{background:none}
.hero--split .hero__title,.page-head__title{font-weight:600}
.eyebrow{color:var(--muted);font-weight:600;letter-spacing:.2em}
.eyebrow::before{width:20px;height:1px}
.btn{border-radius:10px;font-weight:600}
.btn--primary,.btn--primary:hover,.btn--accent,.btn--accent:hover{box-shadow:none}
.tinted{background:var(--bg);border-block:1px solid var(--border)}
.card{background:transparent;border-radius:14px}
.card:hover{translate:0 -2px;box-shadow:none;border-color:var(--text)}
.card::after{display:none}
.card__icon{width:48px;height:48px;border-radius:10px;background:transparent;border:1px solid var(--border)}
.card:hover .card__icon{background:transparent;color:var(--link);transform:none;box-shadow:none}
.section__head .section__title::after,.tm__copy .section__title::after{width:44px;height:1px;background:var(--text)}
.hero__media::before{display:none}
.frame,.hero__frame,.gallery__item{box-shadow:none}
.cta__panel::before,.cta__panel::after{display:none}
.step__num{box-shadow:none}
.bgfx{display:none}
.icon{stroke-width:1.5}
`,
  luxury: `
:root{--font-display:${DIDONE};--radius:2px;--radius-sm:2px}
h1,h2,h3{font-weight:500;letter-spacing:-.012em}
.hero--immersive .hero__title,.hero--split .hero__title,.page-head__title{font-weight:400;letter-spacing:-.018em}
.eyebrow{font-weight:500;font-size:.72rem;letter-spacing:.34em}
.eyebrow::before{width:52px;height:1px}
.brand{font-family:var(--font-display);font-weight:500;letter-spacing:.05em}
.nav__link{text-transform:uppercase;letter-spacing:.14em;font-size:.78rem;font-weight:500}
.btn{border-radius:0;padding:1rem 2.2rem;text-transform:uppercase;letter-spacing:.18em;font-size:.78rem;font-weight:600}
.section__head{margin-inline:auto;text-align:center}
.section__head .section__title::after{margin-inline:auto}
.section__head .section__title::after,.tm__copy .section__title::after{width:96px;height:1px;background:var(--accent)}
.card{border-color:color-mix(in srgb,var(--accent) 38%,var(--border))}
.card::before{height:1px}
.card__icon{border-radius:50%;background:transparent;border:1px solid var(--accent);color:var(--accent-ink)}
.card:hover .card__icon{background:transparent;color:var(--accent-ink);transform:none;box-shadow:none}
.card__title{font-weight:500;font-size:clamp(1.3rem,1.15rem + .5vw,1.6rem)}
.hero--split{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 12%,var(--bg)),var(--bg) 85%)}
.hero__media::before{inset:-18px 18px 18px -18px;border-width:1px;border-radius:0;opacity:.8}
.hero__frame{padding:10px;background:var(--bg);border:1px solid var(--accent)}
.frame,.hero__frame,.gallery__item{border-radius:0}
.stat__value{font-weight:400}
.quote blockquote{font-family:var(--font-display);font-size:1.4rem;font-style:italic}
.step__num{background:transparent;color:var(--accent-ink);border:1px solid var(--accent);box-shadow:none;font-family:var(--font-display);font-weight:400}
.faq__q{font-family:var(--font-display);font-weight:500}
.bgfx{opacity:.04}
.icon{stroke-width:1.25}
`,
  glass: `
:root{--radius:26px;--glass:color-mix(in srgb,#fff 54%,transparent);--glass-edge:color-mix(in srgb,#fff 75%,transparent)}
body{background:radial-gradient(52% 48% at 4% 2%,color-mix(in srgb,var(--primary) 42%,transparent),transparent 70%),radial-gradient(48% 46% at 100% 18%,color-mix(in srgb,var(--accent) 46%,transparent),transparent 72%),radial-gradient(56% 50% at 40% 104%,color-mix(in srgb,var(--primary) 26%,transparent),transparent 70%),var(--bg);background-attachment:fixed}
.hero--split .hero__copy{padding:clamp(24px,3vw,44px);border-radius:30px;background:var(--glass);border:1px solid var(--glass-edge);-webkit-backdrop-filter:blur(20px) saturate(1.7);backdrop-filter:blur(20px) saturate(1.7);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 90%,transparent),0 26px 60px -30px color-mix(in srgb,var(--primary) 45%,transparent)}
.hero__media::before{border-color:var(--glass-edge);opacity:1;background:color-mix(in srgb,#fff 22%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.tinted{background:color-mix(in srgb,var(--surface) 40%,transparent)}
.hero--split{background:transparent}
.site-header{background:color-mix(in srgb,#fff 42%,transparent);-webkit-backdrop-filter:blur(22px) saturate(1.8);backdrop-filter:blur(22px) saturate(1.8)}
.site-header.is-scrolled{border-bottom-color:var(--glass-edge)}
.card,.quote,.form{background:var(--glass);border:1px solid var(--glass-edge);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 85%,transparent),0 22px 50px -26px color-mix(in srgb,var(--primary) 40%,transparent)}
.card:hover{border-color:var(--glass-edge)}
.card__icon{background:color-mix(in srgb,#fff 62%,transparent);border:1px solid var(--glass-edge)}
.btn--primary{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 40%,transparent),0 12px 28px -12px var(--primary)}
.btn--ghost{background-color:color-mix(in srgb,#fff 40%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.frame,.hero__frame{border:1px solid var(--glass-edge)}
.cta__panel{border:1px solid color-mix(in srgb,#fff 22%,transparent)}
.bgfx{opacity:.05}
.gnav{--gn-bg:color-mix(in srgb,#fff 46%,transparent);--gn-edge:color-mix(in srgb,#fff 72%,transparent);--gn-shine:color-mix(in srgb,#fff 92%,transparent);--gn-pill:color-mix(in srgb,#fff 64%,transparent)}
${GLASS_NAV_CSS}`,
  "glass-extreme": `
:root{--radius:30px;--lg:color-mix(in srgb,#fff 8%,transparent);--lg-edge:color-mix(in srgb,#fff 20%,transparent);--lg-shine:color-mix(in srgb,#fff 38%,transparent)}
body::before{content:"";position:fixed;inset:-25%;z-index:-2;pointer-events:none;background:radial-gradient(32% 28% at 18% 22%,color-mix(in srgb,var(--primary) 60%,transparent),transparent 70%),radial-gradient(30% 28% at 82% 28%,color-mix(in srgb,var(--accent) 55%,transparent),transparent 70%),radial-gradient(38% 32% at 52% 88%,color-mix(in srgb,var(--link) 40%,transparent),transparent 72%);filter:blur(40px);opacity:.9}
@media (prefers-reduced-motion:no-preference){body::before{animation:aurora 26s ease-in-out infinite alternate}@keyframes aurora{50%{transform:translate3d(4%,-3%,0) rotate(6deg) scale(1.06)}to{transform:translate3d(-4%,3%,0) rotate(-5deg) scale(1.1)}}}
.tinted{background:color-mix(in srgb,#fff 3%,transparent)}
.hero--split{background:transparent}
.site-header{background:color-mix(in srgb,var(--bg) 38%,transparent);-webkit-backdrop-filter:blur(26px) saturate(1.9);backdrop-filter:blur(26px) saturate(1.9);box-shadow:inset 0 -1px 0 var(--lg-edge)}
.card,.quote,.form,.cta__panel{background:linear-gradient(135deg,color-mix(in srgb,#fff 13%,transparent),color-mix(in srgb,#fff 3%,transparent));border:1px solid var(--lg-edge);-webkit-backdrop-filter:blur(24px) saturate(1.9) brightness(1.08);backdrop-filter:blur(24px) saturate(1.9) brightness(1.08);box-shadow:inset 0 1px 0 var(--lg-shine),inset 0 -1px 0 color-mix(in srgb,#fff 6%,transparent),inset 0 0 28px color-mix(in srgb,#fff 5%,transparent),0 34px 70px -34px rgba(0,0,0,.75)}
.card::before{inset:0;width:auto;height:auto;border-radius:inherit;background:linear-gradient(115deg,var(--lg-shine) 0%,transparent 26%,transparent 70%,color-mix(in srgb,#fff 12%,transparent) 100%);transform:none;opacity:.55}
.card:hover::before{transform:none;opacity:.9}
.card:hover{border-color:color-mix(in srgb,#fff 34%,transparent);box-shadow:inset 0 1px 0 var(--lg-shine),0 40px 80px -36px color-mix(in srgb,var(--primary) 70%,transparent)}
.card__icon{background:color-mix(in srgb,#fff 10%,transparent);border:1px solid var(--lg-edge);box-shadow:inset 0 1px 0 var(--lg-shine)}
.cta__panel::before,.cta__panel::after{display:none}
.hero .hero__copy{padding:clamp(22px,3vw,44px);border-radius:34px;background:linear-gradient(135deg,color-mix(in srgb,#fff 14%,transparent),color-mix(in srgb,#fff 4%,transparent));border:1px solid var(--lg-edge);-webkit-backdrop-filter:blur(22px) saturate(1.8);backdrop-filter:blur(22px) saturate(1.8);box-shadow:inset 0 1px 0 var(--lg-shine),0 40px 90px -40px rgba(0,0,0,.8)}
.btn{-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.btn--primary,.btn--accent{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 45%,transparent),0 12px 34px -10px var(--primary)}
.btn--ghost{background-color:var(--lg);border-color:var(--lg-edge)}
.frame,.hero__frame,.gallery__item{border:1px solid var(--lg-edge)}
.icon{stroke-width:1.6}
.bgfx{opacity:.08}
.gnav{--gn-bg:linear-gradient(160deg,color-mix(in srgb,#fff 14%,transparent),color-mix(in srgb,#fff 4%,transparent)),color-mix(in srgb,var(--bg) 42%,transparent);--gn-edge:color-mix(in srgb,#fff 18%,transparent);--gn-shine:color-mix(in srgb,#fff 36%,transparent);--gn-pill:color-mix(in srgb,#fff 13%,transparent)}
${GLASS_NAV_CSS}`,
  magazine: `
:root{--font-display:${SERIF};--radius:0px;--radius-sm:0px}
h1,h2,h3{font-weight:600;letter-spacing:-.018em}
.hero--immersive .hero__title,.hero--split .hero__title,.page-head__title{font-weight:700;letter-spacing:-.035em;line-height:.98}
.hero--split{background:none;border-top:6px solid var(--text)}
.section__title{font-size:clamp(2.2rem,1.3rem + 3.4vw,4.3rem)}
.section__head{border-top:3px solid var(--text);padding-top:1.3rem}
.section__head .section__title::after,.tm__copy .section__title::after{display:none}
.eyebrow{color:var(--text);letter-spacing:.22em}
.eyebrow::before{width:10px;height:10px;border-radius:0;background:var(--accent)}
.hero--immersive .hero__eyebrow{color:#fff}
.prose>p:first-child::first-letter{float:left;font-family:var(--font-display);font-size:4.3em;line-height:.8;padding:.08em .1em 0 0;color:var(--accent-ink);font-weight:600}
@media (min-width:960px){.tm--text .tm__grid{max-width:none}.tm--text .prose{columns:2;column-gap:3.5rem;column-rule:1px solid var(--border)}}
.btn{border-radius:0;font-weight:600}
.card{padding-inline:0;background:transparent;border:0;border-top:2px solid var(--text);border-radius:0}
.card:hover{translate:none;box-shadow:none}
.card::before,.card::after{display:none}
.card__icon{width:auto;height:auto;background:transparent;color:var(--accent-ink)}
.card:hover .card__icon{background:transparent;color:var(--accent-ink);transform:none;box-shadow:none}
.card__no{font-family:var(--font-display);font-size:2.4rem;font-weight:400;opacity:1;color:var(--text)}
.card__title{font-family:var(--font-display);font-weight:600}
.frame,.hero__frame,.gallery__item{border-radius:0;box-shadow:none}
.hero__media::before{display:none}
.quote{background:transparent;border:0;border-block:1px solid var(--text);border-radius:0;padding-inline:0}
.quote blockquote{font-family:var(--font-display);font-size:1.5rem;font-style:italic}
.step__num{width:auto;height:auto;border-radius:0;background:transparent;color:var(--text);font-family:var(--font-display);font-size:2.2rem;font-weight:500;box-shadow:none}
.faq__q{font-family:var(--font-display);font-weight:600}
.cta__panel{border-radius:0}
.bgfx{display:none}
.icon{stroke-width:1.4}
`,
  commerce: `
:root{--radius:16px;--radius-sm:10px}
h1,h2,h3{font-weight:820;letter-spacing:-.036em}
.eyebrow{padding:.38rem .85rem;border-radius:999px;background:var(--surface-2);letter-spacing:.06em;font-size:.76rem}
.eyebrow::before{display:none}
.hero--immersive .hero__eyebrow{background:color-mix(in srgb,#fff 16%,transparent);color:#fff}
.site-header{background:var(--bg);border-bottom-color:var(--border)}
.hero--split{background:linear-gradient(180deg,var(--surface-2),var(--bg) 92%)}
.hero--split .hero__title,.page-head__title{font-weight:860;letter-spacing:-.045em}
.hero__media::before{display:none}
.hero__frame{padding:14px;background:#fff;border-radius:22px;box-shadow:0 1px 2px rgba(11,17,24,.08),0 30px 60px -28px color-mix(in srgb,var(--primary) 55%,transparent)}
.hero__frame img{border-radius:12px}
.btn{border-radius:12px;font-weight:760;min-height:56px;padding-inline:1.9rem}
.btn--primary{box-shadow:0 3px 0 color-mix(in srgb,var(--primary) 68%,#000),0 14px 26px -14px var(--primary)}
.btn--primary:hover{transform:translateY(-1px);box-shadow:0 4px 0 color-mix(in srgb,var(--primary) 68%,#000),0 18px 30px -14px var(--primary)}
.card{box-shadow:var(--shadow-sm)}
.card:hover{translate:0 -4px}
.card::before{height:4px}
.card__icon{border-radius:14px}
.card__title{font-weight:760}
.step__num{border-radius:14px}
.stat__value{font-weight:850}
.bgfx{opacity:.05}
.icon{stroke-width:2}
`,
  futuristic: `
:root{--radius:4px;--radius-sm:4px}
body{background:linear-gradient(color-mix(in srgb,var(--link) 7%,transparent) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,color-mix(in srgb,var(--link) 7%,transparent) 1px,transparent 1px) 0 0/48px 48px,var(--bg);background-attachment:fixed}
h1,h2,h3{text-transform:uppercase;font-weight:800;letter-spacing:.005em}
.hero--immersive .hero__title{text-shadow:0 0 34px color-mix(in srgb,var(--accent-on-dark) 50%,transparent)}
.eyebrow{font-family:${MONO};letter-spacing:.2em;color:var(--link)}
.eyebrow::before{content:"//";width:auto;height:auto;background:none}
.site-header{background:color-mix(in srgb,var(--bg) 80%,transparent);border-bottom-color:color-mix(in srgb,var(--link) 28%,transparent)}
.nav__link{font-family:${MONO};font-size:.88rem;text-transform:uppercase;letter-spacing:.08em}
.btn{border-radius:2px;text-transform:uppercase;letter-spacing:.12em;font-size:.86rem}
.btn--primary,.btn--primary:hover{box-shadow:0 0 0 1px var(--link),0 0 26px -4px var(--link)}
.card{border-radius:0;background:color-mix(in srgb,var(--surface) 82%,transparent);border-color:color-mix(in srgb,var(--link) 30%,var(--border));clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)}
.card:hover{box-shadow:none;border-color:var(--link)}
.card::before{background:var(--link);box-shadow:0 0 14px var(--link)}
.card__icon{border-radius:0;background:transparent;border:1px solid var(--link);color:var(--link)}
.card__no{font-family:${MONO}}
.section__head .section__title::after,.tm__copy .section__title::after{background:var(--link);box-shadow:0 0 14px var(--link)}
.stat__value{font-family:${MONO};text-shadow:0 0 22px color-mix(in srgb,var(--accent-on-dark) 55%,transparent)}
.step__num{border-radius:0;background:transparent;border:1px solid var(--link);color:var(--link);font-family:${MONO};box-shadow:0 0 20px -4px var(--link)}
.frame,.hero__frame,.gallery__item{border-radius:0}
.hero__media::before{border-radius:0}
.faq__list,.faq__item{border-color:color-mix(in srgb,var(--link) 26%,transparent)}
.bgfx{opacity:.12}
.icon{stroke-width:1.6}
`,
  "ai-dark": `
:root{--radius:16px;--radius-sm:12px}
body{background:radial-gradient(64% 42% at 50% -12%,color-mix(in srgb,var(--primary) 32%,transparent),transparent 72%) no-repeat,var(--bg)}
h1,h2,h3{font-weight:650;letter-spacing:-.042em}
.hero--immersive .hero__title{text-shadow:0 0 60px color-mix(in srgb,var(--primary) 45%,transparent)}
.eyebrow{padding:.32rem .8rem;border:1px solid var(--border);border-radius:999px;background:color-mix(in srgb,var(--surface) 60%,transparent);color:var(--muted);letter-spacing:.12em}
.eyebrow::before{width:6px;height:6px;border-radius:50%;background:var(--link);box-shadow:0 0 10px var(--link)}
.hero--immersive .hero__eyebrow{color:#fff;border-color:color-mix(in srgb,#fff 25%,transparent);background:color-mix(in srgb,#000 30%,transparent)}
.site-header{background:color-mix(in srgb,var(--bg) 72%,transparent);border-bottom-color:color-mix(in srgb,var(--text) 9%,transparent)}
.btn{border-radius:10px}
.btn--primary,.btn--primary:hover{box-shadow:inset 0 0 0 1px color-mix(in srgb,#fff 16%,transparent),0 8px 32px -8px var(--primary)}
.tinted{background:color-mix(in srgb,var(--text) 2.5%,transparent)}
.card{background:linear-gradient(180deg,color-mix(in srgb,var(--text) 5%,transparent),color-mix(in srgb,var(--text) 1.5%,transparent));border-color:color-mix(in srgb,var(--text) 11%,transparent)}
.card:hover{border-color:color-mix(in srgb,var(--link) 50%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--link) 22%,transparent),0 30px 60px -30px color-mix(in srgb,var(--primary) 65%,transparent)}
.card__icon{border-radius:12px;background:color-mix(in srgb,var(--text) 6%,transparent);border:1px solid color-mix(in srgb,var(--text) 12%,transparent);color:var(--link)}
.cta__panel{border:1px solid color-mix(in srgb,var(--text) 11%,transparent)}
.frame,.hero__frame{border:1px solid color-mix(in srgb,var(--text) 10%,transparent)}
.bgfx{opacity:.06}
.icon{stroke-width:1.6}
`,
  brutalism: `
:root{--radius:0px;--radius-sm:0px;--font-display:${HEAVY};--hard:6px 6px 0 var(--text)}
h1,h2,h3{text-transform:uppercase;font-weight:900;letter-spacing:-.02em}
.eyebrow{padding:.3rem .6rem;background:var(--text);color:var(--bg);font-family:${MONO};letter-spacing:.1em}
.eyebrow::before{display:none}
.hero--immersive .hero__eyebrow{background:#fff;color:#000}
.site-header{background:var(--bg);border-bottom:3px solid var(--text);-webkit-backdrop-filter:none;backdrop-filter:none}
.site-header.is-scrolled{border-bottom-color:var(--text);box-shadow:none}
.nav__link{border-radius:0;text-transform:uppercase;font-weight:800}
.btn{border-radius:0;border:3px solid var(--text);text-transform:uppercase;font-weight:850;box-shadow:var(--hard)}
.btn--primary,.btn--accent,.btn--light{box-shadow:var(--hard)}
.btn:hover,.btn--primary:hover,.btn--accent:hover,.btn--light:hover{transform:translate(-2px,-2px);box-shadow:8px 8px 0 var(--text)}
.btn:active{transform:translate(4px,4px);box-shadow:2px 2px 0 var(--text)}
.hero--immersive .btn,.cta .btn,.stats--dark .btn{border-color:#fff;box-shadow:6px 6px 0 #fff}
.tinted{background:var(--surface-2)}
.card,.quote,.form{background:var(--bg);border:3px solid var(--text);border-radius:0;box-shadow:var(--hard)}
.card:hover{translate:-3px -3px;border-color:var(--text);box-shadow:9px 9px 0 var(--text)}
.card::before,.card::after{display:none}
.card__icon{border-radius:0;border:3px solid var(--text);background:var(--bg);color:var(--text)}
.card:hover .card__icon{background:var(--text);color:var(--bg);transform:none;box-shadow:none}
.section__head .section__title::after,.tm__copy .section__title::after{width:120px;height:8px;border-radius:0;background:var(--accent)}
.frame,.hero__frame,.gallery__item{border-radius:0;border:3px solid var(--text);box-shadow:var(--hard)}
.hero__media::before{display:none}
.faq__list{border-top:3px solid var(--text)}
.faq__item{border-bottom:3px solid var(--text)}
.field input,.field textarea{border:3px solid var(--text);border-radius:0}
.step__num{border-radius:0;border:3px solid var(--text);background:var(--bg);color:var(--text);box-shadow:4px 4px 0 var(--text)}
.cta__panel{border-radius:0;box-shadow:10px 10px 0 var(--text)}
.cta__panel::before,.cta__panel::after{display:none}
.bgfx{display:none}
.icon{stroke-width:2.5}
`,
};

/** Stil-Ebene für assets/site.css; leer, wenn kein Stil gesetzt ist. */
export function buildStyleCss(style: DesignStyleId | undefined): string {
  if (!style) return "";
  return `\n/* Designstil: ${style} (D-011) */${CSS[style]}`;
}
