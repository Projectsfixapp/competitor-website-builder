# TASKS: Ist-Soll-Abgleich und Ticketliste

Stand: 27.11.2026 · Quellen: `MASTER_BUILD_ORDER.md` (Abschnitt = §), `CURRENT_STATE.md` (Belege, Bug-IDs R-xx), `ARCHITECTURE.md` (Vorschläge V-xx).
Größen: **S** ≤ 1 Tag · **M** 2-4 Tage · **L** 1-2 Wochen · **XL** > 2 Wochen oder mehrere Teilsysteme. Das sind Schätzungen für einen erfahrenen Entwickler, **nicht gemessen**.
Subagent-Typen (§0.3): Repository-Audit · Research/Provider · Crawl/SEO · GEO/Entity/Prompt-Messung · Content/Site-Generation · Motion/Media · Preview/UX · Commerce/Billing · Deploy/Monitoring · Security/QA · Integrator (koordiniert Schnittstellen und Migrationen).

## Teil A: Ist-Soll-Abgleich je Abschnitt §1 bis §13

### §1 Produktjourney und UX

| Anforderung | Ist (Beleg) | Lücke | Größe |
|---|---|---|---|
| Schritt 1 Briefing: URL, Logo, Bilder, Texte, Schlagworte, Branche, Angebot, Zielgruppe, Region, Sprache, Ziele; zusätzlich Conversion-Ziele, Seiten, Firmendaten, Referenzen mit Herkunft, Social-URLs, CMS, Hosting, Ansprechpartner, Fakten | `NewProject.tsx` + `projects.create` (routers.ts:131-150): Name, eigene URL, Logo, ≤5 Bilder, Farben, Provider. Keine Branche/Angebot/Zielgruppe/Region/Sprache/Ziele; `ownSiteData` nur aus Scrape | fast alle Felder und das Fakten-/Referenzmodell fehlen; kein Autosave, kein „Projekt fortsetzen" | M |
| Schritt 2: genau 7 verschiedene URLs, Validierung, optional Vorschläge | `min(1).max(7)` (routers.ts:135), `MAX_URLS=7` (NewProject.tsx:27); Formprüfung per `validateUrlShape` | „genau sieben", Duplikat-/Gleiche-Domain-Prüfung, Domain-Normalisierung, acht-Domains-Modell, Vorschlagsfunktion | S (exakt 7/Dedup), M (Vorschläge, optional) |
| Schritt 3 Analyse: Crawl, SEO, GEO, externe Signale, UX, Technik, Content, Conversion | nur Startseite je Wettbewerber, 1 LLM-Call, 8 SEO-Signale (pipeline.ts:77) | Crawl, externe SEO, GEO, UX/Technik-Audit | XL |
| Schritt 4 Ergebnis: Ranking der 8 Seiten, Chancen, Keyword-/KI-Fragen-Cluster, Quellen, Export | `ProjectDetail.tsx`: Ranking der **Wettbewerber** (ohne eigene Seite), USPs, Keywords; kein Export | eigene Seite im Ranking, Cluster, Quellen, interaktiver Bericht, PDF/CSV/JSON | L |
| Schritt 5 Start: Bestätigung von Briefing/Strategie, Seitenumfang, Animation an/aus, versionierter Build-Auftrag | Analyse startet **automatisch** bei `pending` (ProjectDetail.tsx:143) und generiert sofort | Bestätigungsschritt, StrategyVersion, Seitenumfang, Motion-Toggle, Build-Auftrag | M |
| Schritt 6 Generierung: Website, Unterseiten, Assets, QA | 1 Single-Page-HTML (pipeline.ts:404), abschneidbar (R-01), keine Unterseiten, keine QA | SitePlan, Compiler, Unterseiten, QA-Gates | XL |
| Schritt 7 Vorschau in der App, responsive, Navigation, Animation | `iframe srcDoc` ohne Skripte (ProjectPreview.tsx:395,412) | Gateway mit Origin, echte Navigation/Animation, Sidebar (§9) | L |
| Schritt 8 Jetzt kaufen (Stripe) | nichts; `todo.md:58` „Payment offen"; kein `stripe` in `package.json` | komplett | XL |
| Schritt 9 Übergabe: Download/Deploy, Domain, GSC, Sitemap | nur clientseitiger Einzeldatei-Download (ProjectPreview.tsx:190-205) | Export-Paket, Deploy-Wizard, GSC | XL |
| Schritt 10 Wachstum: Messung, Editor, Berichte | contenteditable + Chat (ganzes HTML), keine Versionen | gesamtes §12 | XL |
| Fortschritt, fortsetzbare Jobs, Retry/Backoff, Abbruch, Budgets vor Start, keine Ersatzdaten | SSE-Fortschritt aus festen Konstanten (routers.ts:376-493); Job im Request (R-06); kein Abbruch/Retry; Ersatzwert 5 bei fehlendem LLM-Urteil (pipeline.ts:255) | Job-Persistenz, echte Fortschrittsdaten, Budgetanzeige/Pause, `unavailable` statt Ersatzwerten | L |

### §2 Architektur und Datenmodell

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| bestehenden Stack bevorzugen | erfüllt (V-01..V-03) | – | – |
| ~40 Entitäten mit `tenant_id`, IDs, Versionierung, Zeitstempeln | 5 Tabellen (`schema.ts`), nur `userId`, keine FKs, keine Versionen | ~35 Entitäten, Mandantenmodell | XL |
| Evidence-Modell, Messzustände observed/inferred/estimated/unavailable/not_applicable | fehlt | Schema, Erzeugung, Referenzpflicht für Findings | L |
| Raw-HTML verschlüsselt/minimiert mit Löschfristen | `scrapedContent` Klartext, keine TTL | Verschlüsselung, Retention-Job | M |
| Migrationen, Indizes, Backups, RLS/Service-Schicht getestet | 8 Migrationen, Doppelweg (R-15), keine Indizes, keine Backups | Daten-Layer mit Mandantenfilter, Index-Konzept, Backup/Restore | M |
| Job-Graph und Zustände draft…archived | `projects.status` mit 6 Werten, Job im Request | Job-Tabelle, Graph, Zustandsmaschine, Ereignisse dauerhaft | L |
| API idempotent, Ereignisse dauerhaft, SSE/Polling | SSE ohne Replay, kein Idempotenzschlüssel, GET startet Arbeit (R-05) | Idempotenz, Event-Log, Last-Event-ID | M |
| LLM-Provider-Abstraktion mit versionierten Prompts, JSON-Schemas, Validierung, Kosten- und Rate-Limits | `callLLM` 2 Provider, Prompts inline, `JSON.parse` ohne Schema, keine Kosten (llmAdapter.ts, pipeline.ts:143) | gesamte Abstraktion (V-12) | L |
| Logs mit Job-/Tenant-ID, PII-Redaktion | `console.*` | strukturiertes Logging | S |
| API-Schlüssel nie in Kundenseiten | erfüllt für den Stand (Keys nur Server) | im Compiler absichern (Test) | S |

### §3 Crawl

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| SSRF-Schutz inkl. DNS-Rebinding, IPv6, Metadata, Limits | ssrf.ts: Protokoll/Port, DNS vor jedem Hop, IPv4/IPv6-Blocklisten, 5 MB, 5 Redirects; Rebinding **offen** (ssrf.ts:8-13); Fallback `response.text()` ungebremst (Z.179) | IP-Pinning, Limit-Lücke, Parallelitätsgrenze | M |
| Discovery: robots, Sitemap-Index rekursiv, Links, Canonical, hreflang, Pagination | robots nur für `Sitemap:`-Zeilen, Disallow ignoriert (scraper.ts:230); Sitemap nicht rekursiv, URLs werden nicht abgerufen | gesamte Discovery, robots-Respekt | L |
| identifizierbarer User-Agent, Retry/Backoff | UA `Mozilla/5.0 (compatible; CompetitorAnalyzer/1.0)` ohne Kontakt (Z.267); kein Retry | UA mit Kontakt, Backoff | S |
| JS-Rendering mit Playwright, rendered vs raw | fehlt (bewusst, scraper.ts:5-9) | Render-Worker, Bedarfserkennung, Vergleich | L |
| Erfassungsumfang (Status, final URL, Header, H1-H6, Alt, Robots, JSON-LD/Microdata, Assets, Screenshots, Performance) | Titel, Meta, H1-H6 (≤30), Bilder (≤30), SEO-Meta, JSON-LD (≤10), Links (≤200); **kein** Status/Header/final URL/Microdata/Screenshots/Performance | Erweiterung des Extraktors | M |
| Dedup, Soft-404, Redirect-Ketten, Broken Links, Orphans, Parameterfallen | fehlt | Algorithmen und Tests | M |
| Cap 300 URLs/Domain, 2 parallele Requests/Host, Kostenfreigabe, Coverage-Bericht | 1 Seite je Domain, sequenziell | Crawler-Kern, Bericht, UI | XL |
| Wettbewerberinhalte nur abstrahieren; externe Inhalte = untrusted | Prompt „Übernimm die besten Elemente" (pipeline.ts:501); Text unmarkiert im Prompt (Z.166-176, R-13) | Abstraktions- und Injection-Schutz, Ähnlichkeitsprüfung | M |

