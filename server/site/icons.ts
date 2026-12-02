/**
 * Inline-SVG-Iconset (24x24, Strich-Stil, currentColor). Keine Emojis, keine externen Dateien.
 * Unbekannte Namen fallen auf `sparkle` zurück.
 */

const P: Record<string, string> = {
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3z"/><path d="m9 12 2 2 4-4"/>',
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  lightbulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c2-4 5-7 9-9"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  heart: '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0V8z"/><path d="M12 17v4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
  document: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  sparkle: '<path d="M12 3c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/><path d="M19 17v4M17 19h4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

const ALIASES: Record<string, string> = {
  zap: "bolt",
  strom: "bolt",
  blitz: "bolt",
  electric: "bolt",
  lightning: "bolt",
  sicherheit: "shield",
  security: "shield",
  schutz: "shield",
  haus: "home",
  house: "home",
  werkzeug: "wrench",
  tool: "wrench",
  tools: "wrench",
  repair: "wrench",
  telefon: "phone",
  call: "phone",
  email: "mail",
  "e-mail": "mail",
  mail: "mail",
  zeit: "clock",
  time: "clock",
  haken: "check",
  stern: "star",
  team: "users",
  people: "users",
  ort: "pin",
  location: "pin",
  map: "pin",
  idea: "lightbulb",
  idee: "lightbulb",
  light: "lightbulb",
  nature: "leaf",
  umwelt: "leaf",
  eco: "leaf",
  analytics: "chart",
  growth: "chart",
  wachstum: "chart",
  gear: "settings",
  service: "settings",
  herz: "heart",
  solar: "sun",
  sonne: "sun",
  photovoltaik: "sun",
  stecker: "plug",
  ladestation: "plug",
  wallbox: "plug",
  lupe: "search",
  analyse: "search",
  doc: "document",
  file: "document",
  termin: "calendar",
  lieferung: "truck",
  delivery: "truck",
  preis: "tag",
  price: "tag",
};

export const ICON_NAMES: string[] = Object.keys(P);

export function resolveIconName(name: string | undefined): string {
  const key = (name ?? "").trim().toLowerCase();
  if (P[key]) return key;
  if (ALIASES[key] && P[ALIASES[key]]) return ALIASES[key];
  return "sparkle";
}

/**
 * Fertiges, dekoratives `<svg>` (aria-hidden). Jede Form trägt pathLength="1", damit css.ts den Strich
 * beim Einblenden „zeichnen" kann (stroke-dashoffset 1 → 0), unabhängig von der echten Pfadlänge.
 */
export function icon(name: string | undefined, className = "icon"): string {
  const body = P[resolveIconName(name)].replace(/<(path|circle|rect|polyline|line|ellipse)\b/g, '<$1 pathLength="1"');
  return `<svg class="${className}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
