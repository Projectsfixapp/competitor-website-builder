# ARCHITECTURE: Ist- und Soll-Architektur

Stand: 27.11.2026 · Grundlage: `CURRENT_STATE.md` (Belege dort) und Anleitung `MASTER_BUILD_ORDER.md` §2, §3, §7, §9, §13.
Alle Empfehlungen sind **Entscheidungsvorschläge** (Kennung `V-xx`). Verbindlich werden sie erst durch Eintrag in `DECISIONS.md` (offener Punkt D-005). Leitregel der Anleitung §2: bestehenden Stack bevorzugen, keine unnötige Migration.

## 1. Ist-Architektur

```
Browser (Vite/React 19, wouter, tRPC-Client, EventSource)
   │  /api/trpc/*  (JSON, superjson)        │  GET /api/analyze/:id (SSE)
   ▼                                        ▼
Express 4 (ein Prozess, server/_core/index.ts)
   ├─ tRPC-Router (routers.ts): auth.*, projects.*
   ├─ SSE-Handler handleAnalyzeRequest  ← der gesamte "Job" läuft HIER, im Request
   │     scraper.ts (fetch+cheerio, nur Startseite)   → ssrf.ts (safeFetch)
   │     pipeline.ts (Analyse, Scoring, Generierung)  → llmAdapter.ts → Anthropic / Gemini (HTTPS, hartkodierte Modelle)
   │                                                  → geminiImages.ts (Bild-Fallback)
   ├─ storage.ts → Cloudflare R2 (öffentlicher Bucket, nur Logo/Bilder)
   └─ db.ts (drizzle) → MySQL: users, projects, competitor_urls, analysis_results, generated_websites
Deploy: Docker (App + MySQL 8.4) hinter nginx auf Hetzner (DEPLOY.md); render.yaml tot
```

### Datenfluss eines Jobs (Eingabe → Scrape → Analyse → Generierung → Preview)

| # | Schritt | Wo (Beleg) | Persistenz |
|---|---|---|---|
| 1 | Formular: Name, Wettbewerber-URLs (1..7), eigene URL, Provider, Farben, Logo/Bilder | `NewProject.tsx` → `projects.create` (routers.ts:131) | Uploads → R2 (194-218); Zeilen in `projects`, `competitor_urls` (220-233) |
| 2 | Navigation auf `/project/:id`, Autostart bei Status `pending` | ProjectDetail.tsx:143 | – |
| 3 | `EventSource GET /api/analyze/:id`; Besitzprüfung (Session oder anonymousId) | routers.ts:326-356 | Status wird je Phase aktualisiert |
| 4 | Eigene Seite scrapen (Startseite + ≤3 Unterseiten) | scrapeOwnSite, scraper.ts:503 | `projects.ownSiteData` |
| 5 | Wettbewerber **nacheinander**, je nur die Startseite | routers.ts:399-423; scraper.ts:258 | `competitor_urls.scrapedContent` (8000 Zeichen) |
| 6 | Analyse: ein LLM-Call über alle Seiten + deterministische SEO-/Struktur-Scores | pipeline.ts:162-289 | `analysis_results` |
| 7 | Theme/Bilder auflösen, ggf. Gemini-Bilder | pipeline.ts:354, 389 | – |
| 8 | Generierung: ein LLM-Call → ein HTML-Dokument | pipeline.ts:404-522 | `generated_websites` (Upsert, überschreibt) |
| 9 | Preview: `iframe srcDoc`, sandbox ohne Skripte; Edit per contenteditable/Code/Chat (volles HTML durchs LLM) | ProjectPreview.tsx:395-412; pipeline.ts:588 | `updateHtml`/`reviseViaChat` überschreiben |
| 10 | Export: clientseitiger Download einer HTML-Datei | ProjectPreview.tsx:190-205 | – |

Schwächen des Ist-Zustands, die die Architektur lösen muss: Job an Request gebunden (kein Resume/Abbruch/Wiederholung), Datenmodell ohne Mandant/Evidenz/Version, Output = unstrukturiertes LLM-HTML, Scraper = 1 Seite ohne Crawl-Regeln, kein Zahlungs-/Entitlement-Pfad, Preview ohne Skripte und ohne eigene Origin.