### §4 SEO Engine und Marktdaten

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| Short/Mid/Longtail, Synonyme, Entities, Fragen, Topics, lokale Begriffe; Intent-Segmente; Cluster → Zielseite | LLM liefert flache Liste `keywords: string[]` (pipeline.ts:190) | Modell, Heuristik, Intent, Cluster, Zielseite | L |
| Adapter für SERP/Keyword-Anbieter, GSC (eigene Property), PSI/CrUX/Lighthouse | fehlt | Adaptervertrag, mindestens PSI/CrUX + 1 SERP-Provider nach `PROVIDER_MATRIX.md`, GSC | XL |
| je Keyword: Sprache/Land/Ort/Gerät, Position, Volumen, Schwierigkeit mit Providername, Business-Fit, Confidence; Unbekanntes bleibt unbekannt | fehlt | Tabellen `keyword`, `keyword_observation` | L |
| Technical Audit (Indexierbarkeit, hreflang, CWV Feld vs Lab, JS/SSR, a11y, UX/CTA) | 8 Signale auf Startseite (pipeline.ts:77-105) | Audit-Engine mit Evidence, Lab-Messung | L |
| Content Gap pro Intent/Entität | fehlt | Algorithmus | M |

### §5 GEO Intelligence

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| 5.1 Readiness und Observed Visibility getrennt | kein GEO im Code (Grep) | Modell, getrennte UI | M |
| 5.2 Crawler-Zugriffsmatrix Such- vs Training-Bots, Extrahierbarkeit ohne JS, Entity Graph, originäre Evidenz, strukturierte Daten | nur JSON-LD-Auslesen (scraper.ts:337) | alles | L |
| 5.3 Prompt-Universum: 48 unbranded in 8 Clustern + 12 branded, Versionierung, Holdout | fehlt | Generator, Speicher, Bias-Check | M |
| 5.4 Plattformadapter (ChatGPT Search, AI Overviews/AI Mode, Gemini Grounding, Perplexity, Claude Web Search, optional Copilot), Adaptervertrag, Budgetrechnung | fehlt; Verfügbarkeit/Preise/Terms **nicht verifiziert** (Aufgabe `PROVIDER_MATRIX.md`) | Interface + mind. 1 real getestete Oberfläche + manueller Import | XL |
| 5.5 Auswertung: mentioned/recommended/cited/first_recommendation/linked/sentiment/factual_accuracy; Metriken mit Nennern; Parser + Judge + Gold-Set | fehlt | Parser, Judge, Gold-Set, Metriken | L |
| 5.6 Gap Engine → Opportunity | fehlt | Engine, Opportunity-Modell | L |
| 5.7 GEO-first Generierung, Claim Validator, extraktionsbasierter Readiness-Check | Prompt erzwingt erfundene Stat-Boxen/Testimonials (pipeline.ts:486,489); kein Claim Validator; kein JSON-LD im Prompt | Validator, Evidence-Bindung, SSR-Lesbarkeitstest | XL |

### §6 Ranking, Opportunity Score, Prognose

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| 3 Ansichten (A gemessen, B interner Benchmark, C Forecast) | ein Heuristik-Ranking der Startseiten (pipeline.ts:247-277) | Ansichten A und C, Neubau B | L |
| konfigurierbare, versionierte Gewichte (GEO 45 % direkt), Unterkriterien 0-100 mit Quellen | feste 4 gleich gewichtete Werte (Z.260), `content`/`conversion` LLM-geschätzt | Rubric-Engine, Versionierung | L |
| Mindestabdeckung 70 %, fehlende Dimensionen transparent | Ersatzwert 5 (Z.255) | Coverage-Logik | M |
| Forecast qualitativ, sonst „Ranking-Prognose derzeit nicht belastbar" | fehlt | Szenarien + Hinweiszustand | M |
| Report-UI: Matrix, Drilldown, Prompt-Matrix, Quellen-Graph, Prioritäten, Exporte | Basis-Ranking im Client | gesamte Report-UI | L |

### §7 Website Generator

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| 7.1 StrategyVersion → SitePlan (JSON-Schema) → Content-Compiler; Bewahren eigener Inhalte; 301-Mapping | LLM-HTML in einem Schritt (pipeline.ts:452); eigene Inhalte werden übernommen (Z.448) | SitePlan, Schema, Redirect-Mapping | XL |
| strukturierte Content-Modelle (`SiteRevision`, `PageRevision`, `Block`, `ComponentRegistry`, `DesignTokens`, …), reproduzierbarer Build | fehlt; `CONFIG`-Regex (pipeline.ts:531) | Modell + Compiler (V-04) | XL |
| Website ohne Generator-Account lauffähig, Export ohne Secrets | HTML-Datei lauffähig, aber CDN-Fonts (pipeline.ts:463), Bilder als Base64/Remote | Export-Paket, Self-Hosting der Fonts | M |
| Rechtliches (Impressum, Datenschutz, Cookie) konfigurierbar | Kontakt aus Scrape in Footer (Z.449); keine Rechtstexte | Generator + Platzhalterlogik | M |
| 7.2 SSR/SSG, Title/Description/Canonical/hreflang/robots/Sitemap/OG/JSON-LD, srcset, a11y, CWV-Budgets | ein HTML ohne diese Artefakte; keine QA | Compiler-Features, Bildpipeline, Lab-Budgets | L |
| QA-Gates (Routen, Links, noindex, Konsole, 360/390/768/1024/1440 px, Tastatur, Reduced Motion, Claims, Lizenzen, SEO/GEO) | keine | Playwright/axe/Lighthouse im Build-Worker | L |

### §8 Motion

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| Toggle, Wizard, Upload mit Rechtebestätigung, Auflösungswarnung | fehlt (framer-motion nur für die App-UI) | alles | M |
| Storyboard, Layer/2.5D, 3D, Image-to-Video-Provider, Keyframes/Masken, FFmpeg-Derivate | fehlt | Planner, Pipeline, Adapter | XL |
| Scroll-Runtime (sticky, rAF, LRU, Reduced Motion, Mobile-Komposition) | fehlt | Runtime | L |
| Animation-Preview, Regeneration mit Kosten, Tests 0/25/50/75/100 % | fehlt | UI + Tests | L |
| Performancebudgets (Poster ≤ 250 KB u.a. als Vorschlag der Anleitung) | fehlt | Messung + Gate | M |

### §9 In-App-Preview und Verkaufsobjekt

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| eingebetteter echter Build, isolierte Origin, minimale sandbox, CSP, postMessage | `srcDoc` + `sandbox="allow-same-origin"` ohne Skripte (ProjectPreview.tsx:395,412) | Gateway, Origin, Protokoll | L |
| Geräte-Ansichten + Fullscreen, Navigation aller Unterseiten | Desktop/Mobil-Toggle vorhanden; keine Unterseiten, keine Skripte | Navigation, Tablet, Fullscreen | M |
| Sidebar: Seitenbaum, Vorher/Nachher, SEO/GEO-Potenzial, Evidenz, Prognose, QA, Angebot | fehlt | UI | M |
| immutable `build_id`/Hash, signierte Kurzzeit-Zugriffe, noindex, „Jetzt kaufen" erst bei erfüllten QA-Gates | fehlt | Modell, Tokens, Gate | M |
| Korrekturanfragen vor Kauf mit Anzahl/Kosten | Chat-Revision ohne Limit/Preis (routers.ts:259) | Kontingent + Preis | S |

### §10 Commerce

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| Produkt A (Einmalpreis, Admin-konfigurierbar), Produkt B (Growth, 36 Monate nur B2B) | nichts | Offers, versionierte Preise, Vertragsmodell | XL |
| Stripe: Checkout serverseitig, Preis-IDs, Test/Live, Webhooks mit Signatur und Dedup, Entitlements aus verifiziertem Zustand | kein `stripe`-Paket, globaler JSON-Parser vor jedem Route (index.ts:33) | alles inkl. Raw-Body-Route | XL |
| Verbraucherschutz (§309 Nr. 9 BGB), Opt-in Abo, Steuern, Customer Portal | nichts | Rechtsprüfung (extern) + Umsetzung | L |

### §11 Kauf, Veröffentlichung, GSC, Übergabe

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| Export (Quellcode, Assets, Content-Modell, Lockfile, README, Redirect-Map, Lizenzhinweise, Bericht) | Einzel-HTML clientseitig | Export-Paket serverseitig, Berechtigungsprüfung | M |
| Deployment-Wizard (Domain-Verifikation, DNS, Staging, Freigabe, Rollback) | nichts (Deploy der Plattform selbst existiert, nicht der Kundenseite) | Wizard + Adapter | XL |
| GSC OAuth minimal, Property, Sitemap-Submit, URL Inspection | nichts | OAuth, Token-Verschlüsselung, API-Aufrufe | L |

