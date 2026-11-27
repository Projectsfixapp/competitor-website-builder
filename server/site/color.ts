/**
 * Farbmathematik und WCAG-Kontrast (WCAG 2.x relative Luminanz).
 * Markenfarben kommen vom Kunden; hier werden daraus lesbare Token abgeleitet.
 */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) throw new Error(`Ungültige Hex-Farbe: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Kontrastverhältnis 1..21 (WCAG). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Linear mischen: t=0 → a, t=1 → b. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

const BLACK = "#000000";
const WHITE = "#ffffff";
export const INK = "#0b1118";

/**
 * Liefert `fg` unverändert, wenn der Kontrast zu `bg` reicht (Default WCAG AA Text = 4.5),
 * sonst die kleinste Abdunkelung/Aufhellung (Richtung Schwarz oder Weiß, je nachdem was gegen `bg` mehr Kontrast bringt).
 */
export function ensureContrast(fg: string, bg: string, min = 4.5): string {
  if (contrastRatio(fg, bg) >= min) return fg.toLowerCase();
  const target = contrastRatio(BLACK, bg) >= contrastRatio(WHITE, bg) ? BLACK : WHITE;
  for (let i = 1; i <= 50; i++) {
    const candidate = mix(fg, target, i / 50);
    if (contrastRatio(candidate, bg) >= min) return candidate;
  }
  return target;
}

/** Textfarbe (Weiß oder Tinte), die auf `bg` den höheren Kontrast hat. */
export function readableOn(bg: string): string {
  return contrastRatio(WHITE, bg) >= contrastRatio(INK, bg) ? WHITE : INK;
}

/** Fläche so anpassen, dass `readableOn(fläche)` mindestens `min` erreicht (z. B. Button in Markenfarbe). */
export function ensureSurfaceForText(surface: string, min = 4.5): { surface: string; text: string } {
  let text = readableOn(surface);
  if (contrastRatio(text, surface) >= min) return { surface: surface.toLowerCase(), text };
  const dir = text === WHITE ? BLACK : WHITE;
  for (let i = 1; i <= 50; i++) {
    const candidate = mix(surface, dir, i / 50);
    text = readableOn(candidate);
    if (contrastRatio(text, candidate) >= min) return { surface: candidate, text };
  }
  return { surface: dir, text: readableOn(dir) };
}

export interface BrandColors {
  primary: string;
  accent: string;
  background: string;
  text: string;
}

export interface Theme {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  border: string;
  /** Fläche für Primärbutton + Schrift darauf. */
  primary: string;
  onPrimary: string;
  /** Markenfarbe als Textfarbe (Links, Eyebrow) auf bg und surface2. */
  link: string;
  accent: string;
  accentInk: string;
  /** Dunkles Band (CTA, Scroll-Story) + Schrift darauf. */
  dark: string;
  onDark: string;
  onDarkMuted: string;
  accentOnDark: string;
  /** Hinweise, welche Farben angepasst wurden. */
  adjustments: string[];
}

/** Leitet aus den vier Markenfarben ein durchgängig WCAG-AA-konformes Farbsystem ab. */
export function buildTheme(colors: BrandColors): Theme {
  const adjustments: string[] = [];
  const bg = colors.background.toLowerCase();
  const note = (name: string, from: string, to: string) => {
    if (from.toLowerCase() !== to.toLowerCase()) adjustments.push(`${name}: ${from} → ${to}`);
  };

  const text = ensureContrast(colors.text, bg, 7);
  note("text", colors.text, text);

  const surface = mix(bg, colors.primary, 0.05);
  const surface2 = mix(bg, colors.primary, 0.1);
  const border = mix(bg, text, 0.16);

  let muted = ensureContrast(mix(text, bg, 0.32), bg, 4.5);
  muted = ensureContrast(muted, surface2, 4.5);

  const prim = ensureSurfaceForText(colors.primary, 4.5);
  note("primary (Buttonfläche)", colors.primary, prim.surface);

  const link = ensureContrast(ensureContrast(colors.primary, bg, 4.5), surface2, 4.5);
  note("link", colors.primary, link);

  const accentInk = ensureContrast(ensureContrast(colors.accent, bg, 4.5), surface2, 4.5);
  note("accent (Textfarbe)", colors.accent, accentInk);

  // Dunkles Band: Primärfarbe stark abdunkeln, weiße Schrift mit Kontrast >= 7.
  let dark = mix(colors.primary, INK, 0.72);
  for (let i = 0; i < 40 && contrastRatio(WHITE, dark) < 7; i++) dark = mix(dark, BLACK, 0.1);
  const onDark = WHITE;
  const onDarkMuted = ensureContrast(mix(WHITE, dark, 0.26), dark, 4.5);
  let accentOnDark = colors.accent.toLowerCase();
  for (let i = 1; i <= 50 && contrastRatio(accentOnDark, dark) < 4.5; i++) {
    accentOnDark = mix(colors.accent, WHITE, i / 50);
  }

  return {
    bg,
    surface,
    surface2,
    text,
    muted,
    border,
    primary: prim.surface,
    onPrimary: prim.text,
    link,
    accent: colors.accent.toLowerCase(),
    accentInk,
    dark,
    onDark,
    onDarkMuted,
    accentOnDark,
    adjustments,
  };
}
