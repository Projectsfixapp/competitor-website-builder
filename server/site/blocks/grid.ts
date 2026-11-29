/**
 * Raster-Logik ohne verwaiste Einzelkarten. Einzige Quelle für HTML-Klassen UND CSS (css.ts erzeugt die
 * Regeln aus `gridSpans`; ein Test prüft, dass jede Reihe das 12er-Raster exakt füllt).
 *
 *  1 → 12 | 2 → 6+6 | 3 → 4+4+4 | 4 → 2×2 | 5 → 4+4+4 / 6+6 (Bento) | 6 → 3×2
 *  7 → 3+3+3+3 / 4+4+4 | 8 → 4×2 | 9 → 3×3
 * Das Modell erlaubt höchstens 9 Karten; darüber wird wie 9 behandelt.
 */
export const GRID_COLUMNS = 12;
export const GRID_MAX = 9;

export function gridSpans(n: number): number[] {
  switch (n) {
    case 0:
      return [];
    case 1:
      return [12];
    case 2:
      return [6, 6];
    case 3:
      return [4, 4, 4];
    case 4:
      return [6, 6, 6, 6];
    case 5:
      return [4, 4, 4, 6, 6];
    case 6:
      return [4, 4, 4, 4, 4, 4];
    case 7:
      return [3, 3, 3, 3, 4, 4, 4];
    case 8:
      return [3, 3, 3, 3, 3, 3, 3, 3];
    default:
      return Array.from({ length: GRID_MAX }, () => 4);
  }
}

/** Zeilen als Listen von Spans (Hilfsfunktion für Tests). */
export function gridRows(n: number): number[][] {
  const rows: number[][] = [];
  let cur: number[] = [];
  let sum = 0;
  for (const s of gridSpans(n)) {
    cur.push(s);
    sum += s;
    if (sum >= GRID_COLUMNS) {
      rows.push(cur);
      cur = [];
      sum = 0;
    }
  }
  if (cur.length) rows.push(cur);
  return rows;
}

export function gridClass(n: number): string {
  return `grid grid--n${Math.min(Math.max(n, 1), GRID_MAX)}`;
}

/** Desktop-Regeln (12 Spalten) je Anzahl. Tablet/Mobil regelt css.ts. */
export function gridCss(): string {
  const parts: string[] = [];
  for (let n = 1; n <= GRID_MAX; n++) {
    const groups: Record<number, number[]> = {};
    gridSpans(n).forEach((s, i) => {
      (groups[s] ??= []).push(i + 1);
    });
    for (const key of Object.keys(groups)) {
      const idx = groups[Number(key)];
      parts.push(`.grid--n${n}>:is(${idx.map((i) => `:nth-child(${i})`).join(",")}){grid-column:span ${key}}`);
    }
  }
  return parts.join("\n");
}