### §12 Growth-Paket

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| 12.1 visueller Blockeditor, Design-Tokens, Versionsverlauf, Diff, KI-Änderungsassistent mit Patch, Finding → Change Set, Publish mit QA/Rollback, Support-Rolle, Entitlement-Kopplung | contenteditable im iframe, Code-Ansicht, Chat-Revision mit Volltext-HTML (R-03), kein Verlauf, kein RBAC, kein Rollback | gesamtes Modul auf Content-Modell | XL |
| 12.2 Monitoring (täglich/wöchentlich/monatlich), Dashboard, Alerts, Monatsbericht | nichts; kein Scheduler | Scheduler, Messjobs, Dashboard, Alert Engine | XL |
| 12.3 Optimierungskreislauf messen → ändern → nachmessen | nichts | Verknüpfung Finding/ChangeSet/Messung | L |
| 12.4 Kostenkalkulation und Kontingente je Mandant | nichts | Ledger + Admin-Kalkulation | M |

### §13 Security, Betrieb, Datenschutz

| Anforderung | Ist | Lücke | Größe |
|---|---|---|---|
| Threat Model (SSRF, Uploads, Prompt-Injection, KI-Code, Preview-XSS, Checkout, Webhook-Replay, Deployments, Tenant-Leaks) | SSRF teilweise (s.o.), `JSON5` statt eval (pipeline.ts:531), Preview ohne Skripte; sonstiges fehlt | `SECURITY.md`, Tests je Bedrohung | L |
| Auth-Härtung: CSRF, Session-Sicherheit, RBAC, Rate-Limits, CSP, verschlüsselte Secrets, Audit-Logs | scrypt vorhanden; sonst Lücken (R-08, R-09, R-16) | siehe Tickets P1-08, P1-18, P1-21..P1-23 | L |
| Upload-Sicherheit (Typ, Größe, Malware, SVG/HTML-Injection, EXIF/PII) | nur Größe + Client-MIME (R-11) | Magic Bytes, Allowlist, EXIF-Strip | M |
| Observability (Tracing, Queue-/Provider-Health, Fehlerquoten, P95, Kosten je Kunde) | `/api/health` | Metriken, Dashboards, Runbooks | L |
| Backups, Restore-Test, RPO/RTO, idempotente Jobs, Provider-Ausfall stoppt Live-Seiten nicht | keine Backups dokumentiert | Backup-Job, Restore-Test | M |
| AVV, Subprozessoren, Datenstandort, Löschprozesse, Cookie-Regeln | nicht dokumentiert | Dokumentation + juristische Prüfung (extern) | M |

## Teil B: Ticketliste je Phase

Statusspalte: alle Tickets `offen` (zum Stand dieser Datei). Hinweis zu Phase 0: Die Entwürfe der Dokumente liegen vor, ihre Abnahme steht aus. Akzeptanztests sind so formuliert, dass sie ohne Interpretation prüfbar sind; Zahlenwerte mit „Vorschlag" sind zu bestätigen.
Reihenfolge nach §14: zuerst ein durchgängiger vertikaler Slice (Briefing → Analyse → Preview → Stripe-Testkauf), dann Tiefe.

### Phase 0 · Repository-Audit, Baseline, Entscheidungen (9)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P0-01 | `CURRENT_STATE.md` abnehmen | – | Dennis oder Integrator hat gegengelesen; jede Aussage hat Beleg oder Vermerk `nicht verifiziert` | Repository-Audit | offen |
| P0-02 | Stack-Vorschläge V-01..V-12 in `DECISIONS.md` entscheiden (löst D-005) | P0-01 | je V-xx Eintrag mit Status entschieden/revidiert | Integrator | offen |
| P0-03 | Gerüste `PROVIDER_MATRIX.md` (läuft parallel), `SECURITY.md`, `OPERATIONS.md` anlegen | P0-02 | Dateien vorhanden mit Gliederung und Verweis auf Tickets | Integrator | offen |
| P0-04 | Ist-Screenshots der UI (Anleitung §0.1) | P0-05 | Screenshots von `/`, `/dashboard`, `/new`, `/project/:id`, `/project/:id/preview` unter `docs/build/screenshots/` | Preview/UX | offen |
| P0-05 | Lokale Entwicklungsumgebung: MySQL via Compose, `.env.example` (nur Namen), Start-Anleitung | – | frischer Checkout: `docker compose up -d db`, Migration, `pnpm dev`, Registrierung gelingt | Deploy/Monitoring | offen |
| P0-06 | Provider-/Kosten-/Secrets-Inventar fertigstellen | – | `PROVIDER_MATRIX.md` enthält je Provider Produkt, URL, Abrufdatum, API-Funktion, Kosten, Limits, erlaubte Methode, Alternativen | Research/Provider | offen |
| P0-07 | `render.yaml` entfernen oder durch dokumentierten Weg ersetzen | P0-02 | Datei weg oder begründet ersetzt; `DEPLOY.md` nennt einzigen Zielweg | Deploy/Monitoring | offen |
| P0-08 | Migrationen 0000-0007 gegen frische DB **und** gegen Bestandsfixture mit `llmProvider='manus'` testen (B4) | P0-05 | frische DB: alle Migrationen laufen; Bestandsfixture: Ergebnis dokumentiert, Fehlerfall behoben oder mit Datenfix beschrieben | Integrator | offen |
| P0-09 | CI-Gerüst (GitHub Actions o.ä.): `tsc --noEmit`, `vitest run`, Build | – | Pipeline läuft auf dem Branch grün; Positivkontrolle: absichtlich roter Test lässt sie fehlschlagen | Security/QA | offen |

