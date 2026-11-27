# CURRENT_STATE: Inventar des Ist-Zustands (Phase 0)

Stand: 27.11.2026 · Branch `feat/geo-seo-plattform` (von `main` @ `31ccb87`) · Arbeitsbaum zum Auditbeginn sauber (`git status` leer, außer den von der Orchestrierung angelegten Dateien in `docs/build/`).
Grundlage: Anleitung `docs/build/MASTER_BUILD_ORDER.md` §0.1. Kein Code geändert, nichts installiert, keine echten APIs aufgerufen.

Kennzeichnung: **verifiziert** = am Code gelesen oder gemessen (Beleg als `Datei:Zeile`). **nicht verifiziert** = Schluss aus dem Code, nicht ausgeführt oder gegen externe Doku geprüft.

## 0. Gemessene Baseline (heute, lokal)

| Messung | Ergebnis | Status |
|---|---|---|
| `tsc --noEmit --incremental false` | exit 0 | verifiziert |
| `vitest run` | 6 Dateien, 108/108 grün (pipeline 37, ssrf 24, projects 21, scraper 14, analyzeRoute 11, auth.logout 1) | verifiziert |
| Server-Start ohne DB/Keys (`PORT=3987 NODE_ENV=development tsx server/_core/index.ts`) | startet; `GET /api/health` = `{"status":"ok"}`; `GET /` = 200; `auth.register` = Fehler `DB not available` (db.ts:31) | verifiziert |
| Node lokal | v25.9.0 (Dockerfile nutzt `node:22-alpine`, Dockerfile:2) | verifiziert |
| Browser-Lauf der UI, Screenshots | nicht gemacht: Registrierung und Projekte brauchen MySQL, Analyse braucht LLM-Keys | nicht verifiziert |

## 1. Stack und Versionen (`package.json`, Bereiche mit `^`, installierte Versionen nicht einzeln geprüft)

| Schicht | Bestand |
|---|---|
| Sprache/Build | TypeScript 5.9.3, Vite ^7.1.7, esbuild ^0.25 (Server-Bundle `dist/index.js`), pnpm 10.4.1 (`packageManager`), ESM (`"type": "module"`) |
| Client | React ^19.2.1, wouter ^3.3.5 (mit Patch `patches/wouter@3.7.1.patch`), @tanstack/react-query ^5.90, @trpc/react-query ^11.6, Tailwind ^4.1.14, 53 shadcn/Radix-Komponenten in `client/src/components/ui/`, framer-motion ^12, recharts ^2.15, react-hook-form + zod |
| Server | Express ^4.21.2, @trpc/server ^11.6, superjson ^1.13.3, zod ^4.1.12, cheerio ^1.2.0, jose 6.1.0 (JWT), cookie ^1.0.2, json5 ^2.2.3 |
| DB | MySQL (Treiber `mysql2` ^3.15, `drizzle-orm` ^0.44.5, `drizzle-kit` ^0.31.4, Dialekt `mysql` in `drizzle.config.ts:10`) |
| Storage | `@aws-sdk/client-s3` ^3.693 gegen Cloudflare R2 (`server/storage.ts`); `@aws-sdk/s3-request-presigner` ist installiert, aber nirgends benutzt (Grep ohne Treffer) |
| Tests | vitest ^2.1.4 (installiert 2.1.9 laut Pfad im Lauf), nur `server/**/*.test.ts` (`vitest.config.ts:17`) |
| **Nicht vorhanden** | Playwright/Puppeteer, Stripe, Redis/BullMQ/jede Queue, helmet, rate-limit, cors, CI-Konfiguration (kein `.github/`), `.dockerignore`, `.env.example` (nur `deploy/.env.production.template`), README |

## 2. Verzeichnisstruktur

```
client/src/        App.tsx, main.tsx, pages/ (6 geroutet + ComponentShowcase), components/ (AppLayout, AuthDialog, AIChatBox, ErrorBoundary, ui/53), lib/trpc.ts, contexts/ThemeContext.tsx
server/            routers.ts (tRPC + SSE-Route), pipeline.ts, scraper.ts, llmAdapter.ts, geminiImages.ts, storage.ts, db.ts, *.test.ts (5)
server/_core/      index.ts (Express-Start), auth.ts, password.ts, context.ts, trpc.ts, cookies.ts, env.ts, ssrf.ts(+test), systemRouter.ts, vite.ts
shared/            const.ts (Cookie-Namen, Farb-Presets), types.ts, _core/errors.ts
drizzle/           schema.ts, relations.ts (leer), 0000..0007_*.sql, meta/ (Journal + 8 Snapshots), migrations/.gitkeep
deploy/            deploy.sh, nginx.conf, .env.production.template
Dockerfile, docker-compose.yml, render.yaml, DEPLOY.md, todo.md, patches/
docs/build/        MASTER_BUILD_ORDER.md (+ von Orchestrierung angelegt: DECISIONS.md, GEO_RULES.md, STATUS.md)
```

