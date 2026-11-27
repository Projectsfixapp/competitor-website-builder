/**
 * Integration: Analyse-Ergebnis → SiteModel (KI) → SiteArtifact (Compiler).
 * Ersetzt den alten LLM-HTML-Generator (`generateWebsite`) für neue Builds (D-005, D-007).
 */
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
  ownSiteUrl: string | null;
  ownSite: OwnSiteContent | null;
  insights: CompetitorInsights;
  theme: ResolvedTheme;
  provider: LLMProvider;
}

export interface BuildFromAnalysisResult {
  artifact: SiteArtifact;
  generation: Pick<GenerateSiteResult, "removed" | "warnings" | "notes" | "attempts">;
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

/** Nur https-Bilder gehen ins Modell (data:-URLs nie in Prompts, P1-04). */
export function usableImageUrls(theme: ResolvedTheme): string[] {
  return Array.from(new Set(theme.images.filter((u) => /^https:\/\//i.test(u)))).slice(0, 12);
}

export async function buildSiteFromAnalysis(input: BuildFromAnalysisInput): Promise<BuildFromAnalysisResult> {
  const brandName = input.ownSite?.title?.trim() || input.projectName;
  const logoUrl = input.theme.logoUrl && /^https:\/\//i.test(input.theme.logoUrl) ? input.theme.logoUrl : null;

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
      imageUrls: usableImageUrls(input.theme),
      siteUrl: null,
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
    },
    compileWarnings: report.warnings.map((w) => (typeof w === "string" ? w : JSON.stringify(w))),
  };
}
