# TEST_MATRIX: Bestand und geplante Tests je Akzeptanzkriterium (§15)

Stand: 27.11.2026 · Baseline gemessen heute: `tsc --noEmit` exit 0, `vitest run` 6 Dateien / 108 Tests grün (Node v25.9.0). Belege zum Code in `CURRENT_STATE.md`.
Testarten: **unit** (Funktion, gemockte Grenzen) · **integration** (echte MySQL/Worker/Dateisystem, Provider als Sandbox oder Fixture) · **e2e** (Browser, Playwright) · **manuell** (Mensch prüft und protokolliert). Fixtures sind in jedem Test als solche zu benennen (Anleitung §0.4).

## 1. Bestehende Tests

Alle 108 Tests laufen mit `environment: "node"` und ohne Netz und ohne DB (`vitest.config.ts:17` erfasst nur `server/**`).

| Datei | Tests | Was abgedeckt ist | Gemockt (heißt: dort ungetestet) |
|---|---|---|---|
| `server/pipeline.test.ts` | 37 | `extractConfigJson` inkl. Nicht-Ausführung von Code; SEO-/Struktur-Scoring; `analyzeCompetitors` (Ranking, neutraler Ersatzscore, Retry bei kaputtem JSON, Fehler statt leerer Analyse); `resolveTheme`; `collectUsableImages`; Bildquellen-Logik von `generateWebsite` (echt vs. Gemini vs. CSS-only); `validateAttachedImage`; `reviseWebsiteViaChat` (Format, Fallback, Platzhalter-Ersetzung) | `llmAdapter` (Z.5), `geminiImages` (Z.10): **Token-Limit, Abbruchgrund, Modellnamen, HTTP-Fehler des Adapters sind ungeprüft**; Prompt-Inhalt (Stat-Boxen/Testimonials) ungeprüft |
| `server/_core/ssrf.test.ts` | 24 | Protokoll-/Port-Prüfung, Blockieren von localhost/Metadata/privaten IPv4/IPv6, Mehrfach-Auflösung, leere DNS-Antwort | `node:dns/promises` (Z.5); `safeFetch`/Redirect-Schleife und Body-Limit sind in dieser Datei **nicht** über echtes Fetch geprüft; DNS-Rebinding offen |
| `server/projects.test.ts` | 21 | tRPC `projects.list/get/create/delete/updateHtml/reviseViaChat`, Besitzprüfung, anonymes Ein-Projekt-Limit, Farb-/URL-Validierung, `auth.logout` | `db` (Z.6), `pipeline` (Z.73): keine Query wird gegen eine DB ausgeführt; Auth-Registrierung/Login nicht abgedeckt |
| `server/scraper.test.ts` | 14 | Extraktion von Titel/Meta/Headings/Absätzen/CTAs/Nav, Bildern, SEO-Meta/JSON-LD, Sitemap via robots bzw. `/sitemap.xml`, Logo-Heuristik, Markenfarben | `./_core/ssrf` (Z.5): echter Netzpfad, Timeouts, robots-Respekt ungeprüft |
| `server/analyzeRoute.test.ts` | 11 | SSE-Orchestrierung: Happy Path in Reihenfolge, Eigene-Seite-Pfad, anonyme Besitzprüfung (404), Teilfehler als Warnung, Totalfehler, Analyse-/Generierungsfehler | `auth`, `scraper`, `pipeline`, `db` (alle gemockt): Mehrfachstart/Statusguard, Abbruch, Resume, Neustart nicht getestet |
| `server/auth.logout.test.ts` | 1 | Logout löscht Cookie | – |

### Lücken der Testinfrastruktur (verifiziert)