`ComponentShowcase.tsx` (1437 Zeilen) ist nicht geroutet (`App.tsx:13-24`), nur toter Beispielcode. `AIChatBox.tsx` wird von `ProjectPreview.tsx` genutzt.

## 3. Datenbankschema (`drizzle/schema.ts`, MySQL)

Keine Fremdschlüssel, keine Sekundärindizes (nur `unique`), keine `tenant_id`, keine Versionierung, keine Löschfristen.

| Tabelle (Z.) | Felder |
|---|---|
| `users` (12) | `id` int AI PK, `openId` varchar64 unique (= E-Mail, auth.ts:69), `name` text, `email` varchar320, `passwordHash` varchar255, `loginMethod` varchar64, `role` enum(user,admin) default user, `brandLogoUrl` varchar2048, `brandColors` json, `brandAboutText` text, `brandServicesText` text, `brandContactInfo` json, `createdAt`, `updatedAt`, `lastSignedIn` |
| `projects` (39) | `id`, `userId` int NULL, `anonymousId` varchar64 NULL, `name` varchar255, `status` enum(pending,scraping,analyzing,generating,done,error) (46), `llmProvider` enum(gemini,claude) default claude (49), `colorMode` enum(manual,extract), `backgroundColor` varchar16, `accentColors` json, `ownSiteUrl` varchar2048, `ownSiteData` json {title, logoUrl, brandColors, aboutText, servicesText, contactInfo}, `uploadedLogoUrl` varchar2048, `uploadedImageUrls` json, `errorMessage` text, `createdAt`, `updatedAt` |
| `competitor_urls` (79) | `id`, `projectId` int, `url` text, `title` text, `scrapedContent` text (max. 8000 Zeichen, siehe §7), `scrapedAt`, `createdAt` |
| `analysis_results` (94) | `id`, `projectId` int unique, `usps` json, `keywords` json, `toneOfVoice` text, `structurePatterns` json, `ctaPatterns` json, `targetAudience` text, `competitorSummaries` json, `scores` json (Array je Domain: rank, overallScore, breakdown {content, seo, structure, conversion}, summary, strengths, weaknesses), `createdAt`, `updatedAt` |
| `generated_websites` (127) | `id`, `projectId` int unique, `htmlContent` longtext, `configJson` json, `createdAt`, `updatedAt`. Eine Zeile je Projekt, `upsert` überschreibt (db.ts:279): **keine Revisionshistorie** |

Migrationen: `drizzle/0000`..`0007` (8 Dateien, Journal in `drizzle/meta/_journal.json`).
- Befund: `0003` legt den Enum `llmProvider('manus','gemini','claude') DEFAULT 'manus'` an, `0007` ändert ihn auf `('gemini','claude')`. Bestandszeilen mit `'manus'` würden die Migration unter strengem SQL-Modus brechen. **nicht verifiziert** (nicht gegen eine MySQL-Instanz mit Altdaten gelaufen). Ticket P0-08.
- `deploy/deploy.sh:79-88` spielt **alle** `drizzle/*.sql` bei jedem Deploy per `mysql <` ein und schluckt Fehler (`2>/dev/null || log_warn "…evtl. bereits angewendet"`). Echte Fehler sind damit unsichtbar. Daneben existiert `pnpm db:push` (`drizzle-kit generate && migrate`, package.json). Zwei Migrationswege, verifiziert.

## 4. Auth und Sessions

