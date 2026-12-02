/**
 * Gewerk-Motiv: dekorative, animierte SVG-Ebenen für Hero und Seitenhintergrund.
 *
 * Das Motiv wird deterministisch aus den Modelltexten abgeleitet (Markenname, Tagline, Seitentitel, H1,
 * Keywords). Kein neues Modellfeld, alte Modelle kompilieren unverändert weiter. Positionen und Takte kommen aus
 * einem Zufallsgenerator mit festem Startwert (Markenname), gleiche Eingabe ergibt also gleiche Bytes.
 *
 * Alles ist rein dekorativ: aria-hidden, keine Texte, keine Links, keine externen Ressourcen.
 * Bewegung läuft nur per CSS (siehe css.ts, Abschnitt Motiv) und nur bei prefers-reduced-motion: no-preference.
 */
import type { SiteModel } from "../../shared/siteModel";

export type MotifKind = "water" | "electric" | "flame" | "build" | "green" | "aurora";

/** Reihenfolge = Vorrang bei Gleichstand. */
const KEYWORDS: Array<[Exclude<MotifKind, "aurora">, RegExp]> = [
  ["water", /abdicht|feucht|keller|wasser|sanit[äa]r|badsan|rohr|leck|schimmel|pool|brunnen|entw[äa]sser|klempner/g],
  ["electric", /elektr|strom|photovolt|solar|wallbox|ladestation|smart.?home|netzwerk|blitzschutz|energie/g],
  ["flame", /kerze|kamin|ofen|heizung|grill|b[äa]cker|caf[ée]|kaffee|r[öo]ster|sauna|feuer/g],
  ["build", /\bbau|bauunter|dach|zimmerei|maler|fliese|tischler|schreiner|sanierung|renovier|fassade|trockenbau|maurer|schlosser|metallbau|architekt/g],
  ["green", /garten|landschaft|pflanz|baum|g[äa]rtner|florist|blumen|rasen|forst/g],
];

function corpus(model: SiteModel): { brand: string; body: string } {
  const brand = `${model.brand.name} ${model.brand.tagline ?? ""}`.toLowerCase();
  const body = model.pages
    .filter((p) => p.kind !== "legal")
    .map((p) => `${p.title} ${p.h1} ${p.navLabel} ${p.keywords.join(" ")} ${p.primaryIntent}`)
    .join(" ")
    .toLowerCase();
  return { brand, body };
}

/** Gewerk-Motiv aus den Modelltexten. Treffer in Marke/Tagline zählen dreifach. Kein Treffer: neutrales „aurora". */
export function detectMotif(model: SiteModel): MotifKind {
  const { brand, body } = corpus(model);
  let best: MotifKind = "aurora";
  let bestScore = 0;
  for (const [kind, re] of KEYWORDS) {
    const score = (brand.match(re)?.length ?? 0) * 3 + (body.match(re)?.length ?? 0);
    if (score > bestScore) {
      best = kind;
      bestScore = score;
    }
  }
  return best;
}

/** mulberry32 mit Startwert aus einem String (FNV-1a). Deterministisch, ohne Math.random. */
function rng(seedText: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 1200;
const H = 800;
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

const DROP = '<path d="M0-13C4-6 7-2 7 3A7 7 0 0 1-7 3C-7-2-4-6 0-13z"/>';
const LEAF = '<path d="M0-12C8-8 9 4 0 12C-9 4-8-8 0-12z"/><path d="M0-10V11" fill="none"/>';
const EMBER = '<circle r="8" opacity=".22"/><circle r="3.2"/>';

/** Partikel, die aufsteigen (water, flame) oder herabfallen (green). */
function particles(r: () => number, n: number, shape: string, cls: "m-rise" | "m-fall"): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const y0 = r() * H;
    const s = 0.55 + r() * 1.1;
    const t = 9 + r() * 11;
    const d = -r() * t;
    const dx = (r() - 0.5) * 120;
    out += `<g class="${cls}" style="--x:${f1(x)}px;--y0:${f1(y0)}px;--s:${f1(s)};--t:${f1(t)}s;--d:${f1(d)}s;--dx:${f1(dx)}px">${shape}</g>`;
  }
  return out;
}

/** Endlose Wellen, Periode 400 (Berg + Tal) passend zu @keyframes m-drift (translateX -400). */
function waves(r: () => number, n: number): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const y = 160 + (i * (H - 240)) / Math.max(1, n - 1) + (r() - 0.5) * 40;
    const amp = 14 + Math.round(r() * 18);
    // abwechselnde Wellenberge: q100 -a 200 0 q100 a 200 0 …
    let d = `M-400 ${f1(y)}`;
    for (let x = -400, k = 0; x < W + 400; x += 200, k++) d += ` q100 ${k % 2 ? amp : -amp} 200 0`;
    out += `<path class="m-drift" style="--t:${f1(16 + r() * 14)}s" d="${d}" fill="none"/>`;
  }
  return out;
}