## 2. Soll-Architektur (auf dem bestehenden Stack)

Grundgedanke: **ein modularer Monolith** (Node/TypeScript, Express+tRPC, Drizzle/MySQL) plus **isolierte Worker-Prozesse** für alles, was lang läuft oder fremden Code/Inhalt anfasst. Keine Migration von Sprache, Framework, Datenbank oder Auth.

```
                    ┌──────────────── Client (bestehendes Vite/React, erweitert) ───────────────┐
                    │ Wizard §1 · Berichte §6 · Preview-Rahmen §9 · Editor §12 · Admin           │
                    └───────────────┬───────────────────────────────┬───────────────────────────┘
                              tRPC (typisiert)                  SSE (Job-Events), Downloads, Webhooks
                                    ▼                               ▼
 ┌──────────────────────────── App-Server (Express+tRPC) ─────────────────────────────┐
 │ Auth/RBAC/Mandant · Project API · Offer/Checkout/Entitlements · Admin · Report API │
 └───────┬──────────────────────────┬──────────────────────────────┬──────────────────┘
         │ Jobs einstellen          │ lesen/schreiben              │ signierte URLs
         ▼                          ▼                              ▼
   Job-Tabelle (MySQL)  ◄──── MySQL 8.x (Mandant-Scope in jeder Query) ─────► Object Store (R2, privat + öffentl. Publish-Bucket)
         ▲
         │ Lease/Heartbeat (SELECT … FOR UPDATE SKIP LOCKED)
 ┌───────┴────────── Worker (gleiche Codebasis, eigener Prozess/Container) ────────────────────────┐
 │ crawl · extract · seo · geo-measure · compare · strategy · plan · build · qa · monitor · report  │
 └───┬───────────────┬──────────────────┬─────────────────────┬──────────────────────┬─────────────┘
     │               │                  │                     │                      │
 Render-Worker   Build-Worker       Adapter-Schicht        Motion-Worker          Preview-Gateway
 (Playwright,    (Container ohne    SEO/GEO/LLM/Stripe/    (FFmpeg, Provider)     (eigene Origin,
  eigene Image)   Netz, Limits)     GSC mit capabilities,                          signierte Tokens,
                                    estimateCost, health                           CSP, noindex)
```

### Abbildung der Module aus §2 auf Bestand und Neubau

| Modul (Anleitung) | Bestand | Soll |
|---|---|---|
| App/Auth/RBAC | Auth vorhanden (auth.ts), kein RBAC, kein Mandant | erweitern: Mandant, Mitgliedschaft, Rollen (owner/editor/publisher/support/admin), E-Mail-Verifikation, Sessiontabelle |
| Project API | tRPC `projects.*` | erweitern: Briefing-Felder, Versionen, Autosave |
| Crawl Orchestrator | `scraper.ts` (1 Seite) | neu: Frontier, robots, Sitemaps, Caps, Coverage; `safeFetch` wiederverwenden |
| Evidence Store | fehlt | neu: `evidence`, `page_snapshot` (Roh-HTML verschlüsselt, TTL) |
| SEO Engine | 8 Signale in `pipeline.ts:77` | ausbauen zu versionierter Rubric, Keyword/Intent/Cluster, Provider-Adapter |
| GEO Intelligence | fehlt | neu: Readiness, Prompt-Bibliothek, Plattform-Adapter, Parser/Judge, Metriken |
| External Data Adapters | fehlt | neu: einheitlicher Adaptervertrag, Status `nicht verbunden` |
| Strategy/Content Planner | Analyse-Call | neu: `StrategyVersion` (immutable, freigegeben), `SitePlan` |
| Site Compiler | LLM erzeugt HTML | neu: deterministischer Compiler aus Content-Modell (V-04) |
| Motion Pipeline | fehlt | neu: Worker + Provider-Adapter + FFmpeg |
| QA | fehlt | neu: Playwright/axe/Lighthouse-Gates im Build-Worker |
| Preview Gateway | `iframe srcDoc` | neu: eigene Origin, signierte Kurzzeit-Tokens (V-09) |
| Checkout/Entitlements | fehlt (todo.md:58) | neu: Stripe, Webhooks, Entitlements |
| Deployment/GSC | fehlt | neu: Wizard, Deploy-Adapter, GSC-OAuth |
| Monitoring/Scheduler | fehlt | neu: DB-Scheduler + Worker (V-02) |
| Reports/Admin | `adminProcedure` ungenutzt | neu: Berichte, Admin-Konsole, Kostenlimits |
| LLM-Abstraktion | `llmAdapter.ts` (2 Provider, 8192 Token, hartkodiert) | umbauen: Modell aus Config, Timeout/Retry, JSON-Schema-Output, Prompt-Versionen, Kostenledger |