- Eigenes E-Mail/Passwort-Auth (`server/_core/auth.ts`), scrypt mit 16-Byte-Salt, 64-Byte-Key, `timingSafeEqual` (`password.ts`). Kein Manus-OAuth mehr (Commit `31ccb87`).
- Session = JWT HS256 in Cookie `app_session_id`, Laufzeit **1 Jahr** (`auth.ts:26`, `routers.ts:84`), Payload `{userId, name}`, kein `iss/aud`, **keine serverseitige Sessiontabelle, kein Widerruf**. Signaturschlüssel `JWT_SECRET`, Default `""` (`env.ts:2`); Startprüfung auf Pflichtvariablen existiert nicht. Verhalten von jose bei leerem Schlüssel: **nicht verifiziert**.
- Cookie: `httpOnly`, `path=/`, **`sameSite: "none"`**, `secure` nur bei HTTPS bzw. `x-forwarded-proto` (`cookies.ts:45`). Express setzt kein `trust proxy` (kein Treffer). CSRF-Schutz: keiner. tRPC-Mutationen mit JSON-Body lösen ohne CORS-Header im Browser einen Preflight aus, daher begrenzt, aber `SameSite=None` entfernt die zweite Verteidigungslinie. Einordnung **nicht verifiziert**.
- Anonyme Besucher: Cookie `app_anon_id` (nanoid, 1 Jahr, `context.ts:29-37`); genau ein unbeanspruchtes Projekt je anonymousId (`routers.ts:183-192`); beim Registrieren/Login werden anonyme Projekte übernommen (`routers.ts:46-58`, `db.ts:146`).
- Rollen: `user|admin`. `admin` wird bei Registrierung vergeben, wenn die E-Mail gleich `OWNER_EMAIL` ist (`db.ts:32-37`). **Es gibt keine E-Mail-Verifikation** → wer die Owner-Adresse vor dem Owner registriert, wird Admin. `adminProcedure` ist definiert (`_core/trpc.ts`) und nirgends verwendet (Grep). Kein Passwort-Reset, kein Rate-Limit auf `login`/`register`. Registrierung gibt bei vorhandener E-Mail `CONFLICT` zurück (Konto-Enumeration).
- Mandanten/RBAC: nicht vorhanden. Zugriff = `project.userId === ctx.user.id` bzw. anonymousId-Match (`routers.ts:38-44`).

## 5. API-Oberfläche

### tRPC (`/api/trpc`, `server/routers.ts`, superjson)

| Prozedur | Typ | Auth | Z. | Verhalten |
|---|---|---|---|---|
| `system.health` | query | public | systemRouter.ts:5 | `{ok:true}` |
| `auth.me` | query | public | 64 | aktueller User oder null |
| `auth.register` | mutation | public | 66 | E-Mail, Passwort (8..255), Name; setzt Session-Cookie; übernimmt anonyme Projekte |
| `auth.login` | mutation | public | 88 | wie oben |
| `auth.logout` | mutation | public | 104 | löscht Cookie |
| `projects.list` | query | protected | 114 | Projekte des Users |
| `projects.get` | query | public + Besitzprüfung | 118 | Projekt, URLs, Analyse, Website (inkl. komplettem HTML) |
| `projects.create` | mutation | public | 131 | Name, 1..7 Wettbewerber-URLs (`min(1).max(7)`, Z.135), optional `ownSiteUrl`, `llmProvider`, Farbmodus, Logo, bis 5 Bilder (Data-URLs im JSON) |
| `projects.delete` | mutation | protected | 237 | löscht 4 Tabellen nacheinander, nicht transaktional (db.ts:190-198) |
| `projects.updateHtml` | mutation | protected | 248 | speichert beliebigen String als HTML, ohne Größenlimit außer Body 50 MB |
| `projects.reviseViaChat` | mutation | protected | 259 | Änderungswunsch + optionales Bild → LLM liefert **ganzes HTML**, überschreibt die gespeicherte Version |

### Express-Routen (`server/_core/index.ts`)

| Route | Z. | Zweck |
|---|---|---|
| `GET /api/health` | 37 | Healthcheck (Docker, deploy.sh) |
| `/api/trpc/*` | 41 | tRPC-Middleware |
| `GET /api/analyze/:projectId` | routers.ts:506 | **SSE-Job**: Scrape, Analyse, Generierung laufen im Request-Handler `handleAnalyzeRequest` (routers.ts:326-503) |
| Vite-Middleware (dev) / `express.static` + SPA-Fallback (prod) | 50-54, vite.ts | Client-Auslieferung |
| Body-Parser | 33-34 | `json` und `urlencoded` mit **50 MB** Limit |

Weitere Eigenschaften der SSE-Route (verifiziert): GET löst teure Arbeit aus; **kein Statusguard**, d.h. dieselbe Analyse lässt sich beliebig oft und parallel starten, auch für `done`-Projekte und für anonyme Besucher (Kostenmissbrauch, routers.ts:347-356); kein `req.on("close")`, kein Abbruch, kein Resume; Job stirbt mit dem Prozess, Status bleibt in `scraping/analyzing/generating` hängen; Fortschritt sind feste Konstanten 2/5/5-35/40/42/65/70/100 (routers.ts:376-493), also kein echter Fortschritt in den LLM-Phasen.

