/**
 * Designstile der generierten Website (D-011, Dennis 05.12.2026).
 *
 * Gemeinsam genutzt von Formular (Auswahl mit Vorschaubild), Router (Validierung),
 * Content-Generator (Prompt, Claude-Wahl) und Compiler (Stil-Ebene in site.css).
 *
 * "auto" ist nur eine Auswahl im Formular: Claude entscheidet anhand Branche und
 * Wettbewerbsanalyse. Im SiteModel steht immer ein konkreter Stil (oder keiner = Altbestand).
 */

export const DESIGN_STYLE_IDS = [
  "minimal",
  "luxury",
  "glass",
  "glass-extreme",
  "magazine",
  "commerce",
  "futuristic",
  "ai-dark",
  "brutalism",
] as const;

export type DesignStyleId = (typeof DESIGN_STYLE_IDS)[number];
export type DesignStyleChoice = DesignStyleId | "auto";
export const DESIGN_STYLE_CHOICES = ["auto", ...DESIGN_STYLE_IDS] as const;

export interface DesignStyleInfo {
  id: DesignStyleId;
  label: string;
  /** Ein Satz für das Formular. */
  description: string;
  /** Dunkler Seitenhintergrund (ersetzt die helle Hintergrundfarbe). */
  dark: boolean;
  /** Wofür der Stil typischerweise passt (Prompt-Hilfe für die Claude-Wahl). */
  fits: string;
}

export const DESIGN_STYLES: readonly DesignStyleInfo[] = [
  {
    id: "minimal",
    label: "Minimal",
    description: "Viel Weißraum, klare Linien, nichts lenkt ab.",
    dark: false,
    fits: "Kanzleien, Beratung, Praxen, Architektur, Handwerk mit ruhigem Auftritt",
  },
  {
    id: "luxury",
    label: "Luxury",
    description: "Serifen, feine Goldlinien, edle Ruhe.",
    dark: false,
    fits: "Schmuck, Hotels, Immobilien, Kosmetik, Manufakturen, Premium-Dienstleistung",
  },
  {
    id: "glass",
    label: "Glassmorphism",
    description: "Mattglas-Flächen über weichen Farbverläufen.",
    dark: false,
    fits: "Apps, Wellness, Beauty, moderne Dienstleister, junge Marken",
  },
  {
    id: "glass-extreme",
    label: "Glassm. Extreme",
    description: "Liquid Glass: Lichtkanten, Tiefe, bewegtes Aurora-Licht.",
    dark: true,
    fits: "Kreativstudios, Events, Tech-Produkte, Marken, die auffallen wollen",
  },
  {
    id: "magazine",
    label: "Magazine",
    description: "Redaktionell: große Serifen, Spalten, Initialen.",
    dark: false,
    fits: "Gastronomie, Kultur, Reisen, Ratgeber-lastige Seiten, Personenmarken",
  },
  {
    id: "commerce",
    label: "Commerce",
    description: "Verkaufsstark: klare Karten, kräftige Buttons, schnelle Wege.",
    dark: false,
    fits: "Onlineshops, Produkte, lokale Händler, Angebotsseiten",
  },
  {
    id: "futuristic",
    label: "Futuristic",
    description: "Neon-Kanten, Rasterlinien, technische Typo.",
    dark: true,
    fits: "Elektro- und Solartechnik, Gaming, Mobilität, Hightech-Fertigung",
  },
  {
    id: "ai-dark",
    label: "AI Dark",
    description: "Dunkel, präzise, sanftes Leuchten wie bei KI-Produkten.",
    dark: true,
    fits: "Software, KI, SaaS, IT-Dienstleister, Agenturen mit Tech-Fokus",
  },
  {
    id: "brutalism",
    label: "Brutalism",
    description: "Harte Kanten, dicke Rahmen, rohe Typo.",
    dark: false,
    fits: "Agenturen, Streetwear, Musik, Kunst, Marken mit Haltung",
  },
] as const;

export function isDesignStyleId(v: unknown): v is DesignStyleId {
  return typeof v === "string" && (DESIGN_STYLE_IDS as readonly string[]).includes(v);
}

/** Gespeicherten Wert prüfen (Altprojekte: null → kein Stil). */
export function isDesignStyleChoice(v: unknown): v is DesignStyleChoice {
  return v === "auto" || isDesignStyleId(v);
}

export function designStyleInfo(id: DesignStyleId): DesignStyleInfo {
  return DESIGN_STYLES.find((s) => s.id === id)!;
}

/** Maximale Länge des Kundenbriefings (Freitext im Formular). */
export const CUSTOMER_BRIEF_MAX = 2000;

/**
 * Deterministischer Rückfall, wenn "auto" gewählt ist und das Modell keinen gültigen Stil liefert.
 * Reine Stichwortsuche über Branche/Insights; Default "minimal" (sicherste Wahl).
 */
export function fallbackStyleFor(text: string): DesignStyleId {
  const t = text.toLowerCase();
  const rules: Array<[RegExp, DesignStyleId]> = [
    [/\b(ki|ai|saas|it)\b|software|cloud|automatisierung|künstliche intelligenz/, "ai-dark"],
    [/(solar|photovoltaik|elektro|e-mobil|ladesäule|gaming|drohne|robot)/, "futuristic"],
    [/(schmuck|juwel|hotel|immobilie|kosmetik|beauty|parfum|uhren|manufaktur|luxus|premium)/, "luxury"],
    [/(shop|onlineshop|kaufen|produkt|händler|versand|warenkorb|kerze)/, "commerce"],
    [/(restaurant|café|cafe|bar|kultur|reise|magazin|blog|autor|fotograf)/, "magazine"],
    [/(agentur|streetwear|musik|kunst|galerie|tattoo)/, "brutalism"],
    [/(wellness|spa|yoga|app\b|studio)/, "glass"],
  ];
  for (const [re, id] of rules) if (re.test(t)) return id;
  return "minimal";
}