| Lücke | Folge | Ticket |
|---|---|---|
| keine Client-Tests (kein Test-Setup für `client/src`) | UI-Regressionen unbemerkt | P1-11, P1-12 (E2E), P8-12 |
| kein Browser-/E2E-Werkzeug (kein Playwright in `package.json`) | Preview, Scroll, Responsive, Barrierefreiheit nicht prüfbar | P2-09 (Worker), P4-15, P5-12 |
| keine DB-Integrationstests, Migrationen nie gegen echte MySQL getestet | Migrations- und Mandantenfehler unentdeckt (R-15) | P0-08, P1-07, P1-13 |
| kein lokaler Fixture-Webserver für Crawl-Tests | Crawler nicht deterministisch testbar | P2-06, P2-21 |
| keine Tests für `llmAdapter.ts`, `storage.ts`, `auth.ts`-Registrierung/Login, `cookies.ts` | Bugs R-01, R-08, R-11, R-16 nicht abgefangen | P1-01, P1-19, P1-22, P1-23 |
| keine CI | Tests laufen nur lokal | P0-09 |
| keine Last-/Timeouttests, keine Security-Header-Tests | R-09 unbemerkt | P1-21, P8-02 |

## 2. Querschnittsregeln für alle neuen Tests

1. **Positivkontrolle** (Bauauflage B1): Jeder Test, der „nichts gefunden/kein Leck/blockiert" behauptet, hat einen Gegenfall, der nachweislich rot wird (z.B. absichtlich fehlender Mandantenfilter, absichtlich durchgelassene URL).
2. **Bestandsdaten** (B4): Migrations- und Kriterientests laufen gegen eine Bestandsfixture (mind. Projekt mit `llmProvider='manus'`, anonymes Projekt, Projekt mit großem HTML), nicht nur gegen Neuanlagen.
3. **Fixtures kennzeichnen**: aufgezeichnete Provider-Antworten liegen unter `fixtures/` mit Kopfzeile `FIXTURE`, Echtläufe erzeugen ein Protokoll mit Datum, Provider, Kosten.
4. **Kein Stub als real**: Adapter ohne Key melden `nicht verbunden`; ein Test prüft, dass die UI/API das auch so ausgibt.
5. **Umgebungsabhängiges** (B5): Konfigurations-/Env-Verhalten im Container prüfen (`printenv`), nicht am Quelltext.

## 3. Geplante Tests je Akzeptanzkriterium (§15)

Kriterien in der Reihenfolge der Anleitung §15. „Primär" = die Hauptprüfung, „Zusätzlich" = Absicherung.