## 6. Scraper (`server/scraper.ts`)

Fähigkeiten (verifiziert): HTTP-GET über `safeFetchText`, cheerio-Parsing, Titel, Meta-Description, H1-H6 (max. 30), Headlines (≤H3, max. 20), Absätze >30 Zeichen (max. 15), CTA-Texte (max. 10), Nav (max. 10), Bilder (max. 30, mit Maßen), Canonical/Robots/OG/Twitter/viewport/lang, JSON-LD (max. 10), Links (max. 200), `fullText` auf 8000 Zeichen gekappt (Z.382), Markenfarben (theme-color + Inline/`<style>`), Logo-Heuristik, Sitemap-URLs (max. 50). Eigene Seite: Startseite + bis zu 3 Unterseiten (Über uns/Leistungen/Kontakt per Link-Keyword, `scrapeOwnSite`, Z.503) → Kontaktdaten per JSON-LD/Regex.

Grenzen (verifiziert):
- **Nur eine Seite je Wettbewerber** (Startseite); Aufruf sequenziell je URL im SSE-Handler (routers.ts:399-423). Kein Crawl, keine Link-Verfolgung, keine Parallelität, kein Safety-Cap.
- Kein JS-Rendering (bewusst, Kommentar Z.5-9 wegen Render-Free-Tier). SPA-Seiten liefern leeren Text.
- `robots.txt` wird nur gelesen, um `Sitemap:`-Zeilen zu finden (Z.230-232); **Disallow wird nicht beachtet**. Sitemap-Index wird nicht rekursiv aufgelöst (nur `<loc>`-Regex, Z.245), max. 3 Sitemaps, 50 URLs, die danach **nicht abgerufen werden**.
- User-Agent `Mozilla/5.0 (compatible; CompetitorAnalyzer/1.0)` (Z.267), ohne Kontakt-URL.
- Keine HTTP-Header, kein Statuscode, keine finale URL/Redirect-Kette, kein hreflang/Microdata, keine Screenshots, keine Performance-Daten, keine Content-Type-Prüfung.
- Timeout 15 s (Z.260), Body-Limit 5 MB, 5 Redirects (ssrf.ts:23, 22).

SSRF-Schutz (`server/_core/ssrf.ts`, verifiziert): nur http/https, nur Ports 80/443 (Z.20-21), DNS-Auflösung vor jedem Request und jedem Redirect-Hop (manuelles Redirect-Following, Z.155-175), blockiert private/Loopback/Link-Local/Metadata-IPv4/IPv6 inkl. IPv4-mapped. **Offen laut eigenem Kommentar (Z.8-13): DNS-Rebinding (TOCTOU zwischen `lookup` und `fetch`)**. Die Lesebegrenzung greift nur, wenn `response.body` einen Reader hat (Z.179-186); sonst `response.text()` ohne Limit.

## 7. Pipeline und Prompts (`server/pipeline.ts`)