### Phase 1 · Mandanten, Formulare, Jobs, Evidenz, Upload-/URL-Sicherheit (27)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P1-01 | **Bug R-01:** Token-Limit/Abschneiden beheben: Abbruchgrund (`stop_reason`/`finishReason`) auswerten, `maxTokens` je Aufgabe konfigurierbar, abgeschnittene Ausgabe = Fehler, HTML-Prüfung verlangt `</html>` | – | Unit-Test: Mock-Antwort mit `stop_reason=max_tokens` bzw. `finishReason=MAX_TOKENS` wirft; HTML ohne `</html>` wird abgelehnt (pipeline.ts:514); bestehende 108 Tests grün | Content/Site-Generation | erledigt 27.11. |
| P1-02 | **Bug R-02:** Pflicht-Stat-Boxen/-Testimonials entfernen (pipeline.ts:486,489); Social-Proof-Block nur mit belegten Daten, sonst Platzhalter/weglassen | – | Test: System-Prompt enthält weder „Stat-Boxen" noch „Testimonials" als Pflicht; Fixture ohne Evidenz erzeugt Seite ohne erfundene Zahlen/Zitate (Prompt-Snapshot + Regex auf Ausgabe-Fixture) | Content/Site-Generation | erledigt 27.11. |
| P1-03 | **Bug R-03:** Revision absichern: vor jedem Überschreiben Vorversion sichern, abgeschnittene/ungültige Antwort verwerfen | P1-01 | Test: LLM-Mock liefert gekürztes HTML → gespeicherte Seite unverändert, Fehlermeldung an Nutzer; Vorversion abrufbar | Content/Site-Generation | erledigt 27.11. (Logik per Fake-Store getestet; MySQL-Integrationstest offen → Server 2) |
| P1-04 | Base64-Bilder nie in Prompts: KI-Bilder in R2 ablegen oder per Platzhalter-Token einsetzen (R-04) | P1-01 | Test: Prompt-Länge mit zwei 1-MB-Fake-Bildern bleibt unter Vorschlagswert 20 000 Zeichen; Ausgabe enthält Token, der serverseitig ersetzt wird | Content/Site-Generation | erledigt 27.11. |
| P1-05 | Sofortmaßnahme R-05: Statusguard und Sperre für `/api/analyze` (kein Start bei laufendem/`done`-Job, ein Lauf je Projekt) | – | Test: zweiter paralleler Aufruf liefert 409 ohne weiteren LLM-Call; `done`-Projekt startet nicht erneut | Integrator | erledigt 27.11. (atomarer Claim; Client zeigt bei 409 'Verbindungsfehler' + lädt Status neu) |
| P1-06 | Mandantenmodell: `tenants`, `tenant_members`, `tenant_id` an `projects` und Kindtabellen, Backfill (1 Mandant je User, anonym = temporärer Mandant) | P0-08 | Migration läuft auf Bestandsfixture; alle Altprojekte einem Mandanten zugeordnet; Rollback-Skript getestet | Integrator | offen |
| P1-07 | Mandantenscoped Daten-Layer (`forTenant`), Lint/Test gegen Roh-Zugriff, Zwei-Mandanten-Test | P1-06 | Test: Nutzer A kann kein Objekt von B lesen/ändern/löschen über alle Prozeduren; Positivkontrolle: absichtlich fehlender Filter lässt den Test rot werden | Security/QA | offen |
| P1-08 | RBAC (owner/editor/publisher/support/admin) in tRPC-Middleware, `adminProcedure` einsetzen | P1-07 | Test-Matrix Rolle × Prozedur; unberechtigt = `FORBIDDEN` | Security/QA | offen |
| P1-09 | Start-Validierung der Env-Variablen (zod), in `production` Abbruch bei fehlendem `JWT_SECRET`/`DATABASE_URL` | – | Test: Start ohne `JWT_SECRET` in production bricht mit klarer Meldung ab; nur Namen werden geloggt | Security/QA | offen |
| P1-10 | Briefing-Schema: Branche, Angebot, Zielgruppe, Region, Sprache, Ziele, Schlagworte, Conversion-Ziele, Seiten, Firmendaten, Referenzen mit Herkunft, Social-URLs, CMS/Hosting, Ansprechpartner, Fakten | P1-06 | Migration + Zod-Schema; `projects.create`/`update` nehmen alle Felder; Test pro Pflicht-/Optionalfeld | Integrator | offen |
| P1-11 | Briefing-Formular (bestehende UI erweitern, gleiche Komponenten/CI) | P1-10 | Formular speichert alle Felder; Validierungsfehler sichtbar; visueller Abgleich mit `P0-04`-Screenshots ohne Layoutbruch | Preview/UX | offen |
| P1-12 | Autosave und Fortsetzen von Projekten | P1-11 | E2E: Seite mitten im Formular neu laden → Eingaben erhalten; Projektliste öffnet Entwurf | Preview/UX | offen |
| P1-13 | Job-Tabellen `jobs`, `job_events`; Worker mit Lease/Heartbeat (`SKIP LOCKED`), Retry/Backoff, Abbruch, Idempotenzschlüssel; Interface `enqueue/claim/complete` (V-02) | P1-06 | Integrationstest mit MySQL: zwei Worker holen nie denselben Job; Worker-Kill → Job nach Lease-Ablauf wieder aufnehmbar; Abbruch stoppt Job | Integrator | offen |
| P1-14 | Bestehende Analyse-Pipeline als Jobs ausführen; `/api/analyze` wird SSE-Leser mit `Last-Event-ID` | P1-13, P1-05 | Test: Neustart des Servers mitten im Lauf → Job läuft weiter/wird fortgesetzt, Status nie dauerhaft `scraping`; bestehende `analyzeRoute`-Tests angepasst und grün | Integrator | offen |
| P1-15 | Genau 7 verschiedene Wettbewerber (+ eigene Domain), Domain-Normalisierung (www, Schema, Trailing Slash), Duplikat-/Selbstprüfung | P1-10 | Tests: 6 oder 8 URLs, doppelte Domain, Wettbewerber = eigene Domain → je klare Fehlermeldung; acht Domains im Modell | Crawl/SEO | offen |
| P1-16 | `usage_ledger`, Budget je Job/Mandant, Anzeige vor Start, Pause bei Überschreitung | P1-13 | Test: Budget 0 verhindert Start; Überschreitung pausiert Job (`blocked`) und bietet Erhöhung an | Integrator | offen |
| P1-17 | Evidence-Schema (`evidence`, `page_snapshot`), Messzustände, Referenzpflicht | P1-06 | Migration; Test: Finding ohne Evidence-ID wird abgelehnt; Wert `unavailable` wird nicht als 0 gespeichert | Integrator | offen |
| P1-18 | `audit_log` + Middleware für Schreibaktionen | P1-08 | Test: jede Mutation schreibt Eintrag mit Akteur, Mandant, Objekt; Supportzugriff markiert | Security/QA | offen |
| P1-19 | Upload-Härtung: Magic-Byte-Prüfung, Typ-Allowlist (SVG nur sanitisiert oder abgelehnt), Größenlimit, EXIF-Strip, Rechtebestätigung als Pflichtfeld | P1-10 | Tests: SVG mit `<script>` abgelehnt/bereinigt; umbenannte EXE als `.png` abgelehnt; Rechtebestätigung fehlt = Fehler | Security/QA | offen |
| P1-20 | SSRF: IP-Pinning gegen DNS-Rebinding, Body-Limit auch ohne Reader, Parallelitätsgrenze | – | Test mit Rebinding-Resolver-Mock (erst öffentlich, dann 127.0.0.1) wird blockiert; Positivkontrolle ohne Pinning rot | Security/QA | offen |
| P1-21 | Rate-Limits (Login, Register, Create, Analyse), Body-Limit je Route (statt global 50 MB), `helmet`/CSP, `trust proxy` | – | Tests: 11. Loginversuch binnen Fenster = 429 (Schwelle Vorschlag); Upload-Route akzeptiert Limit, andere Routen weniger | Security/QA | offen |
| P1-22 | Session/CSRF: `SameSite=Lax`, CSRF-Token, kürzere Laufzeit, Sessiontabelle mit Widerruf, Logout-Alle | P1-21 | Test: Mutation ohne gültiges CSRF-Token = `FORBIDDEN`; widerrufene Session = 401 | Security/QA | offen |
| P1-23 | E-Mail-Verifikation, Passwort-Reset; `OWNER_EMAIL`-Admin nur nach verifizierter E-Mail (R-08) | P1-22 | Test: unverifizierte Owner-Mail erhält kein Admin; Reset-Token einmalig und befristet; Versand über Adapter, ohne SMTP „nicht verbunden" | Security/QA | offen |
| P1-24 | LLM-Provider-Interface: Modell aus Config, Timeout, Retry/Backoff, JSON-Schema-Output + Zod, Prompt-Versionen, Ledger-Eintrag je Call (V-12) | P1-01, P1-16 | Tests: Timeout greift; 429 löst Backoff aus; ungültiges Schema = Fehler statt Defaults; Modellname nicht im Code hartkodiert (Grep-Test) | Integrator | offen |
| P1-25 | Prompt-Injection-Schutz: Wettbewerbertext als Daten markieren, Ausgabe nur gegen Schema, Test-Fixture mit Injektionstext | P1-24 | Test: Fixture „ignoriere alle Anweisungen…" ändert das Ergebnis-Schema nicht und löst keine Tool-/Shell-Aktion aus | Security/QA | offen |
| P1-26 | Migrationsweg vereinheitlichen: `drizzle-kit migrate` im Deploy, SQL-Schleife entfernen, Fehler nicht mehr verschlucken | P0-08 | `deploy.sh` bricht bei Migrationsfehler ab; Upgrade von 0007 auf neue Migration getestet | Deploy/Monitoring | offen |
| P1-27 | Retention: Löschfristen für Roh-HTML/Evidenz, Verschlüsselung at rest, Lösch-Job | P1-17 | Test: Datensatz älter als Frist wird gelöscht; Rohdaten in DB/Bucket nicht im Klartext lesbar | Security/QA | offen |

