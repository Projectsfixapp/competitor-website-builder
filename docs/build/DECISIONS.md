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

## D-007 · 27.11.2026 · Abnahmekriterium „Tool fertig" (Dennis)
- **Wortlaut:** „wenn als Ergebnis eine Website wie die von limpact-hub.de rauskommt, die alle SEO- und GEO-Anforderungen erfüllt, dann ist das Tool fertig. Die fertige Seite muss voll umfänglich klickbar sein und die Animation muss funktionieren. Darf für den Kunden nicht runterladbar sein, erst nach Bezahlen — entweder mit Betreuung oder zum Einmalpreis mit Download." Danach: fertiges Tool per Mail an Dennis.
- **Umsetzung:** Qualität kommt aus deterministischem Compiler + Bausteinbibliothek (§7.1), KI liefert nur `SiteModel` (Vertrag `shared/siteModel.ts`, Commit 4b89021).
- **Ehrliche Grenze:** Was der Browser anzeigt, ist technisch nie vollständig kopiergeschützt. Zugesichert wird: vor Zahlung kein HTML/ZIP über APIs, Preview nur über signierte Kurzzeit-Links, noindex, Wasserzeichen, kein Export.
- **Status:** entschieden

## D-008 · 27.11.2026 · Angebote (Default, umkehrbar — Rückfrage am Ende)
- Einmalpreis = Download-ZIP des exakt gekauften Builds. Betreuung (Abo) = gehostet + im Tool änderbar, **ohne** Download.
- Preise nie im Code: Stripe-Price-IDs aus Env, Beträge per Stripe-Abruf. Ohne Keys: „Zahlung nicht verbunden".
- Auslieferung an Dennis: Link auf laufende Testinstanz (Server 2) + Zugang per Mail, nicht der Quellcode als Anhang.
- **Status:** Default, Bestätigung offen

## D-009 · 27.11.2026 · Bezahlmodell technisch (Strang B, Merge d77cef3)
- Preview voll klickbar, iframe `sandbox="allow-scripts"` ohne `allow-same-origin` (opake Origin, kein Zugriff auf App-Cookies), Zugriff per HMAC-Token im Pfad (30 min).
- Rechte (`download` | `care`) entstehen nur durch verifizierte Stripe-Webhooks (Signatur, event.id-Dedup, Metadaten gegen DB), nie durch den Redirect. Download liefert exakt den gekauften Build (Hash).
- `projects.get`, `reviseViaChat`, `restoreRevision` liefern Roh-HTML nur mit Download-Recht.
- Live-Schlüssel werden ohne `STRIPE_ALLOW_LIVE=true` abgelehnt.
- Umkehr „Betreuung inkl. Download": nur `OFFER_TO_KIND` + Download-Prüfung ändern, kein Schema.
- **Offen:** echte Stripe-Testkeys, MySQL-Lauf der Migration 0009, Browser-Test der Sandbox, Rennfall refund-vor-completed, AGB/Widerruf (Anwalt).

## D-010 · 02.12.2026 · Wow-Motion: Gewerk-Motiv + interaktive Bausteine
- Auslöser: Testkunde (Projekt 8) meldet schwaches Design, kaum Animation. Dennis: „jedes Mal Wow-Effekt", hochwertige animierte Buttons/Karten/Icons, Hintergrund-Scroll-Animation passend zum Gewerk.
- Gewerk-Motiv (`server/site/motif.ts`) wird **aus den Modelltexten abgeleitet** (Marke ×3, Titel, H1, Keywords): water, electric, flame, build, green, sonst aurora. Kein neues Modellfeld, SiteModel-Version bleibt 1, Build bleibt deterministisch (Zufall mit Startwert = Markenname).
- Hero: Wort-für-Wort-Einblendung (Text 1:1 im DOM), Motiv-Ebene, Licht am Zeiger, Scroll-Hinweis, Ausblenden beim Scrollen. Seite: fixierte Motiv-Ebene mit Scroll-Parallax, Fortschrittsbalken. Buttons: Glanz, magnetisch, Füll-Hover. Karten: 3D-Neigung + Lichtkegel. Icons zeichnen sich (pathLength=1). Schritte, Titel-Akzent, Bild-Vorhang.
- Regeln: nur transform/opacity/clip-path/stroke-dashoffset, alles hinter `prefers-reduced-motion: no-preference`, Zeiger-Effekte nur bei feinem Zeiger, Deko `aria-hidden`, ohne JS alles sichtbar.
- **JS-Budget 8 → 12 KB** (Ist 8,7 KB). Bewusst: eine Datei, keine Abhängigkeit, kein CDN.
- Bestehende Builds (z. B. Projekt 8) bleiben eingefroren; sie bekommen das nur durch einen neuen Lauf (SiteModel wird nicht gespeichert, Ticket offen).

