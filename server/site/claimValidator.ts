/**
 * Claim Validator (GEO_RULES 10/11, MASTER §5.7).
 *
 * Harte Verstöße (severity "error"): Evidenz-IDs, die nicht in `model.evidence` existieren, bzw. gesetzte
 * business-Felder ohne Evidenz. Der Compiler bricht dann ab.
 * Heuristik-Warnungen (severity "warning"): Zahlen-/Superlativ-Behauptungen in Fließtext ohne Evidenz.
 * Sie sind Hinweise für die Redaktion, nie ein Beweis; ein Treffer ist unterdrückt, wenn derselbe Wortlaut
 * in einem Evidenz-Ausschnitt vorkommt.
 */
import type { Block, ClaimViolation, SiteModel, SitePage } from "../../shared/siteModel";

export type ClaimSeverity = "error" | "warning";
export type ClaimCode =
  | "evidence_missing"
  | "business_without_evidence"
  | "business_evidence_missing"
  | "unsupported_claim_pattern";

/** Erweiterung des Vertragstyps `ClaimViolation` (bleibt dazu zuweisbar). */
export interface ClaimIssue extends ClaimViolation {
  severity: ClaimSeverity;
  code: ClaimCode;
}

const CLAIM_PATTERNS: Array<{ re: RegExp; hint: string }> = [
  {
    re: /\b\d[\d.]*\+?\s*(?:Jahre|Jahren|Projekte|Projekten|Kunden|Kundinnen|Mitarbeiter\w*|Standorte|Aufträge|Aufträgen|Installationen)\b/gi,
    hint: "Mengen-/Erfahrungsangabe",
  },
  { re: /\b\d+(?:[.,]\d+)?\s?%/g, hint: "Prozentangabe" },
  { re: /\bNr\.?\s?1\b|\bNummer\s?1\b/gi, hint: "Spitzenposition" },
  { re: /\b(?:bester|beste|besten|bestes|führende[rnms]?|marktführer\w*|größte[rnms]?|Testsieger)\b/gi, hint: "Superlativ/Marktstellung" },
  { re: /\b\d+(?:[.,]\d+)?\s?(?:€|Euro)(?=\W|$)/g, hint: "Preisangabe" },
  { re: /\bseit\s+(?:19|20)\d{2}\b/gi, hint: "Gründungs-/Zeitangabe" },
  { re: /\b(?:zertifiziert\w*|TÜV|ISO\s?\d{3,5}|ausgezeichnet\w*)\b/gi, hint: "Zertifizierung/Auszeichnung" },
];

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Alle Fließtext-Felder eines Blocks (ohne stats/testimonials, die haben eigene Evidenzpflicht). */
export function proseOf(block: Block): string[] {
  switch (block.type) {
    case "hero":
      return [block.eyebrow ?? "", block.heading, block.subheading];
    case "features":
      return [block.heading, block.intro ?? "", ...block.items.flatMap((i) => [i.title, i.text])];
    case "textMedia":
      return [block.heading, ...block.paragraphs];
    case "steps":
      return [block.heading, ...block.items.flatMap((i) => [i.title, i.text])];
    case "faq":
      return [block.heading, ...block.items.flatMap((i) => [i.question, i.answer])];
    case "cta":
      return [block.heading, block.text];
    case "contact":
      return [block.heading, block.text ?? ""];
    case "scrollStory":
      return [block.heading, ...block.scenes.flatMap((s) => [s.title, s.text])];
    case "gallery":
      return [block.heading ?? ""];
    case "stats":
    case "testimonials":
      return [];
  }
}