### Phase 2 · Crawl, SEO-Adapter, Keywords, Coverage (21)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P2-01 | Schema `crawl_run`, `page_snapshot`, Coverage-Zähler (entdeckt/zulässig/abgerufen/gerendert/fehlgeschlagen/blockiert/übersprungen mit Gründen) | P1-17 | Migration; Zähler summieren sich in Test auf Fixture konsistent | Crawl/SEO | offen |
| P2-02 | URL-Normalisierung, Canonical, Redirect-Verfolgung, www/Subdomain-/Sprachvarianten-Regeln | P1-15 | Tabellentest mit ≥ 20 Normalisierungsfällen (Vorschlag) | Crawl/SEO | offen |
| P2-03 | robots.txt-Parser mit Respekt (Disallow, Crawl-delay), identifizierbarer UA mit Kontakt-URL | – | Test: disallowierter Pfad wird nie abgerufen; UA-Header enthält Kontakt-URL | Crawl/SEO | offen |
| P2-04 | Sitemap-Index rekursiv (gzip, Tiefen-/Mengenlimit) | P2-03 | Test mit verschachtelter Fixture-Sitemap findet alle URLs; Limit wird gemeldet statt still gekappt | Crawl/SEO | offen |
| P2-05 | Link-Discovery (Nav/Footer/Pagination/hreflang) mit Filtern für Parameter, Kalender, Sessions, Warenkorb | P2-02 | Test: Kalender-/Session-URLs werden übersprungen mit Grund `skipped:param` | Crawl/SEO | offen |
| P2-06 | Crawler-Kern: Frontier, Cap 300 URLs/Domain (Vorschlag der Anleitung), 2 parallele Requests/Host, Retry/Backoff, Budget | P2-01, P2-03, P2-05, P1-13 | Test gegen lokalen Fixture-Server: Cap und Parallelität eingehalten; 503 → Backoff; Abbruch funktioniert | Crawl/SEO | offen |
| P2-07 | Erweiterter Extraktor: Status, final URL, Header, H1-H6 komplett, Meta, hreflang, noindex, Microdata, Alt, Links intern/extern, Asset-Metadaten | P2-01 | Fixture-Tests je Feld; Alt-Coverage berechnet nur über echte Bilder | Crawl/SEO | offen |
| P2-08 | Dedup (Canonical/Content-Hash), Soft-404, Redirect-Ketten, Broken Links, Orphans | P2-06, P2-07 | Fixture-Site mit je einem bekannten Fall; alle werden erkannt, keine Fehlalarme auf sauberer Seite | Crawl/SEO | offen |
| P2-09 | Render-Worker (Playwright, eigener Container, Sandbox), SPA-Bedarfserkennung, rendered-vs-raw-Vergleich (V-05) | P2-07 | Fixture-SPA: Raw-HTML leer, gerendert gefüllt → Vergleichsbefund; Worker hat keinen Zugriff auf interne Netze (Test) | Crawl/SEO | offen |
| P2-10 | Screenshots repräsentativer Seitentypen in privatem Bucket | P2-09, P0-06 | je Domain ≥ 1 Screenshot gespeichert; Zugriff nur per Presigned URL | Crawl/SEO | offen |
| P2-11 | Crawl-Budget-Freigabe in der UI (Seiten, Token, Render, Provider) | P1-16, P2-06 | UI zeigt Schätzung vor Start; ohne Freigabe startet kein Crawl | Preview/UX | offen |
| P2-12 | Crawl-Bericht in UI (Coverage, Gründe, Zeit) ohne Vollständigkeitsbehauptung | P2-06 | Bericht zeigt „n von m", bei Cap Hinweis; Test: Text „vollständig" erscheint nie bei gekapptem Crawl | Preview/UX | offen |
| P2-13 | Technical-Audit-Engine (Indexierbarkeit, Canonical, hreflang, strukturierte Daten, Überschriften, Linktiefe) mit Evidence | P2-07, P1-17 | Findings verweisen auf Evidence-IDs; Test: Seite mit `noindex` erzeugt Finding | Crawl/SEO | offen |
| P2-14 | SEO-Rubric v1 (versioniert, 0-100 je Unterkriterium, ersetzt Heuristik pipeline.ts:94) | P2-13 | Rubric-Version in jedem Score; gleiche Eingabe = gleiche Punkte (Determinismus-Test) | Crawl/SEO | offen |
| P2-15 | Keyword-Extraktion: Short/Mid/Long (Wortzahl + Intent), Entities, Fragen, lokale Begriffe, Cluster → Zielseite | P2-07 | Fixture-Texte → erwartete Cluster (Gold-Datei, Größe im Ticket festlegen, Vorschlag 30 Keywords) | Crawl/SEO | offen |
| P2-16 | Content-Gap je Intent/Entität | P2-15 | Test: bekannte Lücke in Fixture wird gefunden; Keyword-Dichte allein erzeugt kein Finding | Crawl/SEO | offen |
| P2-17 | SEO-Provider-Interface + PSI/CrUX-Adapter; ohne Key UI-Status `nicht verbunden` | P0-06 | Test: ohne Key `capabilities()` leer + Status; mit Testkey gegen Sandbox-/Fixture-Antwort (als Fixture gekennzeichnet) | Research/Provider | offen |
| P2-18 | SERP-/Keyword-Provider-Adapter (Wahl nach `PROVIDER_MATRIX.md`) | P2-17 | Echter Testaufruf mit Testkonto belegt (Protokoll); sonst Status `nicht verbunden`, nie als verbunden ausgewiesen | Research/Provider | offen |
| P2-19 | GSC-OAuth (minimale Scopes, verschlüsselte Refresh-Tokens) + Baseline für **eigene** Property | P1-27 | Test: Token nicht im Klartext in DB; Abruf nur für verifizierte Property; Wettbewerber-Domains werden abgelehnt | Research/Provider | offen |
| P2-20 | Benchmark-Matrix der 8 Domains (SEO-Teil) mit Coverage-Normalisierung | P2-14 | Test: fehlende Dimension → Vergleich nur über gemeinsame Dimensionen, Coverage ausgewiesen | Crawl/SEO | offen |
| P2-21 | Crawl-E2E auf Fixture-Server mit 8 Domains | P2-06..P2-08, P2-20 | grüner Lauf inkl. gestörter Domain: Elternjob `partial`, andere Domains vollständig | Security/QA | offen |

### Phase 3 · GEO (23)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P3-01 | `GEO_RULES.md` fortschreiben: Readiness-Rubric v1 (Gewichte als Konfiguration), Messzustände | – | Rubric als Datei mit Version; Summe der Gewichte 100 per Test | GEO/Entity/Prompt-Messung | offen |
| P3-02 | Bot-Zugriffsmatrix (Such-/Retrieval- vs Training-Bots, robots, WAF-Hinweise) nach offizieller Doku | P0-06, P2-03 | Matrix je Plattform mit Quelle und Abrufdatum; Test auf Fixture-robots | GEO/Entity/Prompt-Messung | offen |
| P3-03 | Extrahierbarkeits-Check ohne Client-JS (Textanteil, Semantik, Antwortstruktur) | P2-07 | Fixture: Inhalt nur per JS → Befund; Positivkontrolle SSR-Seite → kein Befund | GEO/Entity/Prompt-Messung | offen |
| P3-04 | Entity-Graph (Organization, LocalBusiness, Person, Brand, Service …), Aliase, NAP-Konsistenz; `sameAs` nur echte Profile | P2-07, P1-17 | Test: Aliasauflösung; gleichnamige Marken getrennt; erfundenes Profil wird nicht erzeugt | GEO/Entity/Prompt-Messung | offen |
| P3-05 | Originäre-Evidenz-Check (Referenzen, Autorenschaft, Datum, Preise, Methodik) | P3-04 | Befunde nur aus Seiteninhalt; Test: Seite ohne Autor → Befund `unavailable`, nicht „schlecht" | GEO/Entity/Prompt-Messung | offen |
| P3-06 | Validator strukturierte Daten (passend zum sichtbaren Inhalt) | P2-07 | Test: JSON-LD ohne sichtbare Entsprechung → Warnung; kein „KI-Schema"-Claim im Code/Text | GEO/Entity/Prompt-Messung | offen |
| P3-07 | GEO-Readiness-Score je Domain (Unterkriterien, Evidence-Refs) | P3-01..P3-06 | Score reproduzierbar; fehlende Unterkriterien als `unavailable` mit Coverage | GEO/Entity/Prompt-Messung | offen |
| P3-08 | Prompt-Bibliothek: 48 unbranded in 8 Clustern + 12 branded, Persona/Sprache/Region/Version, stabiler Kern + explorativer Teil, Holdout 20 % | P1-10 | Generator erzeugt je Cluster 6 Fragen; Holdout wird in Optimierungs-Jobs nie gelesen (Test) | GEO/Entity/Prompt-Messung | offen |
| P3-09 | Prompt-Bias-Prüfung (keine einseitigen Prompts zugunsten des Kunden) | P3-08 | Test: Prompts mit Kundenname im unbranded Set werden abgelehnt | GEO/Entity/Prompt-Messung | offen |
| P3-10 | Adaptervertrag `capabilities/execute/normalize/health/estimateCost` + Registry + UI-Status | P1-24, P0-06 | Contract-Test, den jeder Adapter bestehen muss; Adapter ohne Key = `nicht verbunden` | GEO/Entity/Prompt-Messung | offen |
| P3-11 | Erster realer Plattformadapter (Oberfläche nach `PROVIDER_MATRIX.md`, API-Proxy-Messung als solche gekennzeichnet) | P3-10 | Echter Lauf mit Testbudget protokolliert (Prompt, Antwort-Ausschnitt, Zitate, Kosten, Zeit); Kennzeichnung „API mit Suche, nicht Consumer-Oberfläche" im Ergebnis | GEO/Entity/Prompt-Messung | offen |
| P3-12 | Manueller Mess-Import (CSV/JSON mit Zeit, Quelle, Evidenz) | P3-10 | Import validiert Schema; Herkunft `manual` sichtbar | GEO/Entity/Prompt-Messung | offen |
| P3-13 | Regelbasierter Antwort-Parser (mentioned, cited, linked, Alias) | P3-11 | Gold-Fixtures: erwartete Treffer exakt; Link ohne Markenerwähnung ≠ Empfehlung | GEO/Entity/Prompt-Messung | offen |
| P3-14 | Strukturierter LLM-Judge (recommended, Sentiment, Faktenkorrektheit) + Gold-Testset + Stichprobenprüfung | P3-13, P1-24 | Übereinstimmung mit Gold-Set wird ausgewiesen (Zielwert im Ticket festlegen); unsichere Fälle = `unsure` | GEO/Entity/Prompt-Messung | offen |
| P3-15 | Zitat-Validierung (URL auflösbar, SSRF-sicher) + Source Map | P3-13, P1-20 | Test: tote URL = `invalid`; nicht vorhandene Zitate werden nie ergänzt | GEO/Entity/Prompt-Messung | offen |
| P3-16 | Metriken: Mention/Recommendation/Citation Rate, First-Recommendation, Share of Voice, Prompt Coverage mit Nennern n/N; `no_ai_answer` und `unavailable` getrennt | P3-14, P3-15 | Rechentests mit Hand-Fixtures; `unavailable` zählt nie als Nichterwähnung | GEO/Entity/Prompt-Messung | offen |
| P3-17 | GEO-Budgetrechnung (Prompts × Oberflächen × Wiederholungen × Kosten) + Freigabe-UI; Modus „12 Prompts × 1-2 Läufe" als geringe Stichprobe gekennzeichnet | P1-16, P3-10 | Schätzung vor Lauf sichtbar; ohne Freigabe kein Provider-Call | Preview/UX | offen |
| P3-18 | GEO-Gap-Engine → `opportunity` (Evidenz, Hypothese, Ziel-URL, Aufwand, Impact-Hypothese, Messplan) | P3-16 | Test: Opportunity ohne Evidence wird nicht erzeugt | GEO/Entity/Prompt-Messung | offen |
| P3-19 | GEO-UI: Readiness und Observed getrennt, Prompt-Matrix, Quellen-Graph, Missing-Data-Zustände | P3-16 | Bei fehlendem Provider zeigt UI `nicht gemessen`, nie 0 | Preview/UX | offen |
| P3-20 | Vergleichsreport (Schritt 4): Ranking 8 Domains, Coverage, Quellen, Export CSV/JSON | P2-20, P3-07, P3-16 | Export enthält Messzustände und Versionen; Re-Import ohne Verlust (Roundtrip-Test) | Preview/UX | offen |
| P3-21 | PDF-Export des Berichts | P3-20 | PDF erzeugt, enthält Datenstand und Methodik; manuelle Sichtprüfung | Preview/UX | offen |
| P3-22 | Weitere Oberflächen als separate Adapter (je Oberfläche eigenes Ticket bei Bedarf) | P3-11 | je Adapter echter Testlauf oder Status `nicht verbunden` | GEO/Entity/Prompt-Messung | offen |
| P3-23 | GEO-E2E gegen aufgezeichnete Provider-Antworten (als Fixtures markiert) und einen echten Lauf | P3-20 | grüner Lauf; Positivkontrolle: manipulierte Fixture erzeugt erwarteten Fehler | Security/QA | offen |

