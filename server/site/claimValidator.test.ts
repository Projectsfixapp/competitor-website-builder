import { describe, expect, it } from "vitest";
import type { SiteModel } from "../../shared/siteModel";
import { compileSite, SiteCompileError } from "./compiler";
import { hasErrors, pruneClaimViolations, validateClaims } from "./claimValidator";
import { elektroModel } from "./fixtures/elektro";

const clone = (): SiteModel => JSON.parse(JSON.stringify(elektroModel));

describe("Claim Validator", () => {
  it("Fixture hat keine Verstöße und keine Warnungen", () => {
    expect(validateClaims(elektroModel)).toEqual([]);
  });

  it("fehlende Evidenz-ID in stats ist ein harter Fehler und der Compiler bricht ab", () => {
    const m = clone();
    const stats = m.pages[0].blocks.find((b) => b.type === "stats");
    if (stats?.type !== "stats") throw new Error("Fixture ohne stats");
    stats.items[0].evidenceIds = ["gibt-es-nicht"];
    const issues = validateClaims(m);
    expect(issues.some((i) => i.severity === "error" && i.code === "evidence_missing" && i.pageSlug === "")).toBe(true);
    expect(hasErrors(issues)).toBe(true);
    expect(() => compileSite(m)).toThrow(SiteCompileError);
  });

  it("fehlende Evidenz in testimonials ist ein harter Fehler", () => {
    const m = clone();
    const t = m.pages[0].blocks.find((b) => b.type === "testimonials");
    if (t?.type !== "testimonials") throw new Error("Fixture ohne testimonials");
    t.items[0].evidenceIds = ["x"];
    expect(validateClaims(m).some((i) => i.severity === "error")).toBe(true);
  });

  it("business-Felder ohne Evidenz sind ein harter Fehler", () => {
    const m = clone();
    m.business.evidenceIds = [];
    expect(validateClaims(m).some((i) => i.code === "business_without_evidence")).toBe(true);
    m.business.evidenceIds = ["unbekannt"];
    expect(validateClaims(m).some((i) => i.code === "business_evidence_missing")).toBe(true);
    expect(() => compileSite(m)).toThrow(SiteCompileError);
  });

  it("Heuristik warnt bei Zahlen- und Superlativ-Behauptungen ohne Evidenz", () => {
    const m = clone();
    m.evidence = m.evidence.filter((e) => e.id !== "ev-gruendung");
    m.business.evidenceIds = ["ev-impressum"];
    // stats verweisen jetzt ins Leere, daher entfernen
    m.pages[0].blocks = m.pages[0].blocks.filter((b) => b.type !== "stats" && b.type !== "testimonials");
    const about = m.pages[3].blocks[0];
    if (about.type !== "textMedia") throw new Error("Fixture-Änderung");
    about.paragraphs = ["Über 500 Kunden vertrauen uns, wir sind Nr. 1 und der beste Betrieb. 100 % Zufriedenheit seit 1999."];
    const warnings = validateClaims(m).filter((i) => i.severity === "warning");
    const text = warnings.map((w) => w.message).join("\n");
    expect(text).toMatch(/500 Kunden/);
    expect(text).toMatch(/Nr\. 1/);
    expect(text).toMatch(/beste/);
    expect(text).toMatch(/100 %/);
    expect(text).toMatch(/seit 1999/);
    expect(warnings.every((w) => w.code === "unsupported_claim_pattern")).toBe(true);
    // Warnungen blockieren den Compiler nicht
    expect(() => compileSite(m)).not.toThrow();
  });

  it("Heuristik schweigt, wenn derselbe Wortlaut in einer Evidenz steht", () => {
    const m = clone();
    const about = m.pages[3].blocks[0];
    if (about.type !== "textMedia") throw new Error("Fixture-Änderung");
    about.paragraphs = ["Wir haben 12 Mitarbeitende und sind seit 2009 am Markt."];
    // "12 Mitarbeitende" steht in ev-gruendung
    expect(validateClaims(m).filter((i) => i.message.includes("12 Mitarbeitende"))).toEqual([]);
  });

  it("pruneClaimViolations entfernt unbelegte Blöcke und protokolliert sie", () => {
    const m = clone();
    const t = m.pages[0].blocks.find((b) => b.type === "testimonials");
    if (t?.type !== "testimonials") throw new Error("Fixture ohne testimonials");
    t.items[0].evidenceIds = ["x"];
    const { model, removed } = pruneClaimViolations(m);
    expect(removed).toHaveLength(1);
    expect(model.pages[0].blocks.some((b) => b.type === "testimonials")).toBe(false);
    expect(hasErrors(validateClaims(model))).toBe(false);
  });
});
