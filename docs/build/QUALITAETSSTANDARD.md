# Qualitätsstandard Website-Builder (verbindlich, Stand 05.12.2026)

**Ohne diesen Standard wird keine Website ausgeliefert oder gezeigt.** Auch keine Vorschau, auch kein
Entwurf. Gilt für jeden Lauf: Kunde, Demo, Dennis.

Anspruch in einem Satz (Dennis 05.12.2026): *Eine Website, für die man bei einer Agentur mindestens
10.000 € bezahlt. High-End, aus einem Guss, Wow beim ersten Blick, gestochen scharf, flüssig, die beste
Version von allen – besser als jeder Mitbewerber.*

Quellen, aus denen dieser Standard zusammengeführt ist: Dennis' Vorgaben vom 05.12.2026 (Chat),
D-007 (Abnahme „wie limpact-hub.de, alle SEO/GEO-Anforderungen, voll klickbar, Animation läuft“),
D-010, D-011, D-013, `MASTER_BUILD_ORDER.md` §5.7, §7.2, §8, §15, Skill `website-meisterwerk`
(`messlatte.md` A–G, `lehren.md` 1–26), Feedback-Regeln „kein Textoverlay auf Animationen“,
„erst ansehen, dann live“, „Kundenweg komplett testen“, „nichts erfinden“.

Referenz für das Mindestniveau: BWA Heckmann (`/referenz/bwa-heckmann-web`, „die grüne Seite“).

---

## Q1 · Verstehen, bevor gebaut wird (Pflichtdokumente)

| Nr | Anforderung | Nachweis |
|---|---|---|
| Q1.1 | Alte Website vollständig gelesen und verstanden: Kernprodukt, Leistungen, Zielgruppe, Einsatzgebiet, Tonalität, Besonderheiten, belegte Fakten | `arbeit/1-verstaendnis.md` |
| Q1.2 | Jeder Mitbewerber analysiert: Stärken, Lücken (Blog, Ortsseiten, Kosten, FAQ, Schema, KI-Zugang, Animation), wie wir sie schlagen | `arbeit/2-mitbewerber.md` |
| Q1.3 | Keyword-Recherche per Websuche, Short-/Mid-/Longtail, Suchintention; **Keyword-Lücke** = Begriffe, die Kunden suchen und die auf der alten Seite fehlen; daraus Seitenplan | `arbeit/3-keywords.md` (≥ 30 Begriffe, ≥ 10 aus der Lücke) |
| Q1.4 | Animations-Regie: Kernprodukt → passende Szene, Platzierung, Begründung | `arbeit/6-regie.md` |

## Q2 · Inhalt und Umfang

| Nr | Anforderung | Messung |
|---|---|---|
| Q2.1 | Startseite als One-Page-Erlebnis (alles aus Messlatte A) | Prüfer + Sichtprüfung |
| Q2.2 | Je Leistung eine eigene Seite, ≥ 800 Wörter, 5 FAQ, „Das Wichtigste in Kürze“ oben | Wortzählung |
| Q2.3 | **Blog/Ratgeber als eigene Unterseite** mit Übersicht + ≥ 3 Beiträgen aus der Keyword-Lücke, je ≥ 1.000 Wörter | Route `/ratgeber/` bzw. `/blog/` + Wortzählung |
| Q2.4 | ≥ 3 Ortsseiten im Einsatzgebiet mit echten lokalen Bezügen | Wortzählung ≥ 600 |
| Q2.5 | FAQ-Seite ≥ 20 Fragen; Kontaktseite; Impressum; Datenschutz (fehlende Pflichtdaten als sichtbarer Platzhalter) | Routen |
| Q2.6 | **Kontaktformular** (Name, Telefon, E-Mail, Anliegen, Datenschutz-Zustimmung) | Element vorhanden |
| Q2.7 | **Chatbot, der die Seite kennt**: beantwortet Fragen aus `/ki/chat.json` (alle Seiten, Leistungen, FAQ), Schnellwahl, Übergabe an Mensch (Anruf + Rückruf) | 3 Testfragen sinnvoll beantwortet |
| Q2.8 | **Nichts erfunden**: keine Bewertungen, Referenzen, Jahreszahlen, Zertifikate, Preise, Kennzahlen ohne Beleg aus Q1.1 | Sichtprüfung + Bericht |
| Q2.9 | Textqualität: 0 Treffer `inspect_text.py`; keine Floskeln; Antwort zuerst | Skript |

