# STATUS

Fortsetzen bei Kontextwechsel: diese Datei zuerst lesen, dann `TASKS.md`.

## Stand 06.12.2026 03:40 — Vor Kundentest: Tool mobil + ehrliche Dauer (492bf5e) LIVE auf S3
- `AppLayout`: unter `md` wird die Seitenleiste zur Kopfleiste (vorher Formular bei 390 px auf wenige Pixel gequetscht). Desktop unveraendert.
- Formular-Hinweis: statt „ca. 3 Minuten" jetzt Analyse Minuten, Bau + Pruefung in der Regel einige Stunden (Weil-Motorlauf 05.12.: ~4 h).
- `deploy/motor/job_aus_projekt.sh` (0767973): las Spalte `insights` (gibt es nicht). Achtung: Hand-Jobs ohne App-Signatur baut der Worker ohnehin nie.
- Gemessen: Builder-Image tsc 0 + vitest 474 gruen; health 200, Positivkontrolle 404, Live-JS enthaelt neuen Text, kein Overflow bei 390/1440 auf `/`, `/new`, `/project/13`, Anmelde-Dialog mobil ok, 0 JS-Fehler. Kundenkontingent 2/15 unberuehrt.
- Kundenweg-Test ueber Intern-Link (2/3 verbraucht): Projekt 13 „Kundenweg-Test Glas (Weil)", alle Felder (Logo + 2 Bilder + Wunsch + glass-extreme + 4 Mitbewerber + eigene Seite) -> Scraping, Analyse, Motor-Job `p13-1796522881516` gestartet 02:08 UTC.
- Rueckweg: `cd /opt/bau/cwb && cp docker-compose.yml.vor-492bf5e docker-compose.yml && docker compose -p cwb -f docker-compose.yml --env-file cwb.env up -d app` (davor `.vor-d5b7493` = b48160f).

## Stand 05.12.2026 23:30 — Geparkte Domains erkannt (1962e10) LIVE auf S3
- Scraper wirft `ScrapeParkedError` bei Domain-Verkaufsseiten (Titel nennt Domain + Verkauf, oder Park-Dienst); Vorabpruefung meldet „nicht erreichbar" mit Hinweis. Befund Projekt 8 (tschischka.de).
- Image `cwb-app:1962e10` auf S3 gebaut, im Builder-Image tsc 0 + vitest 466 gruen. Live: health 200, tschischka.de → unreachable (Verkaufsseite), schimmelfuchs.de → ok, 404-URL → unreachable. Motor-Job p12 lief waehrend des Neustarts weiter (Poller dateibasiert).
- Rueckweg: `cd /opt/bau/cwb && cp docker-compose.yml.vor-1962e10 docker-compose.yml && docker compose -p cwb -f docker-compose.yml --env-file cwb.env up -d app`.
- Windows-lokal: 2 Symlink-Tests in `server/motor/motorJobs.test.ts` rot auch ohne diese Aenderung (Windows-Symlinks), unter Linux gruen.

## Stand 05.12.2026 16:40 — D-011 Kundenwunsch + Designstile LIVE auf S3
- Commit `a4ce223` (Branch `feat/geo-seo-plattform`, ff aus `feat/designstile-briefing`), Image `cwb-app:a4ce223` auf S3 nativ gebaut, Compose umgestellt.
- Migration 0013 (`projects.customerBrief`, `projects.designStyle`) über `cwb-builder:a4ce223` + `scripts/migrate.ts` angewandt: Journal 13 → 14, Spalten per information_schema geprüft, 9 Projekte unverändert.
- Gemessen: intern + öffentlich `/api/health` 200, `/new` 200, `/style-previews/auto.webp` image/webp 22.352 B (= lokal), Positivkontrolle `/style-previews/gibtsnicht.webp` → text/html. Live-JS enthält „Claude entscheidet", „Deine Wünsche", alter Satz „Heller Hintergrund ist Pflicht" weg.
- Lokal: tsc 0, vitest 439 grün (vorher 421), Build-Hashes der 3 Fixtures ohne Stil vor/nach identisch; Positivkontrolle (Fehler eingebaut → 2 Tests rot).
- **Rückweg:** `cd /opt/bau/cwb && cp docker-compose.yml.vor-d011 docker-compose.yml && docker compose -p cwb -f docker-compose.yml --env-file cwb.env up -d app` (Spalten können bleiben, altes Image ignoriert sie). DB-Sicherung vor Migration: `/opt/bau/cwb/cwb-dump-vor-d011-20261205-153126.sql`.
- **Nicht geprüft:** echter KI-Lauf mit Briefing + „Claude entscheidet" (kostet einen Lauf aus dem Testkunden-Kontingent, Freigabe Dennis). Mobilansicht des Tools: AppLayout hat feste 240-px-Seitenleiste ohne Mobilmodus (vorbestehend, nicht Teil von D-011).