| Nr. | Kriterium (gekürzt) | Primär | Zusätzlich | Konkreter Prüfinhalt | Tickets |
|---|---|---|---|---|---|
| 1 | Bestehende UI und Altprojekte funktionieren; Migration und Rollback getestet | integration + e2e | manuell | Bestandsfixture (inkl. `manus`-Enum, anonymes Projekt, großes HTML) migriert vorwärts und per Rollback-Skript zurück, Projekt öffnet, Preview/Export wie zuvor; Sichtvergleich mit Ist-Screenshots (P0-04) | P0-04, P0-08, P1-06, P4-10, P8-12 |
| 2 | Eigene URL + exakt 7 verschiedene Wettbewerber; Logos/Bilder/Texte/Keywords; Fehler und unvollständige Crawls transparent | unit (Validierung) + e2e (Formular) | integration | 6/8 URLs, Duplikat, Wettbewerber = eigene Domain → Fehler; Upload-Härtung (SVG-Skript, Fake-PNG); Domainfehler zeigt `failed` je Domain, Gesamtjob `partial` | P1-10..P1-12, P1-15, P1-19, P2-21 |
| 3 | Analyse aller zulässigen Seiten bis zum Budget; Bericht mit Discovery/Coverage, Quellen, echt vs. geschätzt | integration (Fixture-Server) | e2e (Bericht), manuell | Cap/Parallelität/robots/Sitemap-Rekursion; Zähler summieren sich; Bericht sagt nie „vollständig" bei Cap; Budgetüberschreitung pausiert | P2-01..P2-08, P2-11, P2-12, P1-16, P2-21 |
| 4 | Keywords (Short/Mid/Long), Nischen, echte SERP-Beobachtungen falls Anbieter verbunden, Intent/Content-Gap, 8-Domain-Benchmark mit Drilldown | unit (Gold-Dateien) | integration (Adapter), e2e (Drilldown) | Gold-Keywordlisten; Gap-Fall bekannt gefunden; SERP-Werte nur mit realem Testaufruf, sonst `nicht verbunden`; Coverage-Normalisierung unter 70 % | P2-14..P2-18, P2-20 |
| 5 | GEO eigener Bereich: Readiness, echte KI-Messung, unbranded/branded getrennt, Prompt-/Quellenmatrix, Vergleichbarkeit, Unsicherheit, Provider-Ausfälle | unit (Parser, Metriken) + integration (Adapter-Contract) | manuell (Stichprobe der Judge-Urteile), e2e (UI) | Adaptervertrag-Contract-Test; Rechentests Mention/Recommendation/Citation/SoV mit n/N; `unavailable`≠Nichterwähnung; `no_ai_answer` separat; Holdout nie in Optimierung; mindestens ein **echter** Lauf protokolliert | P3-01..P3-23 |
| 6 | Start erzeugt aus exakt dem gewählten Report eine eigenständige Website mit Unterseiten, Navigation, verifizierten Aussagen, SEO-/GEO-Grundlagen, QA-Ergebnis | integration (Build) + e2e (Navigation) | unit (Claim-Validator, Schema) | Build akzeptiert nur freigegebene `strategy_version`; byte-reproduzierbarer Build; Claim ohne Evidence blockiert; Sitemap/robots/JSON-LD vorhanden; QA-Bericht als Artefakt; **Regressionstest für R-01/R-02**: kein Abschneiden, keine erzwungenen Testimonials | P1-01, P1-02, P4-01..P4-20 |
| 7 | Animation aus: kein Motion-Budget/Runtime; an: Uploads, Storyboard, geprüfter 4K-Master oder offen ausgewiesener nicht erfüllter Standard, Burger-Beispiel, vor/zurück, mobil, Reduced Motion, Budgets | e2e (Scroll-Tests 0/25/50/75/100 %, Richtungswechsel, Resize, Touch) | manuell (visuelle Abnahme), unit (Metadaten) | Toggle aus: Build enthält weder Skript noch Medien (Grep + Test); Metadaten `native/upscaled`; Poster-/Routenbudget als Gate; Reduced Motion zeigt statisches Bild; kein Verkaufsstatus bei kaputter Animation | P5-01..P5-12 |
| 8 | Website in der App vollständig navigierbar und scrollanimiert; Desktop/Tablet/Mobil; Preview geschützt; Forecast statt erfundenem Ranking | e2e (Navigation, Breakpoints) | integration (Gateway: Token, noindex, Mandant), manuell | alle Seiten per Klick; Token abgelaufen = 403; Header `X-Robots-Tag: noindex`; Origin-Check bei `postMessage`; UI zeigt keine Positionszahl ohne belastbare Methode | P5-13..P5-15, P4-03 |
| 9 | Kauf genau des geprüften Builds; serverseitige Preisprüfung; Stripe-Testzahlung, fehlgeschlagene/asynchrone Zahlung, Webhook-Duplikat, unberechtigter Download, Refund/Dispute | integration (Stripe-Testmodus, Webhook-Replay) | unit (Preislogik), e2e (Kauffluss) | Manipulierter Preis im Request ignoriert; ungültige Signatur 400; gleiche `event.id` zweimal = ein Effekt; Download ohne Entitlement 403; `build_id` in Order unveränderlich | P6-01..P6-05, P6-10, P6-15, P8-08 |
| 10 | Einmalpreis Admin-konfigurierbar; Growth optional, ca. 500 EUR/Monat, 36 Monate nur gemäß rechtlich freigegebenem B2B-Modell; kein automatisches Abo | unit (Konfiguration, Opt-in) + e2e (Checkout-UI) | manuell (Rechtsprüfung) | Grep-Test: keine Preise im Code; Abo nicht vorangekreuzt; Verbraucherpfad ohne 36 Monate; Gesamtverpflichtung vor Zahlung angezeigt; **schriftliche Rechtsfreigabe als Voraussetzung** | P6-02, P6-06, P6-07, P8-14 |
| 11 | Download/Deployment, Altseiten-Migration, Domain-Verifikation, Sitemap-Einreichung, GSC-Status; keine fingierte Indexierung; Rollback getestet | integration (Staging-Deploy, GSC-Testproperty) | manuell (DNS-Schritt), e2e (Wizard) | ZIP reproduziert `build_id`; Secret-Scan negativ; ohne Domain-Verifikation kein Livegang; Rollback stellt den Vorgängerstand her; UI schreibt nie „indexiert" ohne API-Beleg | P6-09, P6-11..P6-13, P4-17 |
| 12 | Growth-Kunde ändert Texte/Bilder/Logo/SEO/FAQs/Unterseiten selbst, KI-Anweisungen, Finding-Umsetzung, Entwurf, Publish; Nicht-Growth ohne Editor/Messungen; Export bleibt | e2e (Editor-Flows) | integration (Entitlement-Gating), unit (Patch/Konflikt) | Entwurf beeinflusst Live-Seite nie; Chatbefehl veröffentlicht nie; Nicht-Growth = `FORBIDDEN`; nach Vertragsende Lesezugriff + Export | P7-01..P7-08, P7-10 |
| 13 | Änderungen des Betreuungsteams mit RBAC, Audit, Freigabe; parallele Edits, Buildfehler, fehlende Fakten, Rollback, Vertragsende | integration (RBAC-Matrix, Konflikt) | e2e, unit | Rolle × Aktion-Matrix; paralleler Edit → Konflikt; fehlender Fakt → Rückfrage statt Erfindung; Audit-Eintrag je Änderung | P7-01, P7-05, P7-07, P7-09, P1-18 |
| 14 | Laufende SEO-/GEO-Messungen, Deltas, Alerts, Monatsberichte, Versionsbezug, Nachmessung; Kostenlimits, Scheduler, Ausfall/Retry | integration (Scheduler, simulierte Zeit) | unit (Delta, Dedup), manuell (Berichtslesbarkeit) | Delta nur bei gleicher Prompt-Version/Oberfläche/Locale; Alert-Cooldown; Pause nach Vertragsende; Provider-Ausfall = Retry + Meldung, nicht „0" | P7-11..P7-19 |
| 15 | E2E für zwei Mandanten (keine Daten-/Artefakt-/Preview-Leaks); SSRF, Upload-Injection, Prompt-Injection, Checkout-Manipulation abgewehrt | e2e + integration | unit (SSRF-Pinning, Upload, Injection-Fixture) | Zwei-Mandanten-Lauf über alle Routen/Downloads/Previews; Rebinding-Mock; SVG-Skript; Injektionstext ändert Schema nicht; manipulierter Checkout wirkungslos; jede mit Positivkontrolle | P1-07, P1-19, P1-20, P1-25, P6-03, P8-01, P8-02 |
| 16 | Betreiber erhält dokumentierte Provider-Abdeckung, Blocker, Produktionskosten, Deploy-/Rollback-Anleitung, Konfigurationsliste, Testprotokoll; kein Stub/Mock als real | manuell (Dokumentenabnahme, Probe-Deploy durch Dritten) | unit (Status-Anzeige `nicht verbunden`) | `OPERATIONS.md` auf frischem Server nachvollzogen; `PROVIDER_MATRIX.md` mit Abrufdaten; Testprotokoll verlinkt jedes §15-Kriterium; Stub-Adapter erscheinen nie als verbunden | P8-05, P8-10, P8-11, P0-06 |

## 4. Testarten-Verteilung (Planung)

| Ebene | Werkzeug (Vorschlag) | Neu nötig |
|---|---|---|
| unit | vitest (vorhanden) | Client-Konfiguration (jsdom) ergänzen |
| integration | vitest + echte MySQL im Compose, Fixture-Webserver, Stripe-Testmodus, Adapter-Contract-Tests | MySQL-Testdatenbank in CI, Fixture-Server |
| e2e | Playwright (neu, nur als Dev-/Test-Abhängigkeit und im Worker-Image) | Installation später, **in dieser Phase nichts installiert** |
| manuell | Protokollvorlage in `docs/build/` (Datum, Prüfer, Ergebnis, Beleg) | Vorlage anlegen (P8-11) |

Nicht verifiziert: dass die genannten Werkzeuge in der Zielumgebung (CI, Alpine/Debian-Images) lauffähig sind; das klärt der jeweilige Ticket-Spike (P2-09, P0-09).
