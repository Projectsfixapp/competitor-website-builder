/**
 * VERTRAG zwischen Inhaltsgenerierung (KI), Site-Compiler und Preview/Commerce.
 * MASTER_BUILD_ORDER §7.1: strukturierte, versionierte Content-Modelle statt unkontrolliertem LLM-HTML.
 *
 * - Die KI erzeugt NUR ein `SiteModel` (validiert mit `siteModelSchema`).
 * - Der Compiler (`server/site/compiler.ts`) baut daraus deterministisch ein `SiteArtifact`
 *   (statische, mehrseitige Website inkl. CSS, JS-Animation, sitemap.xml, robots.txt, llms.txt).
 * - Preview/Commerce speichern und liefern nur `SiteArtifact`s aus, nie Roh-HTML an unbezahlte Nutzer.
 *
 * Änderungen an diesem Vertrag: `SITE_MODEL_VERSION` erhöhen und in docs/build/DECISIONS.md vermerken.
 */
import { z } from "zod";
import { DESIGN_STYLE_IDS } from "./designStyles";

export const SITE_MODEL_VERSION = 1 as const;

// ─── Evidenz (GEO_RULES 10/11) ────────────────────────────────────────────────
export const evidenceSchema = z.object({
  id: z.string().min(1).max(64),
  /** Herkunft: gescrapte URL der eigenen Seite oder vom Kunden im Briefing freigegeben. */
  source: z.enum(["own_site", "customer_briefing", "public_record"]),
  url: z.string().url().nullable(),
  /** Wörtlicher Ausschnitt, der die Aussage belegt. */
  excerpt: z.string().min(1).max(2000),
});
export type Evidence = z.infer<typeof evidenceSchema>;

const evidenceRefs = z.array(z.string().min(1)).min(1);

// ─── Bausteine ────────────────────────────────────────────────────────────────
const linkSchema = z.object({ label: z.string().min(1).max(60), href: z.string().min(1).max(512) });
const imageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().max(200),
  width: z.number().int().positive().nullable().default(null),
  height: z.number().int().positive().nullable().default(null),
});

export const blockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("hero"),
    eyebrow: z.string().max(80).optional(),
    heading: z.string().min(1).max(120),
    subheading: z.string().max(400),
    primaryCta: linkSchema,
    secondaryCta: linkSchema.optional(),
    image: imageSchema.optional(),
  }),
  z.object({
    type: z.literal("features"),
    heading: z.string().max(120),
    intro: z.string().max(600).optional(),
    items: z.array(z.object({ title: z.string().max(80), text: z.string().max(400), icon: z.string().max(40).optional() })).min(2).max(9),
  }),
  z.object({
    type: z.literal("textMedia"),
    heading: z.string().max(120),
    /** Absätze, answer-first: der erste Satz beantwortet die Frage des Abschnitts. */
    paragraphs: z.array(z.string().max(1200)).min(1).max(6),
    image: imageSchema.optional(),
    reverse: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("steps"),
    heading: z.string().max(120),
    items: z.array(z.object({ title: z.string().max(80), text: z.string().max(400) })).min(2).max(8),
  }),
  z.object({
    type: z.literal("faq"),
    heading: z.string().max(120),
    items: z.array(z.object({ question: z.string().max(200), answer: z.string().max(1500) })).min(1).max(12),
  }),
  z.object({
    type: z.literal("cta"),
    heading: z.string().max(120),
    text: z.string().max(400),
    cta: linkSchema,
  }),
  z.object({
    type: z.literal("contact"),
    heading: z.string().max(120),
    text: z.string().max(600).optional(),
    /** Nur echte Kontaktdaten; Formular-Ziel wird im Preview deaktiviert. */
    showForm: z.boolean().default(true),
  }),
  /** Kennzahlen NUR mit Evidenz (Claim Validator). */
  z.object({
    type: z.literal("stats"),
    heading: z.string().max(120).optional(),
    items: z.array(z.object({ value: z.string().max(20), label: z.string().max(80), evidenceIds: evidenceRefs })).min(1).max(4),
  }),
  /** Kundenstimmen NUR mit Evidenz (Claim Validator). */
  z.object({
    type: z.literal("testimonials"),
    heading: z.string().max(120),
    items: z.array(z.object({ quote: z.string().max(600), author: z.string().max(80), evidenceIds: evidenceRefs })).min(1).max(6),
  }),
  /**
   * Scroll-Animation (MASTER §8): gepinnter Abschnitt, Ebenen bewegen sich abhängig vom Scrollfortschritt 0..1.
   * Kritische Texte bleiben HTML. Bei prefers-reduced-motion statisches Endbild.
   */
  z.object({
    type: z.literal("scrollStory"),
    heading: z.string().max(120),
    scenes: z.array(z.object({ title: z.string().max(80), text: z.string().max(400), image: imageSchema.optional() })).min(2).max(6),
  }),
  /**
   * Bildstrecke (optional, rückwärtskompatibel): nur eigene Bilder des Kunden. Der Compiler setzt auf der
   * Startseite automatisch eine Galerie aus allen verwendeten Bildern, wenn kein gallery-Block existiert.
   */
  z.object({
    type: z.literal("gallery"),
    heading: z.string().max(120).optional(),
    images: z.array(imageSchema).min(3).max(12),
  }),
]);
export type Block = z.infer<typeof blockSchema>;