## Q3 · SEO und GEO (beste Version von allen)

| Nr | Anforderung | Messung |
|---|---|---|
| Q3.1 | Title ≤ 60 Zeichen, Description 140–160, Canonical, OG-Bild 1200×630, je Seite eindeutig | Prüfer |
| Q3.2 | JSON-LD `@graph`: LocalBusiness (areaServed, openingHours wenn belegt), WebSite, WebPage, BreadcrumbList, Service, Article (Ratgeber), FAQPage, HowTo | Prüfer |
| Q3.3 | `robots.txt` (KI-Crawler erlaubt), `sitemap.xml`, `llms.txt`, `llms-full.txt`, `/ki/wissen.json`, `/ki/chat.json`, `index.md` je Seite | Prüfer |
| Q3.4 | Keywords aus Q1.3 in Titeln, H1/H2, Texten und interner Verlinkung umgesetzt | Bericht |
| Q3.5 | Semantisches HTML, servergerendert (Inhalt ohne JS lesbar), 0 kaputte interne Links | Prüfer |
| Q3.6 | Keine Cookies, kein Tracking, Schriften/Skripte lokal | Prüfer |

## Q4 · Marke – aus einem Guss

| Nr | Anforderung | Messung |
|---|---|---|
| Q4.1 | Logo = sauber freigestelltes Original oder als SVG nachgezeichnet; nie JPG mit weißem Grund; Kopf-Variante bei 21–26 px lesbar | `freistell_pruefung.py`: Saum ≤ 3 %, Rest-Weiß ≤ 0,5 % |
| Q4.2 | Markenfarbe der alten Seite (aus Logo-Pixeln + CSS) führt sichtbar; **nicht verblasst**: Farbton-Abweichung ΔE ≤ 6, Sättigung ≥ 85 % des Originals | Prüfer misst gerenderte Farben |
| Q4.3 | Ein Designsystem: max. 2 Schriftfamilien, feste Abstände, einheitliche Radien/Schatten, alle Seiten im selben Stil | Sichtprüfung |
| Q4.4 | Designstil des Kunden (D-011) bzw. begründete Wahl; Kundenwunsch umgesetzt | Bericht |

## Q5 · Bilder – gestochen scharf, 4K

| Nr | Anforderung | Messung |
|---|---|---|
| Q5.1 | **Kein Bild wird größer angezeigt, als es scharf ist**: Pixelbreite ≥ angezeigte Breite × Gerätepixel (Desktop ×2, Mobil ×3) | Prüfer misst jedes sichtbare Bild |
| Q5.2 | Hero und Vollbild-Hintergründe: Master ≥ 3840 px breit (4K), Auslieferung adaptiv (srcset 1280/1920/2560/3840, WebP/AVIF) | Prüfer |
| Q5.3 | Zu kleine echte Fotos: **KI-Hochskalierung** (Real-ESRGAN o. ä.) auf das nötige Maß; Kennzeichnung „hochskaliert“ in den Metadaten. Ist das Motiv zu schlecht oder fehlt es: **neu erzeugen** (gekennzeichnet als KI-Bild, nie als echtes Projektfoto ausgegeben, nie Personen/Arbeiten, die es nicht gab) – Dennis 05.12.2026 | Bericht `bilder` |
| Q5.4 | Nichts Wichtiges abgeschnitten (Köpfe, Gebäude, Schrift, Logos): `object-position` bewusst gesetzt | Sichtprüfung je Bild |
| Q5.5 | Nie Fotos von Mitbewerbern | Bericht |
| Q5.6 | Szenen/Illustrationen als Vektor (SVG) oder 4K-Raster | Prüfer |