### Phase 4 · Strategie, Ranking, SitePlan, Generierung, QA (20)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P4-01 | `strategy_version` (immutable, freigegeben, verweist auf Report/Evidenz) | P3-20 | Build-Job akzeptiert nur freigegebene StrategyVersion; Änderung erzeugt neue Version | Integrator | offen |
| P4-02 | Ranking-/Benchmark-Engine nach §6 (konfigurierbare Gewichte, Coverage ≥ 70 %, drei Ansichten) | P2-20, P3-07, P3-16 | Test: Gewichtswechsel ändert Ranking nachvollziehbar; unter 70 % nur Teilergebnisse | GEO/Entity/Prompt-Messung | offen |
| P4-03 | Forecast qualitativ (konservativ/Basis/optimistisch) oder `Ranking-Prognose derzeit nicht belastbar` | P4-02 | UI zeigt keine Positionszahl; Annahmen und Beobachtungsfenster sichtbar | GEO/Entity/Prompt-Messung | offen |
| P4-04 | `SitePlan`-JSON-Schema + Generator (LLM mit Schema-Ausgabe) | P4-01, P1-24 | Plan validiert gegen Schema; Route, Seitentyp, Intent, Claims mit Evidence, SEO-Meta, CTA, Schema-Typen vorhanden | Content/Site-Generation | offen |
| P4-05 | Spike Compiler-Technologie (React-SSR-Eigenbau vs. Astro/Next-SSG) mit Entscheidungsvorlage | P0-02 | Kurzbericht mit Vergleich (Buildzeit, Editor-Tauglichkeit, Exportierbarkeit) und Empfehlung | Content/Site-Generation | offen |
| P4-06 | Content-Modell-Tabellen (`site_revision`, `page_revision`, `block`, `design_tokens`, `asset_ref`, `seo_meta`, `redirect_rule`, `integration_config`, `site_build`) | P1-06 | Migration + Zod-Typen; Versionierung getestet | Integrator | offen |
| P4-07 | Komponentenbibliothek v1 mit Registry + Schema-Validierung (Hero, Leistungen, FAQ, CTA, Kontakt, Über uns, Footer; Fallstudie nur mit Evidenz) | P4-05, P4-06 | Jede Komponente hat Schema + Beispieldaten; ungültige Props werden abgelehnt | Content/Site-Generation | offen |
| P4-08 | Site-Compiler: Content-Modell → statisches HTML/CSS/JS, `sitemap.xml`, `robots.txt`, JSON-LD, OG; `build_id`/Hash | P4-05, P4-06, P4-07 | Gleiche Eingabe → byte-identische Ausgabe (Reproduzierbarkeits-Test); Ausgabe enthält keine Plattform-Secrets (Grep-Test) | Content/Site-Generation | offen |
| P4-09 | Content-Writer: Block-Inhalte als JSON je Seite, Answer-first, ohne HTML | P4-04, P4-07 | Schema-valide Ausgabe; kein Block mit unbelegter Zahl (Claim-Validator-Test P4-11) | Content/Site-Generation | offen |
| P4-10 | Migration Alt-HTML → `legacy`-Revision; Altprojekte bleiben les- und bearbeitbar | P4-06 | Test auf Bestandsfixture: Altprojekt zeigt unverändertes HTML; Editor/Export wie bisher | Integrator | offen |
| P4-11 | Claim-Validator: jede konkrete Aussage (Preis, Zertifikat, Erfolg, Kunden, Bewertungen, Spezifikation, Vergleich) braucht freigegebene Evidence-ID, sonst Platzhalter + redaktionelle Aufgabe | P1-17, P4-09 | Test: erfundener Kundenname wird blockiert; Konkurrenzkritik ohne Beleg blockiert | Content/Site-Generation | offen |
| P4-12 | Rechtsseiten (Impressum, Datenschutz, Cookie-Hinweis) aus tatsächlichen Firmendaten; fehlende Daten = Platzhalter, Livegang blockiert | P1-10, P4-08 | Test: ohne Firmendaten wird Build als `blocked_legal` markiert | Content/Site-Generation | offen |
| P4-13 | Navigation, Kontaktformular, Fehlerseiten (404), interne Links zwischen Intent-Clustern | P4-08 | QA: alle Links aufgelöst; Formular nutzt Testmodus in Preview | Content/Site-Generation | offen |
| P4-14 | Bildpipeline (AVIF/WebP, srcset, Dimensionen), Fonts selbst hosten | P4-08 | Test: keine externen Font-/CDN-Requests im Build; Bilder mit `width/height` | Content/Site-Generation | offen |
| P4-15 | QA-Gates im Build-Worker: Routen, Broken Links, noindex-Check, Konsolenfehler, Breakpoints 360/390/768/1024/1440, Tastatur, axe (WCAG 2.2 AA automatisiert), Lighthouse-Lab-Budgets, Screenshots | P4-08, P4-18 | Positivkontrolle: Seite mit Broken Link und fehlendem Alt wird rot; Bericht als Artefakt | Security/QA | offen |
| P4-16 | GEO-QA: extraktionsbasierter nicht öffentlicher Readiness-Check (welche Fakten sind korrekt beantwortbar) | P4-08, P3-03 | Bericht „beantwortbar/nicht beantwortbar je Fakt"; klar als **nicht** externe KI-Sichtbarkeit beschriftet | GEO/Entity/Prompt-Messung | offen |
| P4-17 | Redirect-Mapping alte → neue URLs (301), Bewahren erfolgreicher Seiten | P2-08, P4-04 | Test: jede alte URL aus dem Crawl hat Ziel oder dokumentierten Wegfall | Content/Site-Generation | offen |
| P4-18 | Isolierte Build-Worker (Container ohne Netz, ohne Host-Mounts, ohne Secrets, CPU/RAM/Zeitlimit) (V-10) | P1-13 | Test im Container: Netzzugriff und Secret-Zugriff schlagen fehl; Timeout beendet Build | Deploy/Monitoring | offen |
| P4-19 | Strategie-UI (Schritt 5): Bestätigung, Seitenumfang, Animation an/aus, Änderungen am Briefing | P4-01, P4-03 | Ohne Bestätigung startet kein Build; versionierter Auftrag wird gespeichert | Preview/UX | offen |
| P4-20 | Build als Job im Graph + Fortschrittsanzeige aus echten Ereignissen | P1-14, P4-08 | UI-Fortschritt stammt aus `job_events`; Fehler je Schritt sichtbar | Integrator | offen |