1. **Analyse** `analyzeCompetitors` (Z.162): ein einziger LLM-Aufruf über alle Seiten (Titel, Meta, Headlines, CTAs, 5 Absätze, 2000 Zeichen Volltext je Seite, Z.166-176). Erwartet JSON mit `usps, keywords, toneOfVoice, structurePatterns, ctaPatterns, targetAudience, competitorSummaries, competitorScores` (Z.188-209). Parsing nur `JSON.parse` + `Array.isArray`-Defaults, **keine Schema-Validierung**, ein Retry (`callLLMForJson`, Z.143-160). Scraped Text steht ungeschützt im Prompt (kein Untrusted-Hinweis, kein Delimiter) → Prompt-Injection über Wettbewerberseiten möglich (Beleg Z.166-176; Wirkung nicht ausgeführt).
2. **Scoring** (Z.77-124, 247-277): SEO (8 Signale, Gewichte Summe 10) und Struktur deterministisch; `content` und `conversion` vom LLM; `overallScore` = Mittel der 4 Werte; Rang nach Score. Das ist ein Heuristik-Ranking von **Startseiten** ohne GEO, ohne Google-Daten, ohne Gewichtskonfiguration, ohne Versionierung. Fehlt ein LLM-Urteil, werden **neutrale 5 als Messwert eingesetzt** (Z.255-258), also Ersatzwert statt `unavailable` (Widerspruch zu Anleitung §2).
3. **Theme** (`resolveTheme`, Z.354): Logo nur von der eigenen Seite, Farben manuell oder extrahiert, bis 12 Bilder (Eigene zuerst).
4. **Bild-Fallback** (`generateFallbackImages`, Z.389): ohne echte Bilder 2 Gemini-Bilder als **Data-URL**.
5. **Generierung** `generateWebsite` (Z.404): ein LLM-Aufruf, Ausgabe = ein komplettes HTML5-Dokument mit Inline-CSS/JS. System-Prompt Z.458-492: Light Mode, Inter/Playfair über **Google-Fonts-CDN**, `contenteditable="true"` überall, `CONFIG`-Objekt, Pflichtstruktur:
   - **Z.486: `3. Social Proof: Logos oder Zahlen (3 Stat-Boxen)`** und **Z.489: `6. Testimonials: 3 Karten`** sind Pflicht → das Modell muss Zahlen und Kundenstimmen **erfinden**, wenn keine belegt sind. Verstößt gegen Anleitung §5.7 (Claim Validator) und §7.1.
   - User-Prompt Z.501: „Übernimm die besten Elemente aller Mitbewerber" (Kopierrisiko, Anleitung §3 verlangt Abstraktion).
   - Echte Kundeninhalte (Über uns/Leistungen/Kontakt) werden „PFLICHT" übernommen (Z.448-450), ein positives Muster.
   - Kein JSON-LD/Schema.org, keine sitemap/robots/OG, keine Unterseiten (Grep ohne Treffer im Prompt).
   - **Z.439: Die Bild-URLs werden in den Prompt geschrieben. Bei KI-Fallback-Bildern sind das komplette Base64-Data-URLs** (Z.413) → Prompt wird riesig, LLM soll sie zeichengenau wiederholen. Auswirkung **nicht verifiziert** (nicht ausgeführt), Code-Befund eindeutig.
   - Validierung Z.514-517 prüft nur, ob `<!DOCTYPE` oder `<html` vorkommt, **nicht ob `</html>` vorhanden ist**.
6. **Revision** `reviseWebsiteViaChat` (Z.588): komplettes aktuelles HTML im Prompt, Antwort muss das **komplette** HTML sein (Z.617), Gültigkeitsprüfung wieder nur DOCTYPE/`<html` (Z.633). Ergebnis ersetzt die gespeicherte Version ohne Backup (`upsertGeneratedWebsite`).
7. `extractConfigJson` (Z.531) liest `const CONFIG = {...};` per Regex + JSON5, ohne Ausführung (Tests belegen das).

## 8. LLM-Provider (`server/llmAdapter.ts`, `server/geminiImages.ts`)

| Provider | Modell (hartkodiert) | Beleg | Output-Limit |
|---|---|---|---|
| Gemini Text | `gemini-2.5-flash` in der URL | llmAdapter.ts:47 | `maxOutputTokens: 8192` (Z.37) |
| Claude | `claude-sonnet-4-5` | llmAdapter.ts:80 | `max_tokens: 8192` (Z.81) |
| Gemini Bild | `gemini-2.5-flash-image` | geminiImages.ts:10 | n/a |

Verifizierte Mängel: Modellnamen **nicht konfigurierbar**; ob die Namen am 27.11.2026 noch gültig sind, ist **nicht verifiziert** (Anleitung §0.5 verlangt Prüfung gegen aktuelle Doku). **Kein `stop_reason`/`finishReason`-Check** (Claude-Antwort Z.101-104 liest nur `content[].text`, Gemini Z.60-63 nur `parts[0].text`) → eine bei 8192 Tokens abgeschnittene HTML-Seite gilt als Erfolg (Beleg Bug 1, siehe §14). Kein `fetch`-Timeout, kein Retry/Backoff bei 429/5xx, keine Kostenmessung, kein Rate-Limit. Gemini-Key steht in der URL als Query-Parameter (Z.47, geminiImages.ts:24). `callLLM` entfernt Markdown-Fences (Z.122-125). Provider-Wahl pro Projekt (`projects.llmProvider`), Claude ist Default.

## 9. Storage (`server/storage.ts`)