// ─── Seiten ───────────────────────────────────────────────────────────────────
export const pageSchema = z.object({
  /** "" = Startseite; sonst kebab-case ohne Schrägstriche, z. B. "leistungen", "leistungen-elektroinstallation". */
  slug: z.string().regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  kind: z.enum(["home", "service", "about", "guide", "faq", "contact", "legal"]),
  navLabel: z.string().min(1).max(40),
  title: z.string().min(10).max(70),
  metaDescription: z.string().min(50).max(170),
  h1: z.string().min(1).max(120),
  /** Primärer Suchintent / Nutzerfrage, für die diese Seite die beste Antwort sein soll. */
  primaryIntent: z.string().max(200),
  keywords: z.array(z.string().max(80)).max(12).default([]),
  blocks: z.array(blockSchema).min(1).max(14),
});
export type SitePage = z.infer<typeof pageSchema>;

// ─── Gesamtes Modell ──────────────────────────────────────────────────────────
export const siteModelSchema = z.object({
  version: z.literal(SITE_MODEL_VERSION),
  locale: z.string().default("de-DE"),
  /** Spätere Live-Domain, z. B. "https://www.beispiel.de". Im Preview leer. */
  siteUrl: z.string().url().nullable().default(null),
  brand: z.object({
    name: z.string().min(1).max(120),
    logo: imageSchema.nullable().default(null),
    colors: z.object({
      primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    }),
    tagline: z.string().max(160).optional(),
    /** Designstil (D-011). Fehlt = Altbestand, Compiler baut das bisherige Erscheinungsbild unverändert. */
    style: z.enum(DESIGN_STYLE_IDS).optional(),
  }),
  /** Unternehmensfakten für Impressum, Kontakt und JSON-LD. Jedes gesetzte Feld braucht Evidenz. */
  business: z.object({
    schemaType: z.enum(["LocalBusiness", "Organization", "ProfessionalService", "Store"]),
    legalName: z.string().max(200).nullable().default(null),
    street: z.string().max(200).nullable().default(null),
    postalCode: z.string().max(20).nullable().default(null),
    city: z.string().max(120).nullable().default(null),
    country: z.string().max(2).default("DE"),
    phone: z.string().max(40).nullable().default(null),
    email: z.string().email().nullable().default(null),
    areaServed: z.array(z.string().max(120)).max(20).default([]),
    /** Nur echte offizielle Profile (GEO_RULES 14). */
    sameAs: z.array(z.string().url()).max(10).default([]),
    evidenceIds: z.array(z.string()).default([]),
  }),
  pages: z.array(pageSchema).min(1).max(30),
  evidence: z.array(evidenceSchema).max(200).default([]),
});
export type SiteModel = z.infer<typeof siteModelSchema>;

// ─── Compiler-Ausgabe ─────────────────────────────────────────────────────────
export interface SiteFile {
  /** Relativ, ohne führenden Schrägstrich, z. B. "index.html", "leistungen/index.html", "assets/site.css". */
  path: string;
  contentType: string;
  /** UTF-8-Text oder Base64 (dann `encoding: "base64"`). */
  content: string;
  encoding: "utf8" | "base64";
}

export interface SiteArtifact {
  modelVersion: typeof SITE_MODEL_VERSION;
  /** sha256 über alle Dateien (Pfad + Inhalt), stabil für identische Eingaben. */
  buildHash: string;
  files: SiteFile[];
  /** Seitenpfade, z. B. ["", "leistungen", "kontakt"]. */
  routes: string[];
}

/** Ergebnis des Claim Validators: leere Liste = veröffentlichbar. */
export interface ClaimViolation {
  pageSlug: string;
  blockIndex: number;
  message: string;
}