### Job-Graph (Anleitung §2) auf Jobtypen

`validate → discover → crawl[8] → extract → (external_seo ∥ geo_baseline) → compare → strategy → plan → build → motion_optional → qa → preview → paid → export/deploy → monitor`

Umsetzung: je Knoten ein Jobtyp in der Tabelle `jobs` (Felder: `id`, `tenant_id`, `project_id`, `type`, `state`, `parent_job_id`/Abhängigkeiten, `attempt`, `lease_until`, `heartbeat_at`, `idempotency_key`, `budget_cents`, `error`, Zeitstempel). Zustände wie Anleitung (draft, queued, running, partial, blocked, failed, ready, approved, paid, deploying, live, monitoring, archived). `crawl` startet 8 Kindjobs (je Domain), ein Domainfehler setzt nur dessen Kind auf `failed`, der Elternjob wird `partial`. Ereignisse landen dauerhaft in `job_events` (SSE liest daraus, `Last-Event-ID` für Wiederaufnahme). Das ersetzt `handleAnalyzeRequest` (routers.ts:326), die Route bleibt als dünner SSE-Leser kompatibel.

## 3. Bewertung der Stack-Fragen (Entscheidungsvorschläge)

### V-01 · MySQL behalten oder auf PostgreSQL wechseln? — Vorschlag: **MySQL 8 behalten**

Begründung mit Beleg:
- Die Anleitung nennt PostgreSQL nur, **falls Komponenten fehlen** (§2). Hier fehlt keine Komponente, die MySQL nicht liefert: JSON-Spalten sind bereits im Einsatz (`schema.ts`), `longtext` für Artefakte, `SELECT … FOR UPDATE SKIP LOCKED` für Job-Leases (MySQL ≥ 8.0, im Deploy 8.4: docker-compose.yml). Der Lease-Test ist ein Abnahmekriterium von P1-13, bis dahin **nicht verifiziert**.
- Migrationskosten sind real: Schema (`mysql-core` → `pg-core`), `insertId`-Semantik in `db.ts` (z.B. Z.39, 108), `drizzle.config.ts`, 8 Migrationen, `docker-compose.yml`, `deploy.sh`, Tests. Ob es produktive Altdaten gibt, ist **nicht bekannt**; falls ja, kommt eine Datenmigration dazu.
- Mandantenisolation: Anleitung §2 erlaubt „RLS **oder äquivalente mandantenisolierte Service-Schicht**". MySQL hat kein RLS. Ersatz: ein einziger Daten-Zugriffs-Layer, der `tenant_id` erzwingt (kein roher `db`-Zugriff außerhalb), plus Zwei-Mandanten-Test (P1-07, P8-01). Das ist schwächer als RLS, weil ein vergessener Filter nicht von der DB aufgefangen wird.
- `render.yaml` ist **kein** Argument für PostgreSQL: Es ist ein toter Pfad (R-07), der Hosting-Plan ist Hetzner mit MySQL (DEPLOY.md). Empfehlung: `render.yaml` entfernen (P0-07).

Revisionsauslöser (dann Wechsel prüfen, nicht jetzt): (a) ein Kunde/Audit verlangt zwingend DB-seitige RLS, (b) Abfragen auf JSON-Evidenz (Filter/Index auf Teilfelder) werden messbar zum Engpass, (c) Datenvolumen der Observations sprengt eine MySQL-Instanz. Prüfpunkt: Ende Phase 1 (Gate G1). Die Entscheidung ist für den Nutzer **teuer rückgängig zu machen**, wenn erst nach Phase 3 gewechselt wird, deshalb G1 vor Phase 2.