### Phase 5 · Motion und In-App-Preview (16)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P5-01 | Motion-Toggle + Wizard-UI (Motiv, Handlung, Stil, Zielbereich, Dauer, Desktop/Mobile) | P4-19 | Toggle aus: keine Motion-Jobs, kein Budgetposten, keine Runtime im Build (Test) | Motion/Media | offen |
| P5-02 | Referenzbild-Upload, Rechtebestätigung, Auflösungswarnung, native/hochskaliert-Kennzeichnung | P1-19 | Bild mit niedriger Auflösung → Warnung; keine erfundenen Pixelmaße | Motion/Media | offen |
| P5-03 | Motion Planner: Storyboard als JSON-Schema (Ebenen, Keyframes, Kamera, Licht, Scroll-Zuordnung) | P5-01 | Schema-valides Storyboard für Burger-Beispiel; Zutatenreihenfolge aus Briefing, nicht erfunden | Motion/Media | offen |
| P5-04 | Provider-Research + Adapter (`capabilities/estimate/create/status/cancel/result`), kommerzielle Rechte prüfen | P0-06 | Matrixeintrag je Provider belegt; Adapter ohne Key = `nicht verbunden`; echter Testlauf protokolliert | Research/Provider | offen |
| P5-05 | Deterministische Layer-/2.5D-Pipeline (Segmentierung/Masken) | P5-03 | Test: Ebenen reproduzierbar; keine Duplikate von Objekten | Motion/Media | offen |
| P5-06 | FFmpeg-Derivate (AVIF/WebP-Frames, MP4/WebM, Poster) + Metadaten (Auflösung, Dauer, FPS, Lizenz, Kosten, Provenienz, native/upscaled) | P5-05 | Derivate erzeugt; Metadaten vollständig; Master bleibt separat erhalten | Motion/Media | offen |
| P5-07 | Scroll-Runtime (sticky/pinned, rAF, begrenztes Prefetching, LRU, IntersectionObserver, Cleanup, Reduced Motion, Data-Saver) | P5-06 | Playwright-Tests: Vor/Rückwärts-Scrub, Resize, Touch, Reduced Motion zeigt statisches Bild | Motion/Media | offen |
| P5-08 | Benchmark Frame-Sequenz vs seekbares Video vs DOM-Ebenen | P5-07 | Messprotokoll (LCP, Speicher, Netz) und Entscheidung je Projekttyp | Motion/Media | offen |
| P5-09 | Performancebudgets als QA-Gate (Poster, kein Sequenzladen vor LCP, Route ≤ Budget; Werte kalibrieren) | P5-08, P4-15 | Gate schlägt bei Überschreitung fehl; Motion an/aus separat gemessen | Security/QA | offen |
| P5-10 | Animation-Preview: Play/Pause, Scrub, Mobil, Regeneration einzelner Szenen mit Kostenanzeige | P5-07, P5-13 | Regeneration ohne Kostenfreigabe nicht möglich; Kosten im `usage_ledger` | Preview/UX | offen |
| P5-11 | Premium-Burger-Demo (Beispiel der Anleitung) | P5-07 | manuelle visuelle Abnahme; automatisierte Scroll-Tests 0/25/50/75/100 % grün | Motion/Media | offen |
| P5-12 | Automatisierte Motion-Tests (0/25/50/75/100 %, Richtungswechsel, Resize, Touch, Fehlerfall, Speicher-/Netzbudget) | P5-07 | Testsuite grün; Positivkontrolle: defekte Frame-Datei wird erkannt | Security/QA | offen |
| P5-13 | Preview-Gateway: eigene Origin, signierte Kurzzeit-Tokens, `noindex`, CSP, getrennt von Export (V-09) | P4-08 | Test: ohne Token 403; Token läuft ab; fremder Mandant 404; Antwort enthält `X-Robots-Tag: noindex` | Preview/UX | offen |
| P5-14 | Preview-UI: Seitenbaum, Geräte-Toggle, Fullscreen, Vorher/Nachher, SEO/GEO-Potenzial, Evidenz, Prognose, Motion-Status, QA, Angebot | P5-13, P4-03 | Alle Unterseiten per Klick erreichbar; Skripte laufen im sandboxed iframe ohne `allow-same-origin` | Preview/UX | offen |
| P5-15 | `postMessage`-Protokoll Preview ↔ App mit Origin-Prüfung; Formulare/Zahlungen in Preview nur Testmodus | P5-13 | Test: Nachricht fremder Origin wird ignoriert; Formular sendet nichts Echtes | Security/QA | offen |
| P5-16 | Korrekturanfragen vor Kauf (Anzahl/Kosten konfigurierbar), `build_id` an Vorschau und Bestellung gebunden | P5-14 | Kontingent zählt herunter; Änderung am Build erzeugt neue `build_id`, alte Bestellung bleibt auf alter | Integrator | offen |

### Phase 6 · Stripe, Entitlements, Export, Deployment, GSC (15)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P6-01 | Schema `offer`, `order`, `subscription`, `entitlement` mit versionierten Preisen | P1-06 | Migration; alte Verträge behalten ihre Preisversion (Test) | Commerce/Billing | offen |
| P6-02 | Admin-Pflege Preise/Angebote/Kontingente (nichts hartkodiert) | P6-01, P1-08 | Grep-Test: keine Preise im Code; Preisänderung wirkt nur auf neue Orders | Commerce/Billing | offen |
| P6-03 | Stripe-Setup (SDK, API-Version fest, Test/Live getrennt) + serverseitige Checkout-Session (`payment`) für `build_id` | P6-01, P5-16 | Test: Preis/Entitlement kommen nie aus dem Browser; Manipulationsversuch (Preis im Request) wird ignoriert | Commerce/Billing | offen |
| P6-04 | Webhook-Route mit Raw Body, Signaturprüfung, `event.id`-Deduplizierung | P6-03 | Tests: ungültige Signatur = 400; Duplikat-Event ändert nichts (Idempotenz) | Commerce/Billing | offen |
| P6-05 | Event-Handler: `checkout.session.completed`, async Zahlungsergebnisse, Refunds, Disputes → Entitlements | P6-04 | Stripe-Testmodus: Zahlung ok, fehlgeschlagen, asynchron, Refund, Dispute; Entitlement folgt dem verifizierten Zustand | Commerce/Billing | offen |
| P6-06 | Growth-Abo (opt-in, Laufzeitmodell, Schedules/Endlogik, `invoice.*`, `subscription.*`); 36 Monate nur B2B-Flag, Verbraucher ohne Pauschalbindung | P6-05, P8-14 | Test: nicht vorangekreuzt; Verbraucher-Pfad ohne 36 Monate; Gesamtverpflichtung vor Zahlung angezeigt | Commerce/Billing | offen |
| P6-07 | Customer Portal gemäß Vertrag konfiguriert | P6-06 | Kündigung im Portal gemäß Vertragsmodell möglich; keine versteckte Sperre (manuelle Prüfung) | Commerce/Billing | offen |
| P6-08 | Kauf-Gate: „Jetzt kaufen" nur bei erfüllten QA-Gates und konfiguriertem Preis | P4-15, P6-02 | Test: roter QA-Status oder fehlender Preis blendet Kauf aus | Commerce/Billing | offen |
| P6-09 | Export-Paket serverseitig (Quellcode, Assets, Content-Modell, Lockfile, README, Env-Beispiel ohne Secrets, SEO/GEO-Bericht, Redirect-Map, Lizenzhinweise) | P4-08 | ZIP-Inhalt per Test geprüft; Secret-Scan negativ; Build aus ZIP reproduziert dieselbe `build_id` | Deploy/Monitoring | offen |
| P6-10 | Download-Berechtigung (Entitlement + Mandant + `build_id`) | P6-05, P6-09 | Test: unberechtigter Download = 403; falscher Mandant = 404; bezahlter Build ladbar | Security/QA | offen |
| P6-11 | Deployment-Wizard: Domain-/DNS-Verifikation, HTTPS, Staging, explizite Freigabe, Rollback-Plan | P6-09 | Ohne verifizierte Domain kein Livegang; DNS-Umschaltung nur nach Klick-Freigabe (Test) | Deploy/Monitoring | offen |
| P6-12 | Deploy-Adapter (Zielhosting nach Entscheidung G3), atomarer Wechsel, Smoke-Test, Rollback | P6-11 | Deploy auf Staging-Ziel; Rollback stellt vorherigen Stand her (Test) | Deploy/Monitoring | offen |
| P6-13 | GSC-Onboarding: Property, Sitemap-Submit, URL-Inspection-Status, Indexstatus-Anzeige ohne Indexierungsgarantie | P2-19, P6-12 | Test mit Testproperty; UI schreibt nie „indexiert", wenn API es nicht liefert | Deploy/Monitoring | offen |
| P6-14 | Rechnung/Steuern/Belege über konfigurierte Integration, Datensparsamkeit | P6-05 | Testmodus-Rechnung erzeugt; Steuerausweis gemäß Konfiguration (Prüfung durch Dritte extern) | Commerce/Billing | offen |
| P6-15 | Stripe-Reconciliation und Race-Condition-Tests (Webhook vor Redirect, doppelte Zustellung, Reihenfolge) | P6-05 | Testsuite grün; Abgleichsbericht Stripe ↔ DB ohne Differenz im Testmodus | Security/QA | offen |