/** Leiterbahnen mit wandernden Impulsen und pulsierenden Knoten. */
function circuits(r: () => number, n: number): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    let x = -20;
    let y = 60 + r() * (H - 120);
    let d = `M${f1(x)} ${f1(y)}`;
    while (x < W + 20) {
      x += 80 + r() * 200;
      d += ` H${f1(x)}`;
      if (x < W && r() > 0.35) {
        const dy = (r() > 0.5 ? 1 : -1) * (40 + r() * 90);
        x += Math.abs(dy) * 0.6;
        y = Math.min(H - 40, Math.max(40, y + dy));
        d += ` L${f1(x)} ${f1(y)}`;
      }
    }
    const t = f1(3.5 + r() * 4);
    const dl = f1(-r() * 6);
    out += `<path class="m-trace" d="${d}" fill="none" pathLength="1"/>`;
    out += `<path class="m-pulse" style="--t:${t}s;--d:${dl}s" d="${d}" fill="none" pathLength="1"/>`;
    out += `<circle class="m-blink" style="--d:${dl}s" cx="${f1(30 + r() * (W - 60))}" cy="${f1(y)}" r="4"/>`;
  }
  return out;
}

/** Bauplan: Raster, Konstruktionslinien, die sich zeichnen, Maßstriche. */
function blueprint(r: () => number, n: number): string {
  let grid = "";
  for (let x = 0; x <= W; x += 80) grid += `M${x} 0V${H}`;
  for (let y = 0; y <= H; y += 80) grid += `M0 ${y}H${W}`;
  let out = `<path class="m-grid" d="${grid}" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const x = 60 + r() * (W - 260);
    const y = 120 + r() * (H - 300);
    const w = 120 + r() * 160;
    const h = 80 + r() * 120;
    const t = f1(7 + r() * 6);
    const dl = f1(-r() * 7);
    // Reihum: Hausgiebel, Rechteck (Grundriss), Maßlinie mit Endstrichen
    const shapes = [
      `M${f1(x)} ${f1(y + h)}V${f1(y + h * 0.4)}L${f1(x + w / 2)} ${f1(y)}L${f1(x + w)} ${f1(y + h * 0.4)}V${f1(y + h)}Z`,
      `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`,
      `M${f1(x)} ${f1(y + h)}h${f1(w)}M${f1(x)} ${f1(y + h - 8)}v16M${f1(x + w)} ${f1(y + h - 8)}v16`,
    ];
    const shape = shapes[i % shapes.length];
    out += `<path class="m-draw" style="--t:${t}s;--d:${dl}s" d="${shape}" fill="none" pathLength="1"/>`;
  }
  return out;
}

function glows(r: () => number, n: number, cls: "m-flicker" | "m-float"): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const cx = r() * W;
    const cy = r() * H;
    const rad = 140 + r() * 220;
    const t = f1(cls === "m-flicker" ? 2.5 + r() * 3 : 14 + r() * 10);
    out += `<circle class="${cls}" style="--t:${t}s;--d:${f1(-r() * 5)}s;--fx:${f1((r() - 0.5) * 160)}px;--fy:${f1((r() - 0.5) * 120)}px" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rad)}"/>`;
  }
  return out;
}

/**
 * SVG-Ebene des Motivs. `layer` = "hero" (dicht, kräftig) oder "bg" (sparsam, für den fixierten Seitenhintergrund).
 * Ergebnis ist reines, statisches Markup ohne Modelltext (nichts zu escapen).
 */
export function motifSvg(kind: MotifKind, layer: "hero" | "bg", seedText: string): string {
  const r = rng(`${seedText}|${kind}|${layer}`);
  const dense = layer === "hero";
  let body: string;
  switch (kind) {
    case "water":
      body = waves(r, dense ? 3 : 2) + particles(r, dense ? 18 : 10, DROP, "m-rise");
      break;
    case "electric":
      body = circuits(r, dense ? 7 : 4);
      break;
    case "flame":
      body = glows(r, dense ? 3 : 2, "m-flicker") + particles(r, dense ? 26 : 12, EMBER, "m-rise");
      break;
    case "build":
      body = blueprint(r, dense ? 6 : 3);
      break;
    case "green":
      body = particles(r, dense ? 14 : 8, LEAF, "m-fall");
      break;
    default:
      body = glows(r, dense ? 4 : 3, "m-float");
  }
  return `<svg class="mf mf--${kind}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${body}</svg>`;
}