## Stand 05.12.2026 15:05 — UMZUG AUF SERVER 3 (live)
- **Live läuft jetzt auf S3** (`server3`, 204.168.186.126, **aarch64**). Öffentliche URL unverändert `https://cwb-62-238-48-172.sslip.io`, Caddy auf S2 → `10.0.0.3:3520`.
- Betrieb: `docker compose -p cwb -f /opt/bau/cwb/docker-compose.yml --env-file /opt/bau/cwb/cwb.env up -d` (Kopie im Repo `deploy/s3/`). Secrets nur `/opt/bau/cwb/cwb.env` (600). DB `127.0.0.1:3313` auf S3.
- Quellstand: Commit `c58933a` (= Quellstand des S2-Images, Bauzeit 1 min nach Commit), Image `cwb-app:c58933a` **auf S3 nativ gebaut**. Repo-Arbeitskopie: `/opt/bau/competitor-website-builder` (aus git-Bundle, alle Branches inkl. `bau/meisterwerk-20261203`).
- 🪤 **S2 = x86_64, S3 = aarch64.** Images per `docker save/load` von S2 laufen auf S3 nicht (`exec format error`). Immer auf S3 bauen.
- Daten: mysqldump 14:00 UTC, Zeilenzählung aller 12 Tabellen S2 = S3 identisch (`deploy/s3/zaehle.sh`), 18 Upload-Dateien beidseitig. Kontingent nach Umzug 2/15 belegt.
- Gegenprobe: öffentlich `/api/health` 200 und `/` 200, während S2-`cwb-app` gestoppt ist → Antwort kommt von S3. Andere Domains auf S2-Caddy nach Reload unverändert erreichbar.
- 🪤 Die Caddy-Falle vom 28.11. ist überholt: Caddy wurde am 28.11. neu gestartet und lädt `/etc/caddy/Caddyfile` (Host = Container, md5 gleich, laufende Konfig = adaptierte Datei). Umstellskript `/opt/arbeit/caddy-cwb-s3.sh` auf S2 (schreibt in place, Inode bleibt).
- **Rückweg:** S2 `ssh s2 'sh /opt/arbeit/caddy-cwb-s3.sh zurueck && docker start cwb-db cwb-app'`. Achtung: S2-Daten = Stand 05.12. 14:00 UTC, neuere S3-Daten vorher zurückkopieren. S2-Container/Volumes nur gestoppt, nicht gelöscht. Caddy-Sicherung `Caddyfile.vor-cwb-s3-20261205-140102`.
- **Ausfall:** 13:55–13:57 (erster Versuch, ARM-Abbruch, S2 sofort wieder an) und 14:00–14:01 UTC.
- **Nächster Schritt (Dennis 05.12.):** Claude-Code-Motor auf S3 (headless, Abo-Login auf S3 — Dennis' Entscheidung, Risiko Verbraucher-AGB benannt), Skill `website-meisterwerk` + Werkzeuge, Meisterwerk-Branch als Gerüst/Fallback. Messlatte = BWA Heckmann.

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
- **MySQL-Integration ✓ (27.11. 23:15, Server 2, mysql:8.4 Wegwerf-Container):** `server/integration/mysql.int.test.ts` 4/4 grün — Migrationen 0000–0009 auf frischer DB, Claim (parallel genau 1 Gewinner, verwaist >15 min startbar, done nie), Revisionen (Sicherung, identisch ohne Revision, Restore, Deckel 20), site_builds idempotent, Stripe-Dedup + Widerruf hält gegen Replay. Positivkontrolle: Tabellenzählung direkt in MySQL (10 Migrationen, 20 Revisionen, 3 Events). Container entfernt.
- **Offen:** Client-Meldung bei 409 präzisieren; Migration gegen Altdaten (Legacy `manus`-Werte) ungeprüft.
- **Vertikaler Slice D-007 (Stand 28.11.2026 00:10):** Strang A (Compiler) + B (Preview/Stripe) gemergt (0a7e4fd, d77cef3), Pipeline baut per SiteModel+Compiler (9f09582), Fixes Cookie SameSite=Lax (4318140) und Vorschau-Knopf für Builds (81df95a). Tests 277 + 4 MySQL-Integration.
- **Testinstanz Server 2 läuft:** `docker compose -p cwb -f deploy/s2/docker-compose.yml --env-file /opt/arbeit/cwb.env` → `cwb-app` (172.18.0.1:3512) + `cwb-db` (mysql 8.4, 127.0.0.1:3313). Secrets nur in `/opt/arbeit/cwb.env` (600), Demo-Passwort für Dennis in `/opt/arbeit/cwb-demo.env` (600). Demo-Konto Dennis (OWNER_EMAIL) + Prüfkonto `pruefer@cwb-test.invalid` je mit Demo-Projekt (Elektro-Fixture, 8 Seiten).
- **Browser-Abnahme (Chrome über SSH-Tunnel, 28.11.):** Login ✓, Projekt → Vorschau ✓, Navigation zwischen Unterseiten im Sandbox-iframe ✓, Scroll-Story vorwärts/rückwärts ✓, Mobilansicht + Menü ✓, keine Konsolenfehler ✓, Export/HTML ohne Kauf → Kaufdialog ✓, `/api/site/2/download` → 402 ✓, `projects.get` ohne HTML ✓, iframe vom App-Fenster nicht zugreifbar ✓.
- **Öffentlich seit 28.11. 00:15 (Dennis freigegeben):** https://cwb-62-238-48-172.sslip.io (`/api/health` 200; limpact-hub.de vorher/nachher 200).
- 🪤 **Caddy-Falle S2:** `/etc/caddy/Caddyfile` ist im Container ein schreibgeschützter Einzeldatei-Mount auf eine ALTE Inode (Stand 19.11.); die Host-Datei wurde ersetzt und enthält zusätzlich einen NICHT aktiven Block einer anderen Sitzung (`/schmidt-ansage/*`, Frau-Schmidt-Ansagen). Laufende Konfiguration jetzt aus `/config/Caddyfile.cwb` (= laufender Stand + cwb-Block) per `caddy reload --config`. **Beim nächsten Caddy-Neustart** lädt Caddy die Host-Datei → cwb-Block bleibt (steht auch dort), aber der Schmidt-Block wird dann ungeprüft aktiv. Sicherung: `/config/Caddyfile.bak-vor-cwb-20261128` (im Container), Host `Caddyfile.bak-cwb-*`.
- **Echtlauf ✓ (28.11., Opus 5.5, Key von Dennis in cwb.env):** Projekt 4 geilstekerze vs. happysoy/kerzenderherzen → ~150 s, 9 Seiten, echtes Logo, 12 eigene Bilder, Marke „geilstekerze", Kennzahlen nur mit Evidenz (100 % Bio-Soja, 80 h, 30 Tage). Vorher (Projekt 3) Befunde behoben in ac99bc0: Titel als Marke, Facebook-Icon als Logo, 0 Bilder, Risiko Wettbewerberfotos.
- 🪤 Key aus `/opt/jarvis-voice/.env` → 401 (ungültig). Der neue Key steht im Chatverlauf → **rotieren**.
- **Pitch-Fassung LIVE (28.11. ~02:20, 525b1fe):** Restzeit-Anzeige + Live-Schritte (Keyword-Recherche …), Demo-Kontingent `DEMO_RUN_LIMIT=2` + `LLM_CALL_LIMIT=8` (in /opt/arbeit/cwb.env, printenv geprüft). Testlauf Projekt 5: 126 s, Zähler 1 Lauf/2 Aufrufe; Sperre geprüft (create 412, analyze 429, UI-Hinweis); danach Reset → 0/2. Reset vor jedem Pitch: `npx tsx scripts/resetQuota.ts` (DATABASE_URL auf 127.0.0.1:3313).
- **Offen:** Stripe-Testkeys + Preis-IDs → Testkauf (im Pitch zeigt der Kaufdialog „Zahlung nicht verbunden").
- ❌→✅ **Pitch 28.11. 17:59 gescheitert:** jedes Projekt mit Logo/Bildern brach ab (Storage nicht konfiguriert: R2_BUCKET_NAME setzen), R2 nie eingerichtet, vorher nur ohne Upload getestet. Kein Lauf kam zustande (Kontingent unberührt 0/2). **Behoben 29.11. (10c3696):** lokaler Upload-Speicher (Volume `cwb_uploads`, `/uploads/<32hex>.<ext>`), nur Rasterformate. Live-Gegenprobe: anonymes Projekt mit Logo+Bild angelegt, Logo 200 image/png, Testprojekt gelöscht.
- **Neues Ticket:** SiteModel zusätzlich zum Artefakt speichern (Neukompilieren nach Compiler-Verbesserungen, Grundlage Growth-Editor §7.1). Builds vor 208de0e haben noch das 3+1-Kartenraster.
- **Wow-Upgrade LIVE (29.11., dd09a7d auf S2, health 200):** Premium-Bausteine (immersiver Hero, Galerie, Stats-Band, Scroll-Story Pflicht), Markenfarbe aus eigener Seite (Fix in routers.ts, colorMode extract), Benchmark-Readiness 18 Kriterien (Migration 0011, BenchmarkCard „Ihre Seite heute → Neue Website"), siteUrl = Kunden-Domain, FAQ auf Startseite. Abschlusslauf Projekt 9 geilstekerze: 131 s, 93 → 100, Platz 1. Danach Reveal-Fix (früher/schneller, leere Flächen beim schnellen Scrollen) — nur Compiler-Tests (103/103), NICHT im Browser geprüft. Kontingent zurückgesetzt 0/2 (öffentlich geprüft).
- **Offen (29.11.):** Stripe-Testkeys/Preise → Testkauf · Key rotieren + Ausgabenlimit · wer hat Projekt 8 „ADT HESSEN ROTTY" gestartet? · SiteModel mitspeichern (alte Builds altes Design) · Hero-Bilder bei kleinen Fotos weich · OCR-Review (`ocr delegate`) · Security-Audit anbieten · Branch NICHT gepusht.
- **Offen bis „fertig" (D-007):** echter KI-Lauf (Key fehlt), Stripe-Testkeys + Preise + Testkauf, öffentliche URL, Mail an Dennis. Kosmetik: App-Token `bg-secondary` rendert türkis (seit Ursprungsstand d6a3d11, nur Tool-UI).
- **Aus Master Build Order noch offen (nicht Teil von D-007):** GEO-Messung (Adapter), SEO-Datenadapter, Mehrseiten-Crawl, 4K-Motion-Pipeline, Growth-Editor, Monitoring, Mandanten.

## Blocker
- Keine Keys/Verträge für SEO-/GEO-Provider verifiziert (wartet auf `PROVIDER_MATRIX.md`).
- 36-Monats-Vertrag: nur B2B, rechtliche Prüfung vor Produktivaktivierung (§10.1).

## Stand 06.12.2026 01:55 — Glas-Leiste (D-016) LIVE auf S3 (b48160f)
- App `cwb-app:b48160f` live (Adresse jetzt https://cwb-204-168-186-126.sslip.io, Eingang auf S3 laut Sitzung dell-20). Motor `cwb-motor:4` mit neuem auftrag.md + /motor/glas-leiste.html.
- Gemessen: /api/health 200, unbekannte tRPC-Route 404 (Positivkontrolle), Poller aktiv, D-016-Code im Live-Bundle, Linux-Tests 474 grün.
- Panne beim Umschalten: die zuerst gebauten Images cwb-app:b48160f/cwb-motor:4 waren verschwunden (Ursache unbekannt, vermutlich Aufräumen einer Parallel-Sitzung) → App neu gebaut, compose vorher zurückgesetzt; App lief durchgehend weiter.
- Rückweg App: `cd /opt/bau/cwb && cp docker-compose.yml.vor-b48160f docker-compose.yml && docker compose -p cwb -f docker-compose.yml --env-file cwb.env up -d app`
- Rückweg Motor: `cd /opt/bau/cwb-motor && cp alt-vor-gn/{auftrag.md,Dockerfile,docker-compose.yml} . && docker compose -p cwb-motor -f docker-compose.yml up -d motor` (Image :3 vorhanden)
- Offen: kein echter Kundenlauf mit Glas-Stil gemessen.
