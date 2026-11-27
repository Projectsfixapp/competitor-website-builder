# Entscheidungen

Format: ID · Datum · Entscheidung · Begründung · Status (entschieden / Vorschlag / revidiert)

## D-001 · 27.11.2026 · Eigenständige Plattform statt Einbau in MitFrauSchmidt
- **Entscheidung (Dennis):** Ausbau nach `MASTER_BUILD_ORDER.md` in diesem Repo, eigener Branch `feat/geo-seo-plattform`.
- **Revidiert:** Entscheidung vom 06.08.2026 („Portierung nach MitFrauSchmidt"). Dort bereits portiert: `konkurrenzScraper.ts`, `ssrfSchutz.ts` — bleiben dort unangetastet.
- **Begründung:** Anleitung beschreibt eigene mandantenfähige Plattform mit eigenem Stripe; MitFrauSchmidt hat zahlende Kunden, Zuverlässigkeit dort Prio 1.
- **Status:** entschieden

## D-002 · 27.11.2026 · Voller Umfang Phase 0–8
- **Entscheidung (Dennis):** alles nach Anleitung inkl. 4K-Motion (Phase 5) und Growth-Editor (Phase 7).
- **Gegenposition dokumentiert:** Empfehlung war „durchgehender Pfad zuerst, Motion später" (Kosten je Kunde, Technikrisiko, Zielgruppe kauft nicht wegen Animation). Anleitung §14 verlangt ohnehin zuerst einen vertikalen Slice → Reihenfolge der Arbeit folgt §14, Umfang bleibt vollständig.
- **Status:** entschieden

## D-003 · 27.11.2026 · Review
- OCR-Review am Ende per `ocr delegate` (kein API-Kontingent); Codex läuft als Session-Reviewer.
- **Status:** entschieden

## D-004 · 27.11.2026 · Bindende Qualitätsmerkmale (ISO/IEC 25010:2023, abgeleitet nach 25002)
| Merkmal | Warum bindend | Messung |
|---|---|---|
| Funktionale Eignung | Claims nur mit Evidenz, keine erfundenen Rankings | Claim-Validator-Tests, §15-Abnahme |
| Sicherheit | fremde URLs, Uploads, KI-Code, Stripe, Mandanten | SSRF-/Injection-/Tenant-Leak-Tests, security-audit vor Livegang |
| Zuverlässigkeit | Jobs > 90 s, Provider-Ausfälle | idempotente, fortsetzbare Jobs; Retry-Tests; Positivkontrolle je Messung |
| Leistungseffizienz | generierte Seiten + Motion | Lab-Budgets LCP/INP/CLS, Motion an/aus |
| Interaktionsfähigkeit | Laien-Kunden, WCAG 2.2 AA | axe-Tests + manuelle Prüfung |
| Wartbarkeit | 8 Phasen, viele Adapter | Adaptervertrag, versionierte Prompts/Rubrics |
| Betriebssicherheit (Safety) | DNS-Umschaltung, Live-Deploy, Zahlungen | Freigabe-Gates, Rollback-Test |
| Kompatibilität | Altprojekte, bestehende UI | Migrationstest gegen Bestandsdaten |
| Flexibilität | Hosting EU, Provider tauschbar | Provider-Abstraktion, Env-Konfiguration |
- Zusätzlich **ISO/IEC 25059** (KI-System): Steuerbarkeit durch den Nutzer — keine Publikation per Chatbefehl allein (§12.1), Freigaben vor kostenintensiven Jobs.
- **Status:** entschieden

## D-005 · 27.11.2026 · Stack (übernimmt V-01..V-04 aus `ARCHITECTURE.md`)
- **MySQL 8 behalten** (V-01); Mandantentrennung über scoped Daten-Layer statt RLS. Revisionsprüfung am Gate G1.
- **Keine Redis-Queue vorerst** (V-02): Job-Tabelle + Worker mit `SKIP LOCKED`, Scheduler DB-gestützt. Redis/BullMQ erst bei mehreren Worker-Hosts oder messbarer Polling-Last.
- **tRPC behalten** (V-03); Express für SSE, Stripe-Webhook (Raw Body), Downloads, Preview-Gateway.
- **Content-Modell + deterministischer Compiler** für neue Builds (V-04); Alt-HTML als Legacy-Revision. Compiler-Technik per Spike P4-05.
- **Begründung:** Anleitung §2 „bestehenden Stack bevorzugen, keine unnötige Migration". Reversible Defaults gemäß §0.4.
- **Status:** entschieden als Default (reversibel), Bestätigung durch Dennis an Gate G0 offen

## D-006 · 27.11.2026 · Start-Provider (aus `PROVIDER_MATRIX.md`)
- SEO: DataForSEO + kostenlos PSI/CrUX/GSC. GEO: zuerst OpenAI Responses API Websuche, danach Gemini Grounding.
- Google AI Overviews nur über DataForSEO (keine offizielle API); Microsoft Copilot: keine API gefunden → `nicht verfügbar`.
- Modellnamen/Preise vor jeder Integration erneut gegen offizielle Doku prüfen (Recherche teils `nicht verifiziert`).
- **Status:** Vorschlag, Keys/Verträge fehlen