### V-02 · Queue: BullMQ + Redis nötig? — Vorschlag: **zunächst nein; DB-gestützte Job-Tabelle + Worker, Redis erst bei Auslöser**

- Ist: keine Queue (kein Treffer für bullmq/ioredis in `package.json`), alles im SSE-Request (R-05, R-06).
- Was Phase 1 wirklich braucht: Persistenz, Lease/Heartbeat, Retry mit Backoff, Abbruch, Idempotenz, Events. Das leistet eine Tabelle `jobs` + Worker-Schleife auf MySQL 8 ohne neue Infrastruktur (ein Dienst weniger auf einem einzelnen Hetzner-Host, weniger Betriebsfläche, Anleitung §2 „vorhandene Queue").
- Scheduler (Phase 7: täglich/wöchentlich/monatlich je Mandant): ebenfalls als Tabelle `schedules` (nächster Lauf, Cron-Ausdruck, Pausiert-Flag) mit demselben Worker; „Pause nach Vertragsende" ist dann eine Zeile, kein Redis-Schlüssel.
- Auslöser für BullMQ+Redis: (a) mehr als ein Worker-Host oder spürbare Polling-Last auf der DB, (b) Provider-weite Rate-Limits mit Token-Bucket über viele Worker, (c) hoher Durchsatz kurzlebiger Jobs. Dann ist der Wechsel lokal begrenzt, wenn die Worker-Schnittstelle (`enqueue`, `claim`, `complete`) hinter einem Interface liegt (Ticket P1-13 verlangt das).
- Risiko des Vorschlags: DB als Queue skaliert schlechter als Redis; erwartete Mandantenzahl ist **nicht bekannt**. Messpunkt P8-05 (Pilotkosten/Last).

### V-03 · tRPC behalten? — Vorschlag: **ja, behalten; Express daneben für alles, was nicht JSON-RPC ist**

- Die End-to-End-Typisierung `AppRouter` im Client (`client/src/lib/trpc.ts:2`) ist ein echter Gewinn bei der Menge neuer Prozeduren und kostet nichts zusätzlich.
- Bleibt bei Express (bereits vorhanden bzw. nötig): SSE-Eventstrom, **Stripe-Webhook** (braucht Raw Body, `express.raw` vor dem JSON-Parser; heute globaler 50-MB-JSON-Parser, index.ts:33), Datei-Downloads/Export, Preview-Gateway, Health. Das ist die Ergänzung, kein Ersatz.
- Pflicht-Ergänzungen: Mandanten-/Rollen-Middleware in `trpc.ts` (heute nur `protectedProcedure`/`adminProcedure`), Zod-Eingaben für alle neuen Prozeduren, Rate-Limits.

### V-04 · Kundenseiten als strukturiertes Content-Modell statt LLM-HTML (§7.1) — Vorschlag: **ja, für alle neuen Builds; Altbestand als Legacy-Revision erhalten**

Befunde im Ist-Code, die das tragen: HTML-Ganzdokument durch LLM (pipeline.ts:458-492), Abschneiden bei 8192 Tokens (R-01), Revision überschreibt das ganze HTML ohne Verlaufsspeicher (R-03), `CONFIG`-Regex als Pseudo-Modell (pipeline.ts:531), erzwungene Fakten-Blöcke (R-02), nicht wiederholbar/nicht editierbar außer über Textfelder.

Soll:
1. **Datenmodell** (neue Tabellen, alle mit `tenant_id`): `site_plans`, `site_revisions`, `page_revisions`, `blocks` (oder JSON-Dokument je Seite mit Block-Array), `design_tokens`, `asset_refs`, `seo_meta`, `redirect_rules`, `integration_configs`, `site_builds` (immutable `build_id`/Hash).
2. **LLM liefert JSON**, nie HTML: `SitePlan` und Block-Inhalte gegen Zod-/JSON-Schema validiert; jede konkrete Behauptung trägt eine Evidence-ID, sonst Platzhalter und redaktionelle Aufgabe (Claim Validator, §5.7). Das beseitigt R-01/R-02/R-03 strukturell.
3. **Compiler**: deterministisch, `Content-Modell → statisches HTML/CSS/JS + sitemap.xml + robots.txt + JSON-LD`. Vorschlag: **TypeScript-Eigenbau auf React-SSR** (`react-dom/server` ist über React 19 bereits im Bestand), ohne Next.js. Begründung: Anleitung nennt Next.js nur, falls Komponenten fehlen; die Ausgabe soll **ohne Generator-Account** laufen und exportierbar sein (§7.1), also statische Dateien. Alternative Astro/Next-SSG bleibt offen und wird in einem **Spike** (P4-05) gegen Eigenbau auf Wartbarkeit, Buildzeit und Editor-Tauglichkeit verglichen, bevor P4-08 beginnt.
4. **Editor (Phase 7)** arbeitet auf demselben Modell (JSON-Patch mit `base_revision_id`), nicht auf HTML-Text. Der bestehende `contenteditable`-Editor bleibt für Legacy-Projekte nutzbar (Bestandsschutz, §15 erste Zeile).
5. **Altdaten**: `generated_websites.htmlContent` bleibt unverändert lesbar; Migration legt je Projekt eine `legacy`-Revision an (P4-10), kein Zwangskonvertieren.

### V-05 bis V-11 · Weitere Vorschläge

| ID | Thema | Vorschlag | Begründung / Beleg |
|---|---|---|---|
| V-05 | JS-Rendering | Playwright **nur** in separatem Render-Worker-Container (Debian/Playwright-Image), nur bei nachgewiesenem Bedarf (SPA-Erkennung) | Scraper-Kommentar scraper.ts:5-9 (OOM auf Free-Tier), App-Image ist `node:22-alpine` (Dockerfile:2), Anleitung §3 „in Sandbox" |
| V-06 | Object Store | R2 behalten; **zwei Buckets**: privat (Evidenz, Roh-HTML, Previews, Masters, Exporte; Zugriff per Presigned URL, `s3-request-presigner` ist schon installiert) und öffentlich (nur freigegebene Publish-Assets) | Heute ein öffentlicher Bucket (storage.ts:1-5), Anleitung §2 „privater Object Store" |
| V-07 | Hosting/Region | Hetzner (EU) wie in DEPLOY.md; externe Übermittlungen (Anthropic, Google, Stripe, R2/Cloudflare, ggf. GEO-Provider) in einer Subprozessor-Liste dokumentieren | Anleitung §2/§13 (AVV, Datenstandort); Eignung von R2-Standort **nicht verifiziert** |
| V-08 | Auth | eigenes Auth behalten; ergänzen um E-Mail-Verifikation, Passwort-Reset, Sessiontabelle (widerrufbar), kürzere Laufzeit, `SameSite=Lax`, CSRF-Token für Mutationen, Rate-Limits, Absicherung der `OWNER_EMAIL`-Admin-Vergabe | R-08, R-09, R-16; kein externer IdP nötig |
| V-09 | Preview | eigene Origin (Subdomain, z.B. `preview.<domain>`) liefert statische Build-Artefakte aus dem privaten Bucket; Einbettung als `sandbox`-iframe mit minimalen Rechten (`allow-scripts`, **ohne** `allow-same-origin`), restriktive CSP, `X-Robots-Tag: noindex`, kurzlebige signierte Tokens, `postMessage`-Protokoll | Ist: `srcDoc` ohne Skripte (ProjectPreview.tsx:412) kann Navigation/Animation nicht zeigen; Anleitung §9 |
| V-10 | Build-Isolation | Build-/QA-Worker als Container ohne Netzwerk, ohne Host-Mounts, ohne Produktions-Secrets, CPU/RAM/Zeit-Limits; Eingabe nur Content-Modell, nie LLM-Shell-Befehle | Anleitung §13 |
| V-11 | Zahlungen | `stripe`-SDK neu (nicht im Bestand), API-Version festschreiben, Test/Live strikt getrennt, Preise aus Datenbank-Offers mit Stripe-Preis-IDs, Entitlements nur aus verifizierten Webhook-Events | Anleitung §10 |

### V-12 · LLM-Schicht — Vorschlag: `llmAdapter.ts` zum Provider-Interface ausbauen

Modellname aus Konfiguration je Provider/Aufgabe (nicht hartkodiert, Namen vor Einsatz gegen aktuelle Doku prüfen, §0.5); `maxTokens` je Aufgabe; Abbruchgrund auswerten und `truncated` als Fehler behandeln; Timeout und Retry mit Backoff; strukturierter Output (JSON-Schema) mit Zod-Validierung; Prompts als versionierte Dateien mit ID; `usage_ledger` (Tokens, Kosten, Mandant, Job). Die zwei Sofort-Bugs (Truncation, erzwungene Testimonials) werden **vor** dem Umbau als eigene kleine Tickets behoben (P1-01, P1-02), damit der Schaden endet.

## 4. Querschnitt

**Mandantenisolation.** `tenant_id` an jeder fachlichen Tabelle; ein Daten-Layer (`db/` mit `forTenant(ctx)`), der Filter erzwingt; kein Import von `getDb()` außerhalb dieses Layers (per Lint-Regel/Test prüfbar). Anonyme Besucher (heutiges Lazy-Signup, routers.ts:183) bekommen einen temporären Mandanten, der beim Claim übernommen wird.

**Evidenz.** `evidence` (URL, Abrufzeit, Quellentyp, Hash/Ausschnitt, Messmethode, Provider, Locale, Confidence, Fehler/Limit). Alle Findings/Claims referenzieren Evidence-IDs. Messzustände `observed | inferred | estimated | unavailable | not_applicable`; fehlender Wert = `unavailable`, nie 0 oder 5 (ersetzt Muster pipeline.ts:255).

**Kosten/Budget.** `usage_ledger` je Aufruf; Vorab-Schätzung vor teuren Jobs (§1), Pause bei Überschreitung, Alarm vor Limit je Mandant (§12.4).

**Beobachtbarkeit.** Strukturiertes Logging mit `job_id`/`tenant_id`, PII-Redaktion; Healthchecks je Worker; Provider-Health aus `health()` der Adapter.

**Adaptervertrag (GEO, §5.4)**: `capabilities(), execute(prompt, locale, options), normalize(raw), health(), estimateCost()`. Dieselbe Form für SEO-/Motion-Provider (`capabilities/estimate/create/status/cancel/result`). Ohne Key: Adapter + Tests + UI-Status `nicht verbunden`, nie Mock als real ausweisen (§0.5, §17).

**Deployment der Plattform selbst.** Compose-Erweiterung um `worker`, `render-worker`, `build-worker` (ohne Netz), optional später `redis`; Migrationsweg vereinheitlichen (`drizzle-kit migrate` statt SQL-Schleife, P1-26); Backup/Restore mit Test (P8-06).

## 5. Offene Punkte und Gates

| Gate | Zeitpunkt | Inhalt |
|---|---|---|
| G0 | Ende Phase 0 | V-01..V-04 in `DECISIONS.md` bestätigen oder ändern; Dennis-Freigabe nötig für: Hosting-Ziel, Budget für Provider-Tests, juristische Prüfung (Phase 6) |
| G1 | Ende Phase 1 | MySQL-Revisionsprüfung (V-01), Queue-Auslöser prüfen (V-02), Zwei-Mandanten-Test grün |
| G2 | vor Phase 4 | Compiler-Spike-Ergebnis (P4-05), Provider-Matrix (`PROVIDER_MATRIX.md`) belegt |
| G3 | vor Phase 6 | Rechtsprüfung 36-Monats-B2B-Vertrag und Verbraucherausschluss, Steuer/Rechnung |
| G4 | vor Livegang | Sicherheitsaudit, Restore-Test, Rollback-Test |

Nicht verifiziert in diesem Dokument: Durchsatz der DB-Queue, `SKIP LOCKED` unter dem eingesetzten MySQL-Image, Playwright-Lauffähigkeit im geplanten Image, R2-Standort/AVV, Eignung von Eigenbau-Compiler gegenüber Astro/Next-SSG (Spike).
