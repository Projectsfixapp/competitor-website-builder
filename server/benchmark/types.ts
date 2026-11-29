/**
 * Typen des SEO-/GEO-Readiness-Vergleichs ("Vorher / Nachher").
 * Reine Datentypen, damit der Client sie ohne Server-Code importieren kann (`import type`).
 *
 * Verbindliche Grenzen (docs/build/GEO_RULES.md 1, 17, 18):
 *  - Das ist Readiness (Messung am HTML), keine Visibility und keine Ranking-Prognose.
 *  - Nicht Gemessenes heißt `nicht_gemessen`, nie 0.
 */

export type Gruppe = "seo" | "geo";

export type BefundStatus = "erfüllt" | "teilweise" | "fehlt" | "bei_livegang" | "nicht_gemessen";

export type KriteriumId =
  | "title"
  | "metaDescription"
  | "h1"
  | "headingHierarchy"
  | "canonical"
  | "openGraph"
  | "viewport"
  | "landmarks"
  | "altText"
  | "sitemap"
  | "subpages"
  | "jsonLd"
  | "orgSchema"
  | "faqSchema"
  | "noJsContent"
  | "robotsAi"
  | "llmsTxt"
  | "questionHeadings";

export interface Befund {
  id: KriteriumId;
  label: string;
  gruppe: Gruppe;
  gewicht: number;
  status: BefundStatus;
  /** Kurze, belegbare Begründung (deutsch). */
  detail: string;
}

export interface Scores {
  /** SEO-Technik, 0–100; null = in dieser Gruppe nichts gemessen. */
  seo: number | null;
  /** GEO-Bereitschaft (KI-Suche), 0–100; null = in dieser Gruppe nichts gemessen. */
  geo: number | null;
  gesamt: number | null;
  /** Summe der Gewichte, die gemessen wurden (0–100). 100 = vollständig gemessen. */
  gemessenGewicht: number;
}

export type SiteRolle = "eigene" | "wettbewerber" | "neu";

export interface BenchmarkSite {
  id: string;
  rolle: SiteRolle;
  label: string;
  /** Domain/URL für die Anzeige; null bei der neuen Seite ohne Domain. */
  url: string | null;
  erreichbar: boolean;
  /** Grund, wenn nicht erreichbar. */
  fehler?: string;
  befunde: Befund[];
  /** Alle gemessenen Kriterien dieser Seite. */
  scores: Scores;
  /** Nur über die Kriterien, die bei allen erreichbaren Seiten gemessen wurden (faire Vergleichsbasis). */
  scoresGemeinsam: Scores;
  /** Nur neue Seite: Wert, wenn die Livegang-Kriterien (Canonical, Sitemap) mit Domain erfüllt sind. */
  scoresBeiLivegang?: Scores;
  /** Nur neue Seite: Anteil der Seiten des Builds, die das jeweilige Kriterium erfüllen (nur Information, fließt nicht in den Score). */
  seitenAbdeckung?: Partial<Record<KriteriumId, { erfuellt: number; gesamt: number }>>;
}

export interface BenchmarkKriteriumInfo {
  id: KriteriumId;
  label: string;
  gruppe: Gruppe;
  gewicht: number;
}

export interface BenchmarkResult {
  version: 1;
  berechnetAm: string;
  sites: BenchmarkSite[];
  /** true = mindestens ein Kriterium fehlt in der Messung einer Seite; der Vergleich läuft dann nur über die gemeinsamen Kriterien. */
  nurGemeinsameKriterien: boolean;
  ausgeschlosseneKriterien: KriteriumId[];
  kriterien: BenchmarkKriteriumInfo[];
  hinweise: string[];
  fussnote: string;
}

export const BENCHMARK_FUSSNOTE =
  "Messung der technischen SEO- und KI-Such-Bereitschaft nach identischen Kriterien am HTML der Startseite. Keine Garantie für Google-Positionen oder Nennungen in KI-Antworten.";