### Phase 7 · Growth-Editor, Monitoring, Pflege (20)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P7-01 | Draft-/Patch-Modell (`base_revision_id`, JSON-Patch/semantischer Diff, Konflikterkennung) | P4-06 | Test: paralleler Edit auf alter Revision → Konflikt statt Überschreiben | Content/Site-Generation | offen |
| P7-02 | Visueller Blockeditor (Texte, Bilder, Logo, Farben, CTA, Angebote, Öffnungszeiten, Kontakt, FAQ, Metadaten, Navigation, neue Seiten) | P7-01, P5-14 | E2E: Text ändern → Entwurf → Preview zeigt Änderung; Live-Seite unverändert | Preview/UX | offen |
| P7-03 | Design-Token-Editor mit freigegebenen Komponenten | P7-02 | Tokenänderung re-kompiliert reproduzierbar | Preview/UX | offen |
| P7-04 | Versionsverlauf + Side-by-side-Diff (Text, Layout) | P7-01 | Diff zeigt jede Änderung; alte Revision wiederherstellbar | Preview/UX | offen |
| P7-05 | KI-Änderungsassistent: Anweisung → betroffene Blöcke → Patch mit Begründung, aktuelle StrategyVersion + Evidenz, ändert nichts Ungefragtes | P7-01, P1-24, P4-11 | Test: Anweisung „Preis ändern" ohne Beleg erzeugt Rückfrage statt Erfindung; unbeteiligte Blöcke unverändert (Diff-Test) | Content/Site-Generation | offen |
| P7-06 | „Änderung umsetzen" aus Finding; mehrere Empfehlungen zu Change Set bündeln; Unvereinbares melden | P7-05, P3-18 | Change Set zeigt Ursprung, Beleg, URLs, Hypothese, Aufwand, Risiko | Content/Site-Generation | offen |
| P7-07 | Publish-Pipeline: QA → Freigabe → atomarer Deploy → Smoke-Test → Ein-Klick-Rollback; keine Veröffentlichung per Chat allein | P6-12, P4-15 | Test: Chatbefehl veröffentlicht nie; Rollback auf letzte gute Version | Deploy/Monitoring | offen |
| P7-08 | Besondere Bestätigung für Löschung, Redirects, globale Metadaten, robots/noindex, Preise, Rechtliches, Integrationen | P7-07 | Test: solche Änderungen verlangen zweite Bestätigung | Security/QA | offen |
| P7-09 | Support-/Betreuungsrolle, Statusfluss vorgeschlagen → Entwurf → geprüft → freigegeben → veröffentlicht → Wirkung gemessen, Audit | P1-08, P1-18, P7-07 | RBAC-Matrix getestet; jede Änderung zeigt wer/wann/was/warum | Security/QA | offen |
| P7-10 | Entitlement-Gating (Editor/Pflege nur mit aktivem Growth), Verhalten bei Vertragsende/Zahlungsverzug (Grace, kein Löschen, Export bleibt) | P6-05, P6-06 | Tests: Nicht-Growth-Nutzer kann Editor und bezahlte Messungen nicht nutzen; nach Vertragsende Lesezugriff + Export | Commerce/Billing | offen |
| P7-11 | Scheduler (`schedules`-Tabelle, Frequenzen konfigurierbar, Pause nach Enddatum) | P1-13 | Test: Lauf zur Zeit; Pause nach Vertragsende; kein Doppellauf | Deploy/Monitoring | offen |
| P7-12 | Technisches Monitoring (Uptime, SSL, HTTP-Fehler) + tägliche GSC-Synchronisation mit Verzögerungsanzeige | P7-11, P2-19 | Simulierter Ausfall erzeugt Ereignis; GSC-Daten mit Datenstand | Deploy/Monitoring | offen |
| P7-13 | Wöchentliche GEO-Kernmessung (stabiler Prompt-Kern), Delta-Berechnung | P7-11, P3-16 | Delta nur bei identischer Prompt-Version/Oberfläche/Locale (Test) | GEO/Entity/Prompt-Messung | offen |
| P7-14 | Monatlicher Vertiefungs-Crawl aller acht Domains + erweiterte Prompts | P7-11, P2-06 | Lauf erzeugt Vergleich zum Vormonat; Kostenfreigabe geprüft | Crawl/SEO | offen |
| P7-15 | Dashboard (Zeitreihen mit Baseline, Deployment-Markern, Methodenwechseln, Datenlücken) | P7-12, P7-13 | Lücken sichtbar statt interpoliert; keine Kausalbehauptung im UI-Text | Preview/UX | offen |
| P7-16 | Alert-Engine (Dedup, Cooldown, Schweregrad, Kundenpräferenz, nachvollziehbare Schwellen) | P7-12, P7-13 | Test: gleicher Alarm im Cooldown nur einmal; Schwelle im Alarmtext genannt | Deploy/Monitoring | offen |
| P7-17 | Monatsbericht (PDF/Web) mit Belegen und Change-Set-Bezug; Mail nur mit Einwilligung | P7-15, P3-21 | Bericht verlinkt Evidence/Change Sets; ohne Einwilligung kein Versand | Preview/UX | offen |
| P7-18 | Kostenkontingente je Mandant, Restanzeige, Alarm vor Überschreitung, Admin-Wirtschaftlichkeitskalkulation (500 EUR/Monat ist Zielpreis, kein belegter Deckungsbeitrag) | P1-16 | Test: Kontingent erschöpft → Job pausiert mit Hinweis; Kalkulation nutzt gemessene Ledger-Werte | Commerce/Billing | offen |
| P7-19 | Wirkungsnachmessung nach Änderungen (gleiche Prompts/Keywords, Beobachtungsfenster, Unsicherheit) | P7-13, P7-07 | Bericht enthält Fenster und Streuung; Text behauptet keinen Erfolg ohne Daten | GEO/Entity/Prompt-Messung | offen |
| P7-20 | Entkopplung: Ausfall von Providern/Plattform stoppt bezahlte Live-Seiten nicht | P6-12 | Test: Plattform-Worker aus → publizierte Seite bleibt erreichbar | Deploy/Monitoring | offen |

### Phase 8 · E2E-Pilot, Audits, Betrieb, Freigabe (14)

| ID | Titel | Abhängig von | Akzeptanztest | Agent | Status |
|---|---|---|---|---|---|
| P8-01 | E2E zwei Mandanten: keine Daten-/Artefakt-/Preview-Leaks | P1-07, P5-13 | Automatisierter Lauf mit zwei Mandanten über alle Routen/Downloads/Previews grün; Positivkontrolle rot bei absichtlichem Leck | Security/QA | offen |
| P8-02 | Threat Model `SECURITY.md` + Sicherheitsaudit (SSRF, Upload-Injection, Prompt-Injection, Checkout-Manipulation, Webhook-Replay, Preview-XSS, Deployments) | alle Security-Tickets | je Bedrohung Test oder begründete Restrisiko-Eintragung; Findings behoben oder dokumentiert | Security/QA | offen |
| P8-03 | E2E-Pilot: Briefing → Analyse → Preview → Stripe-Testkauf → Export → (Test-)Deployment | P6-12, P6-05 | Lauf mit Testmandant ohne manuelle DB-Eingriffe; Protokoll | Integrator | offen |
| P8-04 | Performance-Audit (mobile Lab-Budgets, Motion an/aus) | P5-09 | Messbericht je Seitentyp; Abweichungen gekennzeichnet | Security/QA | offen |
| P8-05 | Kosten- und Lastaudit (Pilotkosten je Kunde messen, Queue-Auslöser aus V-02 prüfen) | P7-18 | Kosten je Mandant aus Ledger; Entscheidung DB-Queue vs. Redis dokumentiert | Deploy/Monitoring | offen |
| P8-06 | Backup und Restore-Test, RPO/RTO-Vorschlag | P1-26 | Wiederherstellung auf frischer Instanz mit Prüfsumme der Daten; Dauer protokolliert | Deploy/Monitoring | offen |
| P8-07 | Observability (Job-Tracing, Provider-Health, Fehlerquoten, P95, Crawl-/GEO-Coverage, Kosten) + Runbooks | P1-13 | Dashboards/Alerts vorhanden; Runbook je Alarm | Deploy/Monitoring | offen |
| P8-08 | Abrechnungstest im Testmodus (fehlgeschlagen, asynchron, Duplikat-Webhook, Refund, Dispute, Vertragsende) | P6-15 | Protokoll mit erwarteten Zuständen; Reconciliation ohne Differenz | Commerce/Billing | offen |
| P8-09 | DSGVO/AVV-Dokumentation (Unterauftragnehmer, Datenstandort, Löschprozess, Cookies) | P1-27 | Dokument vollständig; Übermittlungen an externe Modelle aufgelistet | Security/QA | offen |
| P8-10 | `OPERATIONS.md`: Deployment-, Rollback-, Wiederanlaufanleitung, Konfigurationsliste, Provider-Abdeckung, offene Blocker | P8-06 | Dritter kann nach Anleitung auf frischem Server deployen (Probelauf) | Deploy/Monitoring | offen |
| P8-11 | Kontrollierte Freigabe: Checkliste §15 abgehakt mit Belegen, kein Stub als real ausgewiesen | P8-01..P8-10 | jedes §15-Kriterium verlinkt auf Testprotokoll (`TEST_MATRIX.md`) | Integrator | offen |
| P8-12 | Regression: Altprojekte und bestehende UI funktionieren (Anleitung §15 Punkt 1) | P4-10 | Bestandsfixture öffnet, bearbeitet, exportiert wie vor dem Umbau | Security/QA | offen |
| P8-13 | SCA/SAST und Dependency-Policy in CI | P0-09 | CI schlägt bei hoher Schwachstelle fehl (Positivkontrolle mit bekannter Testabhängigkeit) | Security/QA | offen |
| P8-14 | Juristische Prüfung (extern, Entscheidung Dennis): Verträge, AGB, Widerruf, B2B-Prüfung, 36-Monats-Modell (§309 Nr. 9 BGB), Impressum/Datenschutz-Vorlagen | – | schriftliche Freigabe vorhanden, sonst bleibt Produktivaktivierung gesperrt | Integrator | offen |

## Teil C: Ticketzahl je Phase

| Phase | Tickets |
|---|---|
| 0 | 9 |
| 1 | 27 |
| 2 | 21 |
| 3 | 23 |
| 4 | 20 |
| 5 | 16 |
| 6 | 15 |
| 7 | 20 |
| 8 | 14 |
| **Summe** | **165** |

Hinweis zur Reihenfolge des vertikalen Slice (§14): P1-01..P1-05 (Sofortschäden) → P1-06..P1-16 → ein reduzierter Pfad aus P2-06, P4-04, P4-08, P5-13, P6-03..P6-05 → danach Tiefe je Phase.
