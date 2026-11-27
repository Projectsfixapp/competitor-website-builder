# STATUS

Fortsetzen bei Kontextwechsel: diese Datei zuerst lesen, dann `TASKS.md`.

## Stand 27.11.2026 22:10
- **Branch:** `feat/geo-seo-plattform` (von `main` @ `31ccb87`), noch kein Commit.
- **Baseline gemessen:** `npx tsc --noEmit` exit 0 · `npx vitest run` 6 Dateien, 108/108 grün (Node v25.9.0, pnpm 10.4.1).
- **Phase 0 läuft:**
  - [x] Branch, Anleitung nach `docs/build/MASTER_BUILD_ORDER.md`
  - [x] `DECISIONS.md`, `GEO_RULES.md`, `STATUS.md`
  - [x] Repo-Audit → `CURRENT_STATE.md`, `ARCHITECTURE.md`, `TASKS.md` (165 Tickets), `TEST_MATRIX.md`
  - [x] Provider-Recherche → `PROVIDER_MATRIX.md` (fertig 22:11; Firecrawl-Kontingent erschöpft, Teile `nicht verifiziert`; Modellnamen/Preise vor Integration erneut gegen offizielle Doku prüfen)
  - [x] `SECURITY.md`, `OPERATIONS.md`
  - [x] Stack-Entscheidung D-005 (Default, Bestätigung Gate G0) · Provider D-006
  - [x] `.gitignore`: `!docs/build/` (vorher war ganz docs/build/ ignoriert)
- **Phase 1:** P1-01 ✓ · P1-02 ✓ · P1-03 ✓ (Revisionen, Migration 0008) · P1-04 ✓ (keine Base64 im Prompt) · P1-05 ✓ (atomarer Start-Claim, 409). Tests 142/142, tsc 0; jede neue Testgruppe mit Positivkontrolle rot gegen alten Code.
- **Offen aus P1-01..05:** MySQL-Integrationstest für Revisionen und Claim (kein Docker lokal → Server 2); Client-Meldung bei 409 präzisieren.
- **Neu priorisiert (D-007):** vertikaler Slice bis Dennis' Abnahme: SiteModel → Compiler (mehrseitig, LIMpact-Qualität, Animation, SEO/GEO) → geschützte Preview → Stripe (Einmal+Download / Betreuung) → Testinstanz S2 → Mail.
- **Läuft:** Subagent A `server/site/**` (Compiler, Bausteine, Animation, SEO/GEO, Claim-Validator, Content-Generator); Subagent B (site_builds, Preview-Gateway, Stripe, Entitlements, Download, Client). Beide in eigenen Worktrees, Merge + Pipeline-Anschluss durch Integrator.
- **Danach:** P1-06 ff. (Mandanten, Evidence Store, Job-Tabelle).

## Blocker
- Keine Keys/Verträge für SEO-/GEO-Provider verifiziert (wartet auf `PROVIDER_MATRIX.md`).
- 36-Monats-Vertrag: nur B2B, rechtliche Prüfung vor Produktivaktivierung (§10.1).