function heuristicIssues(model: SiteModel, page: SitePage): ClaimIssue[] {
  const evidenceText = model.evidence.map((e) => norm(e.excerpt)).join(" \n ");
  const issues: ClaimIssue[] = [];
  const scan = (texts: string[], blockIndex: number) => {
    const seen = new Set<string>();
    for (const text of texts) {
      for (const { re, hint } of CLAIM_PATTERNS) {
        re.lastIndex = 0;
        for (const m of Array.from(text.matchAll(re))) {
          const snippet = m[0].trim();
          const key = norm(snippet);
          if (seen.has(key) || evidenceText.includes(key)) continue;
          seen.add(key);
          issues.push({
            pageSlug: page.slug,
            blockIndex,
            severity: "warning",
            code: "unsupported_claim_pattern",
            message: `${hint} „${snippet}“ ohne Evidenz im Fließtext. Belegen (Evidence-ID im Modell) oder streichen.`,
          });
        }
      }
    }
  };
  scan([page.title, page.metaDescription], -1);
  page.blocks.forEach((b, i) => scan(proseOf(b), i));
  return issues;
}

export function validateClaims(model: SiteModel): ClaimIssue[] {
  const known = new Set(model.evidence.map((e) => e.id));
  const issues: ClaimIssue[] = [];

  // business
  const b = model.business;
  const hasBusinessFacts = Boolean(
    b.legalName || b.street || b.postalCode || b.city || b.phone || b.email || b.areaServed.length || b.sameAs.length
  );
  if (hasBusinessFacts && b.evidenceIds.length === 0) {
    issues.push({
      pageSlug: "",
      blockIndex: -1,
      severity: "error",
      code: "business_without_evidence",
      message: "business-Felder sind gesetzt, aber business.evidenceIds ist leer. Jedes Unternehmensdatum braucht Evidenz.",
    });
  }
  for (const id of b.evidenceIds) {
    if (!known.has(id)) {
      issues.push({
        pageSlug: "",
        blockIndex: -1,
        severity: "error",
        code: "business_evidence_missing",
        message: `business.evidenceIds verweist auf unbekannte Evidenz „${id}“.`,
      });
    }
  }

  // stats / testimonials
  for (const page of model.pages) {
    page.blocks.forEach((block, i) => {
      if (block.type !== "stats" && block.type !== "testimonials") return;
      block.items.forEach((item, j) => {
        for (const id of item.evidenceIds) {
          if (!known.has(id)) {
            issues.push({
              pageSlug: page.slug,
              blockIndex: i,
              severity: "error",
              code: "evidence_missing",
              message: `${block.type}[${j}] verweist auf unbekannte Evidenz „${id}“.`,
            });
          }
        }
      });
    });
    issues.push(...heuristicIssues(model, page));
  }
  return issues;
}

export const hasErrors = (issues: ClaimIssue[]): boolean => issues.some((i) => i.severity === "error");

/**
 * Entfernt, was nicht belegt ist (nie still erfinden):
 *  - stats/testimonials-Blöcke mit unbekannter Evidenz fliegen komplett raus,
 *  - business: unbekannte IDs werden gestrichen; bleibt keine übrig, werden die Fakten-Felder geleert.
 * Gibt das bereinigte Modell und die protokollierten Verstöße zurück. Warnungen bleiben unberührt.
 */
export function pruneClaimViolations(model: SiteModel): { model: SiteModel; removed: ClaimIssue[] } {
  const issues = validateClaims(model).filter((i) => i.severity === "error");
  if (issues.length === 0) return { model, removed: [] };
  const known = new Set(model.evidence.map((e) => e.id));
  const badBlocks = new Set(issues.filter((i) => i.blockIndex >= 0).map((i) => `${i.pageSlug}#${i.blockIndex}`));

  const pages = model.pages.map((page) => ({
    ...page,
    blocks: page.blocks.filter((_, i) => !badBlocks.has(`${page.slug}#${i}`)),
  }));

  let business = model.business;
  if (issues.some((i) => i.code.startsWith("business"))) {
    const evidenceIds = business.evidenceIds.filter((id) => known.has(id));
    business =
      evidenceIds.length > 0
        ? { ...business, evidenceIds }
        : { ...business, evidenceIds: [], legalName: null, street: null, postalCode: null, city: null, phone: null, email: null, areaServed: [], sameAs: [] };
  }
  return { model: { ...model, pages, business }, removed: issues };
}