## Q6 · Animation – Wow, sauber, flüssig

| Nr | Anforderung | Messung |
|---|---|---|
| Q6.1 | Wow beim ersten Blick: inszenierter Hero mit echter Bewegung; scroll-gekoppelte Szene passend zum Kernprodukt (Messlatte F); Übergänge zwischen Abschnitten | Art-Director-Urteil |
| Q6.2 | **Zählt nicht als Animation:** Einblenden beim Scrollen, Karten kippen/verschieben, Header-Schatten | — |
| Q6.3 | **Kein Text über der Animation** (Animation wirkt pur; Pflicht-H1 im DOM, visuell versteckt) | Sichtprüfung |
| Q6.4 | Flüssig: mobil 390×844 ≥ 58 fps, 0 lange Bilder; nur `transform`/`opacity`/`clip-path`; kein großflächiges `backdrop-filter` | Prüfer (fps-Messung) |
| Q6.5 | Safari-sicher: keine 3D-Transforms an Inhaltskästen, `overflow-x:clip`, Seite nie breiter als der Bildschirm | Prüfer |
| Q6.6 | `prefers-reduced-motion`: Animation aus, Inhalt vollständig | Prüfer |

## Q7 · Technik und Bedienung

| Nr | Anforderung | Messung |
|---|---|---|
| Q7.1 | 0 Konsolenfehler auf Start-, Leistungs-, Ratgeber-, Ortsseite | Prüfer |
| Q7.2 | Kontrast WCAG AA: 0 Verstöße an jedem Scrollhalt, mobil + Desktop | `kontrast.js` (Gegenprobe 5) |
| Q7.3 | Layout sauber bei 360/390/768/1024/1440 px; Menü, Chat, Formular per Tastatur bedienbar | Prüfer + Screenshots |
| Q7.4 | Alles klickbar: Menü springt, Kalender bis Formular, Chat antwortet | `clickcal.js` |
| Q7.5 | Ladezeit: LCP-Bild priorisiert, Bilder lazy, JS ≤ 250 KB gzip ohne Bibliotheken-Dubletten | Prüfer |

## Q8 · Das Prüftor (wer entscheidet, ob ausgeliefert wird)

Eine Website gilt nur als fertig, wenn **alle drei** bestehen:

1. **Selbstprüfung des Bauers** – `bericht.json`, jeder Punkt Q1–Q7 mit Beleg, ehrlich.
2. **Harte Messung** – `pruefer.mjs` (unabhängiges Skript, nicht vom Bauer geschrieben): Q2.3, Q2.6,
   Q2.7, Q3.1–Q3.3, Q3.5, Q4.2, Q5.1, Q5.2, Q6.4–Q6.6, Q7.1, Q7.3, Q7.5. Jeder Fehlschlag = durchgefallen.
3. **Art Director** – eine eigene, unabhängige Claude-Sitzung, die NICHT gebaut hat, sieht nur
   Screenshots (Desktop + Mobil, mehrere Scrollhalte, Unterseiten) neben BWA und der alten Seite und
   bewertet 0–10: Erster Eindruck/Wow, Bildqualität, Markentreue/Farbe, Typografie und Raster, Einheit
   („aus einem Guss“), Animation, Inhalt/Glaubwürdigkeit, Mobil. **Bestanden nur, wenn jede Note ≥ 8
   und die Frage „Würde eine Agentur dafür 10.000 € bekommen?“ mit Ja beantwortet ist.**

Fällt ein Teil durch: der Bauer bekommt die Befunde und bessert nach oder baut neu (bis zu 2 Runden).
Danach immer noch durchgefallen → **nichts wird gezeigt**, Projekt meldet „Qualitätsprüfung nicht
bestanden“, Dennis wird informiert. Kein Rückfall auf den alten Compiler.
