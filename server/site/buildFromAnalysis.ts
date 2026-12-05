/**
 * Integration: Analyse-Ergebnis → SiteModel (KI) → SiteArtifact (Compiler).
 * Ersetzt den alten LLM-HTML-Generator (`generateWebsite`) für neue Builds (D-005, D-007).
 */
import type { DesignStyleChoice } from "@shared/designStyles";
import type { SiteArtifact } from "@shared/siteModel";
import type { LLMProvider } from "../llmAdapter";
import type { CompetitorInsights, ResolvedTheme } from "../pipeline";
import type { OwnSiteContent } from "../scraper";
import { compileSiteWithReport } from "./compiler";
import { generateSiteModel, type GenerateSiteResult } from "./contentGenerator";

const DEFAULT_TEXT = "#111827";
const HEX = /^#[0-9a-fA-F]{6}$/;

export interface BuildFromAnalysisInput {
  projectName: string;
  /** Vom Kunden hochgeladen (haben Vorrang). */
  uploadedLogoUrl?: string | null;
  uploadedImageUrls?: string[] | null;
  ownSiteUrl: string | null;
  ownSite: OwnSiteContent | null;
  insights: CompetitorInsights;
  theme: ResolvedTheme;
  provider: LLMProvider;
  /** Freitext-Briefing des Kunden (D-011). */
  customerBrief?: string | null;
  /** Designstil oder "auto"; null = Altverhalten ohne Stil. */
  designStyle?: DesignStyleChoice | null;
}

export interface BuildFromAnalysisResult {
  artifact: SiteArtifact;
  generation: Pick<GenerateSiteResult, "removed" | "warnings" | "notes" | "attempts" | "styleDecision">;
  compileWarnings: string[];
}

/** Brand-Farben aus dem Theme; der Compiler (buildTheme) sorgt danach für WCAG-AA-Kontraste. */
export function brandColorsFromTheme(theme: ResolvedTheme) {
  const accents = (theme.accentColors ?? []).filter((c) => HEX.test(c));
  const primary = accents[0] ?? "#1d4ed8";
  return {
    primary,
    accent: accents[1] ?? primary,
    background: HEX.test(theme.backgroundColor) ? theme.backgroundColor : "#ffffff",
    text: DEFAULT_TEXT,
  };
}

/**
 * Bilder NUR aus eigener Quelle: Upload, dann eigene Website. Nie Fotos von Wettbewerbern
 * (Urheberrecht, GEO_RULES 15). Nur https (data:-URLs nie in Prompts, P1-04).
 */
export function usableImageUrls(uploaded: string[] | null | undefined, ownSiteImages: string[] | null | undefined): string[] {
  return Array.from(new Set([...(uploaded ?? []), ...(ownSiteImages ?? [])].filter((u) => /^https:\/\//i.test(u)))).slice(0, 12);
}

/** https-Origin der eigenen Website (z. B. "https://www.beispiel.de"), sonst null. */
export function siteUrlFromOwnSite(ownSiteUrl: string | null): string | null {
  if (!ownSiteUrl) return null;
  try {
    const u = new URL(ownSiteUrl);
    return u.protocol === "https:" ? u.origin : null;
  } catch {
    return null;
  }
}

export async function buildSiteFromAnalysis(input: BuildFromAnalysisInput): Promise<BuildFromAnalysisResult> {
  const brandName = input.ownSite?.brandName?.trim() || input.projectName;
  const logoCandidate = input.uploadedLogoUrl || input.ownSite?.logoUrl || null;
  const logoUrl = logoCandidate && /^https:\/\//i.test(logoCandidate) ? logoCandidate : null;

  const generation = await generateSiteModel(
    {
      ownSiteUrl: input.ownSiteUrl,
      ownSite: input.ownSite,
      insights: input.insights,
      brand: {
        name: brandName.slice(0, 120),
        colors: brandColorsFromTheme(input.theme),
        logo: logoUrl ? { src: logoUrl, alt: `Logo ${brandName}`.slice(0, 200) } : null,
      },
      imageUrls: usableImageUrls(input.uploadedImageUrls, input.ownSite?.images),
      // Die neue Website ersetzt die bisherige: Canonical/Sitemap gelten für die Kunden-Domain.
      siteUrl: siteUrlFromOwnSite(input.ownSiteUrl),
      customerBrief: input.customerBrief ?? null,
      designStyle: input.designStyle ?? null,
    },
    input.provider
  );

  // preview:false → das Artefakt ist das auslieferbare Produkt (Download nach Kauf).
  // Noindex/Wasserzeichen setzt allein der Preview-Gateway.
  const report = compileSiteWithReport(generation.model, { preview: false });

  return {
    artifact: report.artifact,
    generation: {
      removed: generation.removed,
      warnings: generation.warnings,
      notes: generation.notes,
      attempts: generation.attempts,
      styleDecision: generation.styleDecision,
    },
    compileWarnings: report.warnings.map((w) => (typeof w === "string" ? w : JSON.stringify(w))),
  };
}