Cloudflare R2 über S3-API, `storagePut` (Z.37), Schlüssel `logos/…` bzw. `images/…` mit 8-stelligem Hash. Bucket ist laut Kommentar (Z.1-5) **öffentlich** (Public-URL, kein Signieren), weil URLs dauerhaft im generierten HTML stehen. Upload nur aus `projects.create` (routers.ts:194-218). `validateUploadImage` (Z.69-77) prüft nur den vom Client gelieferten `mimeType` auf Präfix `image/` und das Data-URL-Präfix, Limit ~6 MB: **kein Magic-Byte-Check, keine Typ-Allowlist; die Endung kommt aus dem Client-MIME** (Z.89) → `image/svg+xml` wird als `.svg+xml` gespeichert und öffentlich ausgeliefert (SVG kann Skript enthalten). Auswirkung **nicht verifiziert**. KI-Bilder aus Gemini werden **nicht** in R2 gelegt, sondern als Data-URL ins HTML eingebettet.

## 10. Deploy-Artefakte

| Datei | Befund |
|---|---|
| `Dockerfile` | zweistufig `node:22-alpine`; Build `pnpm build`; `CMD node dist/index.js`; **kein** non-root User, **kein** HEALTHCHECK; `COPY . .` (Z.16) ohne `.dockerignore`: bei Build aus einem Arbeitsverzeichnis mit `node_modules` wird dieses über die frisch installierten kopiert. Playwright wäre auf Alpine (musl) nicht ohne Weiteres lauffähig, **nicht verifiziert** |
| `docker-compose.yml` | `mysql:8.4` + App, beide nur an `127.0.0.1` gebunden, Healthchecks, Volume `mysql_data`; Obsolet-Key `version: "3.9"`; `DATABASE_URL` aus `MYSQL_*` zusammengesetzt |
| `deploy/deploy.sh` | `git`-basiert, `docker compose build --no-cache`, SQL-Schleife (siehe §3), Health-Check |
| `deploy/nginx.conf` | HTTPS-Vorlage mit Platzhalter-Domain `deine-domain.de`, `proxy_buffering off` + `proxy_read_timeout 300s` für SSE, Security-Header (X-Frame-Options SAMEORIGIN, HSTS), **kein** `limit_req`, **kein** CSP |
| `DEPLOY.md` | Hetzner-Anleitung (Ubuntu, Docker, Let's Encrypt) |
| `render.yaml` | Web-Service `runtime: docker`, `plan: free`, `DATABASE_URL` aus `fromDatabase` (Z.8-16) und Block `databases:` (Z.41-43). Verdacht **plausibel, gegen Render-Doku nicht geprüft**: Render-verwaltete Datenbanken sind PostgreSQL, die App spricht nur `mysql2` (`db.ts:2`, `drizzle.config.ts:10`) und erwartet eine `mysql://`-URL. Dann scheitert `getDb()` beim Verbinden; `getDb()` fängt Fehler nur beim Konstruieren und liefert danach `null` (db.ts:15-25), die App läuft „gesund" ohne DB weiter. **Das erklärt sehr wahrscheinlich die tote Demo.** Es ist außerdem der einzige PostgreSQL-Hinweis im Repo |

Hosting-Ziel laut `todo.md` und `DEPLOY.md`: Hetzner (EU).

## 11. Tests (Details in `TEST_MATRIX.md`)

108 Tests, alle `server/`, alle ohne Netz und ohne DB (DB, Scraper und LLM sind gemockt). Abgedeckt: SSRF-Formprüfung und Host-Blocking, Scraper-Extraktion (Fixture-HTML), SEO-/Struktur-Scoring, LLM-Retry bei kaputtem JSON, Theme/Bilder, tRPC-Prozeduren inkl. Besitzprüfung und Anonym-Limit, SSE-Orchestrierung (Happy Path, Teilfehler, Totalfehler), `extractConfigJson` ohne Code-Ausführung. **Nicht abgedeckt:** Client (kein Test-Setup, `vitest.config.ts:17` nimmt nur `server/**`), E2E/Browser, echte DB und Migrationen, R2/Storage-Upload, LLM-Adapter selbst (`llmAdapter.ts` hat keine Tests), Auth-Registrierung/Login/Passwort, Cookies, Truncation-Verhalten, Prompt-Inhalt, Security-Header, Last/Timeouts.

## 12. Client-Seiten und Routen (`client/src/App.tsx:13-24`)

| Route | Seite | Inhalt |
|---|---|---|
| `/` | `Home.tsx` | Landingpage, CTA nach `/new` |
| `/dashboard` | `Dashboard.tsx` | Projektliste (`projects.list`), Löschen mit Bestätigung |
| `/new` | `NewProject.tsx` (599 Z.) | Formular: Name, eigene URL, bis 7 Wettbewerber (`MAX_URLS=7`, Z.27), Provider-Wahl, Farbmodus, Logo, bis 5 Bilder (je 6 MB), Auth-Dialog bei anonymem Limit |
| `/project/:id` | `ProjectDetail.tsx` | startet Analyse automatisch bei Status `pending` (Z.143), `EventSource` auf `/api/analyze/:id` (Z.98), zeigt Fortschritt, Ranking der Wettbewerber, USPs, Keywords, Tonalität |
| `/project/:id/preview` | `ProjectPreview.tsx` | Vorschau im `iframe srcDoc` (Z.395) mit `sandbox="allow-same-origin"` **ohne `allow-scripts`** (Z.412): **keine** Skripte, also keine Navigation per JS, keine Animation; Desktop/Mobil-Umschalter, Inline-Editing (contenteditable), HTML-Codeansicht, KI-Chat-Revision, Export = clientseitiger Download **einer** HTML-Datei (Z.190-205) |
| `*` | `NotFound.tsx` | 404 |

Layout/CI: Light Mode, Inter/Playfair, Gold-Akzent (`shared/const.ts:15-24`), Sidebar `AppLayout.tsx`. Diese UI ist laut Anleitung zu erhalten.

## 13. Benötigte Umgebungsvariablen (nur Namen)

Aus dem Code (`server/_core/env.ts`, `db.ts:16`, `llmAdapter.ts:23,69`, `geminiImages.ts:18`, `index.ts:56`) und `deploy/.env.production.template` / `docker-compose.yml` / `render.yaml`:

| Name | Pflicht für | Quelle |
|---|---|---|
| `DATABASE_URL` | DB, jeder Schreibzugriff | db.ts:16, drizzle.config.ts:3 |
| `JWT_SECRET` | Sessions | env.ts:2 |
| `OWNER_EMAIL` | Admin-Rolle (optional) | env.ts:4 |
| `NODE_ENV`, `PORT` | Laufmodus, Port (Default 3000) | index.ts:50,56 |
| `ANTHROPIC_API_KEY` | Claude-Provider | llmAdapter.ts:69 |
| `GEMINI_API_KEY` | Gemini-Provider **und** Bild-Fallback (immer) | llmAdapter.ts:23, geminiImages.ts:18 |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL_BASE` | Logo-/Bild-Upload | env.ts:6-10 |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | nur docker-compose | docker-compose.yml, deploy.sh |

Im Arbeitsverzeichnis existiert keine `.env*`-Datei (geprüft per `ls -a`); Werte wurden nirgends ausgegeben. `.gitignore` schließt `.env`, `.env.local`, `.env.*.local` aus. Es gibt keine Validierung der Pflichtvariablen beim Start.

## 14. Bekannte Bugs und Risiken (nach Schwere)

| ID | Befund | Beleg | Schwere | Status |
|---|---|---|---|---|
| R-01 | **Token-Limit schneidet HTML ab.** 8192 Ausgabe-Tokens für ein komplettes HTML+CSS+JS-Dokument; Abbruchgrund wird nicht gelesen, Prüfung nur auf `<!DOCTYPE`/`<html` → abgeschnittene Seite wird als Erfolg gespeichert | llmAdapter.ts:37,81,101-104; pipeline.ts:514 | hoch | verifiziert (Code). Auftreten im Betrieb nicht gemessen |
| R-02 | **Erfundene Kundenstimmen und Kennzahlen:** Prompt erzwingt 3 Stat-Boxen und 3 Testimonials | pipeline.ts:486, 489 | hoch (§5 UWG/Haftung, Anleitung §5.7) | verifiziert |
| R-03 | **Revision kann die gespeicherte Seite zerstören:** ganzes HTML hin und zurück durch 8192-Token-Limit, abgeschnittene Antwort besteht die DOCTYPE-Prüfung und überschreibt ohne Backup | pipeline.ts:617,633; db.ts:279 | hoch (Datenverlust) | verifiziert (Code), Eintritt hängt von HTML-Größe ab |
| R-04 | Base64-Bilder im Prompt (KI-Fallback) | pipeline.ts:413,439 | mittel | verifiziert (Code) |
| R-05 | Analyse-Route ohne Statusguard/Idempotenz/Abbruch; GET startet teure LLM-Aufrufe; Mehrfachstart möglich, auch anonym | routers.ts:326-356 | hoch (Kosten) | verifiziert |
| R-06 | Job lebt im HTTP-Request; Prozessneustart lässt Projekt in `scraping/analyzing/generating` hängen; kein Resume | routers.ts:369-503 | hoch (Zuverlässigkeit) | verifiziert |
| R-07 | `render.yaml` nutzt Render-DB (Postgres) gegen MySQL-Code; App startet ohne DB-Fehler | render.yaml:8-16,41-43; db.ts:15-25 | mittel (Demo tot) | Code verifiziert, Render-Verhalten nicht verifiziert |
| R-08 | Admin über `OWNER_EMAIL` ohne E-Mail-Verifikation | db.ts:32-37; auth.ts:58-80 | hoch (Rechteausweitung) | verifiziert |
| R-09 | Kein Rate-Limit auf Login/Register/Create, 50-MB-Body-Limit global, keine CSP/helmet | index.ts:33-34; package.json | mittel | verifiziert |
| R-10 | DNS-Rebinding offen (im Code selbst vermerkt) | ssrf.ts:8-13 | mittel | verifiziert |
| R-11 | Upload ohne Magic-Byte-Prüfung/Typ-Allowlist, SVG möglich, Bucket öffentlich | storage.ts:69-90, 1-5 | mittel | Code verifiziert, Ausnutzung nicht |
| R-12 | `robots.txt`-Disallow wird ignoriert, UA ohne Kontakt | scraper.ts:230-232, 267 | mittel (Compliance, Anleitung §3) | verifiziert |
| R-13 | Prompt-Injection über gescrapten Text | pipeline.ts:166-176 | mittel | Code verifiziert, Wirkung nicht |
| R-14 | Fehlende LLM-Urteile werden mit 5 als Messwert gefüllt | pipeline.ts:255-258 | mittel (Anleitung §2: keine Nullwerte als Messung) | verifiziert |
| R-15 | Migration `0003`/`0007` Enum-Änderung bei Altdaten; `deploy.sh` verschluckt Migrationsfehler | drizzle/0003, 0007; deploy.sh:79-88 | mittel | nicht verifiziert (keine DB) |
| R-16 | Session 1 Jahr, kein Widerruf, `SameSite=None`, leeres `JWT_SECRET` als Default | auth.ts:26; cookies.ts:45; env.ts:2 | mittel | Code verifiziert, jose-Verhalten nicht |
| R-17 | `projects.delete` nicht transaktional, keine FKs → Waisen möglich | db.ts:190-198 | niedrig | verifiziert |
| R-18 | Gemini-Key in URL-Query | llmAdapter.ts:47; geminiImages.ts:24 | niedrig | verifiziert |
| R-19 | Generierte Seite lädt Google Fonts per CDN (Drittanbieter-Request, DSGVO-relevant), Preview ohne Skripte zeigt JS-Verhalten nie | pipeline.ts:463; ProjectPreview.tsx:412 | niedrig-mittel | verifiziert |
| R-20 | Dead Code `ComponentShowcase.tsx`, `drizzle/relations.ts` leer, `todo.md` meldet „Payment offen" | App.tsx; relations.ts | niedrig | verifiziert |

## 15. Lokaler Start: was fehlt

Machbar ohne Keys: Server und Client starten (`tsx server/_core/index.ts`, oben gemessen), Oberfläche lädt, `/api/health` antwortet. Es fehlt für einen echten Durchlauf:
1. **MySQL 8** (`docker compose up -d db` mit `MYSQL_*`, dann Migration `pnpm db:push` oder die SQL-Dateien) und `DATABASE_URL`. Ohne DB scheitern Registrierung, Projekte, Analyse (`DB not available`).
2. `JWT_SECRET` (beliebiger lokaler Wert).
3. Für Analyse/Generierung: `ANTHROPIC_API_KEY` und/oder `GEMINI_API_KEY` (kostenpflichtige Aufrufe, deshalb hier nicht gestartet).
4. Für Logo-/Bild-Upload: die fünf `R2_*`-Variablen; ohne sie fällt `projects.create` mit Upload auf `BAD_REQUEST`.
5. Docker-Daemon auf diesem Rechner: **nicht geprüft**.
Screenshots des Ist-Zustands (Anleitung §0.1) sind daher offen, Ticket P0-04.

## 16. Als `nicht verifiziert` ausgewiesen (Sammlung)

Render-Postgres-Annahme (R-07) · Enum-Migration gegen Altdaten (R-15) · jose bei leerem Secret · Browser-Verhalten von `SameSite=None` ohne HTTPS · Auswirkung der Base64-Prompts (R-04) · SVG-Auslieferung aus R2 (R-11) · Gültigkeit der Modellnamen am heutigen Tag · Docker auf dieser Maschine · Playwright auf `node:22-alpine` · installierte Paketversionen jenseits von vitest.