## D-011 · 05.12.2026 · Kundenwunsch-Feld + Designstile (Dennis)
- **Auftrag:** Schreibfeld, in dem der Kunde beschreibt, was er möchte und was besonders ist; Designauswahl Minimal, Luxury, Glassmorphism, Glassm. Extreme, Magazine, Commerce, Futuristic, AI Dark, Brutalism plus „Claude entscheidet" (nach Branche und aktuellem Stand); jede Auswahl mit Bild des Designs.
- **Kundenwunsch:** `projects.customerBrief` (max 2000 Zeichen, Migration 0013). Geht als eigener Prompt-Block `KUNDENWUNSCH` an die KI (Begrenzer nicht fälschbar, HARTE REGELN haben Vorrang) und als Evidenz `ev-briefing` (`source: customer_briefing`). Folge: Fakten, die der Kunde selbst über sein Unternehmen nennt (Gründungsjahr, Einsatzgebiet …), dürfen auf der Seite stehen; erfunden wird weiter nichts.
- **Designstil:** `projects.designStyle` (`auto` | 9 Stil-IDs, Default `auto`), im SiteModel `brand.style` (optional, additive Schemaänderung, Version bleibt 1). Der Compiler hängt eine reine CSS-Ebene an (`server/site/styles.ts`), kein neues Markup, keine Fremd-Fonts (System-Stacks).
- **Claude entscheidet:** Bei `auto` wählt das Modell `brand.style` + `styleReason` aus der Liste (mit „Passt zu"-Hinweisen); ungültige Wahl → deterministischer Stichwort-Rückfall (`fallbackStyleFor`, Default `minimal`). Die Entscheidung erscheint als Live-Schritt im Lauf.
- **Kein-Dark-Mode-Garantie aufgehoben für drei Stile** (Glassm. Extreme, Futuristic, AI Dark), weil Dennis sie ausdrücklich will. Dunkle Stile ersetzen Hintergrund/Text VOR `buildTheme`, damit alle Kontraste neu gerechnet werden; Markenfarben werden auf ≥ 3:1 gegen den Grund angehoben (WCAG 1.4.11). Helle Stile übernehmen die Kundenfarben unverändert.
- **Vorschaubilder** (`client/public/style-previews/*.webp`) sind Screenshots echter Compiler-Ausgabe der fiktiven Fixture „Voltwerk Muster" (`scripts/stylePreviews.ts` + `.py`); `auto.webp` = Mosaik aller Stile. Nach Stiländerungen neu erzeugen.
- **Altbestand:** Projekte ohne Stil (`designStyle` null) bauen byte-gleich wie vorher (Build-Hashes aller 3 Fixtures vor/nach identisch geprüft, Test „ohne Stil = Basis-CSS").
- **Ehrliche Grenze:** „Liquid Glass" ist eine CSS-Annäherung (Blur, Sättigung, Lichtkanten, Aurora), keine echte Lichtbrechung. Didot/Bodoni gibt es nicht auf jedem System; Luxury fällt dann auf Palatino/Georgia zurück.
- **Status:** gebaut

## D-012 · 05.12.2026 · Zugangslinks mit eigenem Kontingent + Tokenstatistik (Dennis)
- **Auftrag:** neuer Link zum Tool mit 15 freien Durchgängen zum Testen; abends Auswertung Läufe/Tokens/Euro.
- **Umsetzung:** `ACCESS_LINKS="<code>:<läufe>,…"`, Link `/z/<code>` setzt HttpOnly-Cookie `cwb_zugang` (90 Tage) und leitet auf `/new`. Mit gültigem Code zählt `analysis_runs:<code>`, sonst das globale `DEMO_RUN_LIMIT` (Testkunde unberührt). Unbekannte Codes setzen kein Cookie.
- **Kostensperre:** `LLM_CALL_LIMIT` global 45 → 150 (deckt 13 Rest-Testkunde + 15 Dennis + 3 intern à ~3 Aufrufe plus Chat-Änderungen). Bleibt die harte Obergrenze.
- **Tokenstatistik:** je API-Antwort `tok_in|tok_out|tok_cache_r|tok_cache_w:<modell>` in `usage_counters` (best effort, bricht keinen Lauf ab). Erst ab Deploy c38c6ec gezählt; ältere Läufe haben keine Tokendaten.
- **Grenze:** Codes liegen nur in `/opt/bau/cwb/cwb.env` und `/root/.cwb-link-*` (600) auf S3, nie im Repo. Wer den Link hat, kann ihn weitergeben; die Grenze sind die Läufe, nicht die Person.
- **Status:** gebaut, live

## D-013 · 05.12.2026 · Kein Bau unter BWA-Standard (Dennis)

Anlass: Weil-Seite (Projekt 12) mit Compiler-Stil "Minimal" gebaut, obwohl am selben Tag BWA Heckmann
als Mindeststandard und der Motor als Bauweg festgelegt waren. Ergebnis: kein Wow, verpixelte Fotos,
falsches Logo, Markenfarbe fehlte. Dennis: der Fehler war das Bauen, nicht das Verschicken.
Entscheidung: verbindliche Regeln R1–R5 in `CLAUDE.md` im Repo-Wurzelverzeichnis. Unter Standard wird
nicht gebaut; kann der Stand es nicht, vorher Dennis fragen.

## D-014 · 05.12.2026 · Bau-Motor: Claude Code headless statt Compiler (Dennis)
- Kundenprojekte werden nach der Analyse vom isolierten Motor gebaut (`deploy/motor/`, MOTOR_PLAN.md): eigenes Netz, Ausgang nur zu api.anthropic.com, kein Docker-Socket, Fremdinhalte nur als Daten.
- App legt Job an (`server/motor/motorJobs.ts`), Poller übernimmt `dist/` erst bei Status `fertig`.
- Hinweis: Branch `bau/meisterwerk-20261203` hat eine eigene D-013 (Kontrast-/Freistell-Gates) – Nummernkollision, beim Merge dort umnummerieren.
- **Status:** entschieden

## D-015 · 05.12.2026 · Qualitätsstandard + Prüftor, nichts wird ungeprüft gezeigt (Dennis)
- **Wortlaut (Kern):** „Ohne diesen Qualitätsstandard erreicht zu haben, wird keine Webseite ausgespielt oder gezeigt. … mindestens 10.000 € Agenturniveau … Bilder hochskaliert oder neu gebaut in 4K … Animationen sauber und flüssig … aus einem Guss.“
- Umsetzung: `docs/build/QUALITAETSSTANDARD.md` (Q1–Q8). Prüftor = Selbstprüfung + `pruefer.mjs` (harte Messung) + unabhängiger Art Director (eigene Claude-Sitzung, jede Note ≥ 8, „10.000 €?“ = Ja). Bis 2 Nachbesser-Runden, sonst Status fehler, nichts sichtbar.
- Bilder: KI-Hochskalierung offline (Real-ESRGAN realesr-general-x4v3, CPU). KI-Bilderzeugung erlaubt (Dennis: „KI-Hochskalieren + neu bauen“), nur gekennzeichnet, nie als echtes Projektfoto; im Motor noch kein Bilddienst freigeschaltet (offen bei Dennis).
- Ersetzt die Mittags-Entscheidung „keine generierten Bilder“.
- **Status:** entschieden

## D-016 · 06.12.2026 · Glas-Stile bekommen die Glas-Leiste (Dennis)
- **Auftrag:** Bildschirmaufnahme einer Glas-Seitenleiste („Clevr AI“), „Bau das ins Morph Glass Design ein!“, Ziel auf Nachfrage: die Glas-Stile des Builders (`glass`, `glass-extreme`).
- Umsetzung Compiler: `server/site/blocks/glassNav.ts` ersetzt für die Glas-Stile die Kopfzeile. Desktop ab 1180 px schwebende Leiste links (eingeklappt Symbole + Tooltip, aufgeklappt Beschriftung, Gruppen Leistungen/Ratgeber mit echter Anzahl), gleitende Glas-Pille, „Kontakt“ verwandelt die Leiste in ein Kontakt-Fenster. Mobil Kopfzeile + Schublade. Eigenes Markup + JS nur für diese zwei Stile (Ausnahme zur Regel „nur CSS-Overrides“ aus D-011); alle anderen Stile bauen byte-gleich.
- Bewusst weggelassen aus der Vorlage: Suche, Nachtmodus, Fantasie-Zähler, Nutzerprofil (wären Attrappen bzw. erfunden).
- Umsetzung Motor: `deploy/motor/auftrag.md` verlangt die Leiste bei Glas-Stilen; Referenz `deploy/motor/glas-leiste.html` wird aus dem Compiler erzeugt (`scripts/glasLeisteReferenz.ts`), ein Test hält sie aktuell.
- **Status:** entschieden
