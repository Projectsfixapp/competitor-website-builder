# PROVIDER MATRIX | Phase 0 Research

Stand: 27.11.2026 (Abrufdatum aller Quellen, sofern nicht anders genannt) · Erstellt vom Research/Provider-Subagenten · Quelle der Vorgabe: `MASTER_BUILD_ORDER.md` §4, §5.4, §10, §11, §16.

**Lesehinweise**
- Preise und Limits stammen ausschließlich aus den verlinkten offiziellen Seiten. Alles andere steht als `nicht verifiziert`.
- Status für uns: `verfügbar` = offiziell dokumentiert und ohne Vertrag nutzbar bzw. Zugang vorhanden; `Key/Vertrag fehlt` = Produkt existiert, wir haben (nach Kenntnis dieser Recherche) keinen Key/Vertrag; `nicht verifiziert` = Existenz oder Konditionen nicht belegt. Ob im Repo/in der Umgebung bereits Keys liegen, wurde in dieser Recherche **nicht** geprüft; deshalb steht überall `Key/Vertrag fehlt`, wo ein Key nötig ist.
- ToS-Wortlaut der LLM-Anbieter wurde nicht vollständig gelesen. Wo "API-Nutzung erlaubt" steht, heißt das: automatisierte Abfrage über die dokumentierte API ist bestimmungsgemäß. Es heißt nicht, dass jede Weiterverwendung der Ausgaben (z. B. Training, Weiterverkauf) geprüft wäre. Vor Live-Betrieb Terms juristisch prüfen.
- Messungen über APIs sind **API-Proxy-Messungen** (Master §5.4), keine Messung der Consumer-Oberflächen.
- Tool-Hinweis: Das Firecrawl-Kontingent war während der Recherche erschöpft; einzelne Seiten (Bing-Crawler, Stripe Tax Detail, Semrush-Einheitenpreise) konnten deshalb nicht gelesen werden und sind entsprechend markiert.

---

## 1. SEO / SERP / Keyword / Backlinks

### 1.1 DataForSEO
| Feld | Inhalt |
|---|---|
| Produkt | DataForSEO APIs: SERP API (Google Organic, Google AI Mode), Keywords Data API, Backlinks API, AI Optimization API (LLM Responses, LLM Scraper, LLM Mentions, AI Keyword Data) |
| Doku | https://docs.dataforseo.com/v3/ · Preise: https://dataforseo.com/pricing |
| Abruf | 27.11.2026 |
| Funktion für uns | Echte Google-SERP-Beobachtung je Keyword/Land/Sprache/Gerät, `ai_overview`-Items in der Organic-SERP, Google AI Mode SERP, Keyword-Volumen/CPC, Backlinks/Referring Domains, LLM-Antworten und -Mentions |
| Preis (verifiziert) | Pay-as-you-go, kein Abo, **$50 Mindest-Top-up**. Google Organic SERP je 10 Ergebnisse: Standard-Queue **$0,0006**, Priority **$0,0012**, Live **$0,002**. Suchoperatoren (`site:` u. a.) x5. `load_async_ai_overview=true` **+$0,002 je Request**. Google AI Mode SERP: Standard **$0,0012**, Priority **$0,0024**, Live **$0,004**. Keywords Data: "ab $0,0012 / Task" (Endpunktpreise nicht einzeln gelesen). Backlinks API: "ab $0,024 / Task" und **$0,000036 je Zeile** (Seite verweist auf separate Detailpreise, daher Startpreis). LLM Responses: **$0,0006 (Live) bzw. $0,0002 (Standard) + Preis des LLM-Anbieters**, bei Standard zusätzlich $0,01 Vorauszahlung (Differenz wird erstattet). LLM Scraper: **$0,0012 / $0,0024 / $0,004** je Ergebnisseite (Standard/Priority/Live). Alle Preise in USD |
| Limits | Organic Live: bis 10.000 Calls/Minute (Doku Live Advanced); Standard-Queue-Zielzeit 45 min, Live ca. 6 s; Tiefe bis 700 Ergebnisse (Marketingseite: 2.000 Calls/Minute, widerspricht der Doku-Angabe, beides nicht abgeglichen) |
| DACH | Orte/Sprachen werden über Endpunkte `/v3/serp/google/locations` und `/languages` ausgegeben. Dass DE/AT/CH und `de` enthalten sind, wurde **nicht** verifiziert. Muss in Phase 2 per Aufruf geprüft werden (Positivkontrolle) |
| Erlaubte Messmethode | DataForSEO ist ein lizenzierter Datenanbieter. Ob DataForSEO die Google-AGB gegenüber Google einhält, ist Sache des Anbieters, für uns aber ein Restrisiko: `nicht verifiziert`. Direktes Scrapen von Google durch uns bleibt laut Master §4 ausgeschlossen |
| Datenschutz | DataForSEO OÜ (Estland, Tallinn), DPA wird in der Datenschutzerklärung referenziert; Unterauftragsverarbeiter u. a. in USA (Google, AWS, Azure), Deutschland (Hetzner), UK, Ukraine (IT-Support); Drittlandtransfer über SCC bzw. Angemessenheitsbeschluss. Physischer Speicherort der Daten: **nicht genannt** |
| Alternativen | Semrush API, Ahrefs API, SerpApi/Zenserp (nicht recherchiert) |
| Status | Key/Vertrag fehlt (Konto + Top-up nötig; $1 Gratisguthaben laut Marketingseite) |

### 1.2 Semrush API
| Feld | Inhalt |
|---|---|
| Produkt | Semrush API v3/v4 (Analytics: SEO API, Traffic & Market API, Projects API) |
| Doku | https://developer.semrush.com/api/v4/get-started/api-access/ |
| Funktion | Domain-/Keyword-Daten, Backlinks, Position Tracking, Site Audit; im Claude-Umfeld existiert ein Semrush-MCP mit u. a. `aio_prompt_tracking` (API-Dokumentation dazu **nicht** gelesen) |
| Preis | SEO-API und Projects-API erfordern **SEO-Business-Abo**; API-Einheiten werden separat gekauft ("API access und API units sind getrennte Voraussetzungen"). Preis je Einheit steht nicht auf der Seite, Einheitenkosten je Endpunkt in der Endpunkt-Referenz: **Preise nicht verifiziert** |
| Limits | Request-Limit hängt an gekauften Einheiten; keine festen Raten genannt |
| DACH | Datenbanken je Land (Codes wie `de`) - nicht einzeln verifiziert |
| Messmethode | Lizenzierte Daten; "API usage restrictions" (Weitergabe/Resale) auf separater Seite, **nicht gelesen** |
| Datenschutz | nicht verifiziert |
| Alternativen | DataForSEO, Ahrefs |
| Status | Key/Vertrag fehlt |

### 1.3 Ahrefs API v3
| Feld | Inhalt |
|---|---|
| Produkt | Ahrefs API v3 (Site Explorer, Keywords Explorer, Rank Tracker, Brand Radar u. a.) |
| Doku | https://docs.ahrefs.com/en/api/docs/introduction |
| Funktion | Backlinks, Referring Domains, organische Keywords, SERP Overview, Brand Radar (KI-Sichtbarkeit; Tool-Namen sichtbar im Ahrefs-MCP, API-Doku dazu nicht gelesen) |
| Preis | "Verfügbar in geeigneten bezahlten Plänen"; **Mindestkosten 50 Einheiten je Request**; verbrauchte Einheiten nicht erstattbar; bei Plänen mit Pay-as-you-go werden Mehrmengen automatisch berechnet. Konkrete Plan-/Einheitenpreise für API: **nicht verifiziert**. Die Entwicklerseite deutet an, dass volle API-Nutzung ohne Test-Queries einen Enterprise-Plan braucht, **nicht bestätigt** |
| Limits | **60 Requests/Minute** Standard, 429 bei Überschreitung, zusätzlich dynamisches Throttling |
| DACH | Länderfilter vorhanden; Abdeckung nicht einzeln verifiziert |
| Messmethode | Lizenzierte Daten |
| Datenschutz | nicht verifiziert |
| Alternativen | DataForSEO, Semrush |
| Status | Key/Vertrag fehlt |

### 1.4 Google PageSpeed Insights API
| Feld | Inhalt |
|---|---|
| Produkt | PageSpeed Insights API v5 |
| Doku | https://developers.google.com/speed/docs/insights/v5/get-started |
| Funktion | Lab-Daten (Lighthouse) und Felddaten (CrUX) je URL |
| Preis | Nutzung ohne Key möglich für Tests; **Key für automatisierte Mehrfachabfragen nötig**. Preis: nicht auf der Seite genannt, `nicht verifiziert` |
| Limits | Quotenwerte nicht auf der gelesenen Seite: `nicht verifiziert` |
| DACH | ortsunabhängig (Lab aus Google-Rechenzentren); Felddaten global/Origin |
| Messmethode | Offizielle API, automatisierte Abfrage mit Key vorgesehen |
| Alternativen | Lighthouse lokal (eigener Playwright-Lauf) |
| Status | Key/Vertrag fehlt (Google-Cloud-Key, kostenlos laut Seite nicht explizit bestätigt) |

### 1.5 Chrome UX Report (CrUX) API
| Feld | Inhalt |
|---|---|
| Produkt | CrUX API `POST https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=...` |
| Doku | https://developer.chrome.com/docs/crux/api |
| Funktion | Feld-Core-Web-Vitals auf Origin- oder URL-Ebene (p75) |
| Preis/Limits | Abschnitt "Rate limits" existiert; konkrete Zahl **nicht gelesen** - `nicht verifiziert` |
| DACH | Daten global bzw. nach Formfaktor; Länderaufschlüsselung nicht verifiziert. Kleine Sites haben häufig keine Daten (Master §4: dann `unavailable`, nicht 0) |
| Alternativen | PSI (enthält CrUX), eigenes RUM nach Launch |
| Status | Key/Vertrag fehlt (Google-Key) |

### 1.6 Google Search Console API
| Feld | Inhalt |
|---|---|
| Produkt | Search Console API v1 (Search Analytics, Sitemaps, URL Inspection, Sites) |
| Doku | https://developers.google.com/webmaster-tools/v1/api_reference_index · Limits https://developers.google.com/webmaster-tools/limits · Auth https://developers.google.com/webmaster-tools/v1/how-tos/authorizing |
| Funktion | Eigene Property: Klicks, Impressionen, CTR, Position; Sitemap einreichen/abfragen; URL-Inspection-Status (Indexstatus) |
| Preis | kostenlos (Kosten nicht auf den gelesenen Seiten genannt, `nicht verifiziert` als Aussage; kein Preis dokumentiert) |
| OAuth-Scopes (verifiziert) | `https://www.googleapis.com/auth/webmasters` (Lesen/Schreiben) und `.../webmasters.readonly` (nur Lesen). Für Sitemap-Einreichung ist Schreibrecht nötig (Ableitung, nicht explizit gelesen); URL Inspection mit readonly: `nicht verifiziert` |
| Limits (verifiziert) | Search Analytics: 1.200 QPM je Site und je Nutzer; URL Inspection: **2.000 QPD und 600 QPM je Site**, 10.000.000 QPD / 15.000 QPM je Projekt |
| AI Overviews | Auftritte in AI Overviews/AI Mode zählen im Performance-Report unter "Web"; **kein eigener KI-Bericht** (Google Doku AI-Features) |
| Messmethode | Nur eigene, verifizierte Property; keine Wettbewerber-Daten (Master §1) |
| Datenschutz | Kunde autorisiert per OAuth; Refresh-Token verschlüsselt speichern. Datenstandort Google: nicht verifiziert |
| Alternativen | Bing Webmaster API (zweiter Index), Adspirer-Connector (nur für Dennis' Konten, nicht für die Plattform) |
| Status | Key/Vertrag fehlt (OAuth-Client + Consent-Screen/Verifizierung bei Google nötig) |

### 1.7 Bing Webmaster API
| Feld | Inhalt |
|---|---|
| Produkt | Bing Webmaster API (SOAP/JSON/POX), Auth per API-Key aus Bing Webmaster Tools |
| Doku | https://learn.microsoft.com/en-us/bingwebmaster/getting-started (Seite von 2022) |
| Funktion | Traffic-/Rank-Statistiken eigener verifizierter Sites (z. B. `GetRankAndTrafficStats`), URL-Einreichung |
| Preis/Limits | Quoten: `nicht verifiziert` |
| Messmethode | Nur eigene verifizierte Sites |
| Status | Key/Vertrag fehlt; Priorität niedrig |

---

## 2. GEO-Messung (KI-Antworten mit Websuche)

Gemeinsame Annahmen siehe Abschnitt 5. Alle Adapter sind API-Proxy-Messungen.

### 2.1 OpenAI: Responses API mit `web_search`
| Feld | Inhalt |
|---|---|
| Produkt | Responses API, Tool `web_search` (Chat Completions nur mit speziellen Such-Modellen ohne Domain-Filter) |
| Doku | https://developers.openai.com/api/docs/guides/tools-web-search · Preise https://developers.openai.com/api/docs/pricing |
| Funktion | Antwort mit `url_citation`-Annotationen (URL, Titel, Position); `sources` listet alle konsultierten URLs (oft mehr als Zitate); `user_location` mit `country` (ISO-2, z. B. DE), `city`, `region`, `timezone`; `search_context_size` low/medium/high; Domain-Filter bis 100 allow/block |
| Preis (verifiziert) | **$10 je 1.000 Web-Search-Aufrufe** (Reasoning-/GPT-Modelle) **plus** Such-Inhaltstokens zum Modellpreis. Beispiel Modell `gpt-6.2-sol` Standard: **$2,00 Input / $10,00 Output je 1 Mio. Tokens**. Regional Processing (Data Residency) +10 % bei Modellen ab 05.03.2026. Welches Modell die ChatGPT-Oberfläche nutzt, ist nicht dokumentiert (daher Proxy) |
| Limits | Kontext Websuche 128k; Rate Limits = Tier-Limits des zugrunde liegenden Modells |
| DACH | `user_location.country=DE/AT/CH` dokumentiert |
| Messmethode | API-Nutzung ist bestimmungsgemäß; Consumer-ChatGPT automatisieren ist nicht Teil dieses Adapters. ToS im Detail nicht gelesen |
| Datenschutz | Link auf ZDR- und Data-Residency-Leitfaden vorhanden, Inhalte der Leitfäden nicht gelesen |
| Alternativen | DataForSEO LLM Scraper (ChatGPT), Peec/Otterly |
| Status | Key/Vertrag fehlt |

### 2.2 Google Gemini API mit Grounding with Google Search
| Feld | Inhalt |
|---|---|
| Produkt | Gemini Developer API, Tool `google_search`; Preise unter https://aistudio.google.com/docs/pricing (Weiterleitung von ai.google.dev) |
| Doku | https://aistudio.google.com/docs/google-search |
| Funktion | Antwort mit `url_citation`-Annotationen und `search_suggestions` (HTML-Schnipsel); Suchanfragen im Response; "funktioniert in allen verfügbaren Sprachen" |
| Preis (verifiziert) | Gemini 3 und neuer: **5.000 kostenlose Suchanfragen/Monat (modellübergreifend geteilt), danach $14 je 1.000 Suchanfragen**; Tagesobergrenze 1.500 RPD je Projekt (Vertex AI: Standardquote 1.000.000/Tag). Abgerechnet wird **jede einzelne Suchanfrage**, auch mehrere je Prompt. Abgerufener Kontext wird **nicht** als Input-Token berechnet. Kostenlose Stufe der Modelle: Grounding "not available" auf Gemini-3.8-Flash-Free-Tier, nur in bezahlter Stufe. Modell `gemini-3.8-flash`: **$0,75 Input / $3,75 Output je 1 Mio.** bis 31.12.2026, **ab 01.01.2027 $1,50 / $7,50**. Alte 2.5-Modelle: $35 je 1.000 "grounded prompts"; `gemini-2.5-flash` ist deprecated und wird ab 01.12.2026 auf `gemini-3.5-flash-lite` geroutet |
| DACH | Sprachen ja; Ortsparameter für Grounding: auf gelesener Seite **nicht dokumentiert** (`nicht verifiziert`). Region nur über Prompt/Sprache steuerbar |
| Messmethode | API-Nutzung bestimmungsgemäß. Anzeigepflichten für Search Suggestions stehen laut Seite in den Terms, nicht gelesen: **vor Anzeige der Suggestions in der UI prüfen** |
| Datenschutz | Bezahlstufe: Daten werden laut Preisseite nicht zur Produktverbesserung genutzt; Free-Tier: ja. Datenstandort: nicht verifiziert |
| Alternativen | DataForSEO LLM Scraper (Gemini), Vertex AI |
| Status | Key/Vertrag fehlt (Abrechnungskonto nötig, da Grounding nur in Bezahlstufe) |

### 2.3 Anthropic Claude API: Web Search Tool
| Feld | Inhalt |
|---|---|
| Produkt | Messages API, Tool `web_search_20250305` / `web_search_20260209` / `web_search_20260318` (Versionen laut Doku) |
| Doku | https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool · Preise https://platform.claude.com/docs/en/about-claude/pricing |
| Funktion | Zitate als `web_search_result_location` (URL, Titel, bis 150 Zeichen `cited_text`); `max_uses`, Domain-Filter (allow oder block, nicht beides), `user_location` (type `approximate`, city/region/country ISO-2/timezone); Fehler werden als HTTP 200 mit Fehlercode geliefert (z. B. `too_many_requests`, `max_uses_exceeded`) |
| Preis (verifiziert) | **$10 je 1.000 Suchen** plus Standard-Tokens; fehlgeschlagene Suchen nicht berechnet. Tokenpreise je 1 Mio.: Sonnet 5.5 **$2 / $10**; Haiku 5.5 **$0,10 / $0,50** (Prompts bis 100k) ; Opus 5.5 $4 / $20. Batch API -50 % (Websuche gleicher Preis, aber Drosselung). US-only-Inferenz +10 % |
| Limits | Websuche-Rate-Limit je Organisation in der Console einsehbar |
| DACH | `user_location.country` dokumentiert |
| Messmethode | API bestimmungsgemäß |
| Datenschutz | Zero Data Retention: eligible (ohne Dynamic Filtering); HIPAA: eligible |
| Alternativen | DataForSEO LLM Responses (Claude) |
| Status | Key/Vertrag fehlt |

### 2.4 Perplexity
| Feld | Inhalt |
|---|---|
| Produkt | **Wichtig: Sonar Chat Completions wurde am 27.09.2026 eingestellt** (offizielle Migrationsseite); Nachfolger Agent API (`/v1/agent`, Modell `perplexity/sonar` wählbar) und Search API |
| Doku | https://docs.perplexity.ai/docs/agent-api/migrate-from-sonar · Preise https://docs.perplexity.ai/docs/getting-started/pricing · Modelle https://docs.perplexity.ai/docs/agent-api/models |
| Funktion | Agent API mit Tool `web_search` (Antwort in `output_text`, Quellen/Zitate); Search API liefert rangierte Web-Ergebnisse ohne generierte Antwort |
| Preis (verifiziert) | Modell `perplexity/sonar`: **$0,25 Input / $2,50 Output je 1 Mio.**; Tool `web_search` **$0,0025 je Aufruf** ($2,50/1.000), Fast Search $0,001; Search API **$5 je 1.000 Requests** (Fast $1) |
| Limits | Rate Limits: eigene Seite, nicht gelesen |
| DACH | nicht verifiziert |
| Messmethode | API bestimmungsgemäß |
| Alternativen | DataForSEO LLM Responses (Perplexity Live) |
| Status | Key/Vertrag fehlt. Alte Sonar-Annahmen im Code/Plan **ersetzen** (die Dokumentation ist uneins, wie weit Sonar-Aufrufe "umformuliert" weiterlaufen) |

### 2.5 Google AI Overviews / AI Mode
- **Keine offizielle API** laut Google-Seite zu KI-Funktionen (die Seite nennt keine); Search Console zeigt Auftritte nur eingerechnet im Web-Report. Quelle: https://developers.google.com/search/docs/appearance/ai-features
- Messweg über Dritte: DataForSEO Organic SERP (`ai_overview`-Items, `load_async_ai_overview` +$0,002) und AI Mode SERP ($0,0012 bis $0,004). Wenn keine KI-Antwort ausgelöst wird: `no_ai_answer` (Master §5.4). DACH-Abdeckung: `nicht verifiziert`.
- Status: Key/Vertrag fehlt (über DataForSEO).

### 2.6 Microsoft Copilot
- Keine Copilot-API für Fremdmessung gefunden. Bing Search APIs wurden am 11.08.2025 abgeschaltet; Nachfolger "Grounding with Bing Search" in Azure AI Agents (Preis laut Sekundärquellen widersprüchlich $35 vs. $14 je 1.000: `nicht verifiziert`). Weder Copilot noch Bing-Chat-Messung als Oberfläche verfügbar.
- Status: `nicht verifiziert` (Oberfläche als "nicht verfügbar" kennzeichnen).

### 2.7 Lizenzierte GEO-Messdienste
| Dienst | Befund | Status |
|---|---|---|
| Peec AI | Customer API v1 (Beta) dokumentiert: Projekte, Marken, Prompts, Chats, Tags, Topics, Reports; Auth `x-api-key`; Zugang je nach Seite Pro/Advanced/Enterprise oder nur Enterprise (widersprüchlich); Preise nicht gelesen. https://docs.peec.ai/api/introduction | Key/Vertrag fehlt; Preis `nicht verifiziert` |
| Otterly.AI | API laut Wettbewerberseite vorhanden, eigene Doku nicht gefunden | `nicht verifiziert` |
| Profound | Eigene Angabe: erfasst Antworten aus der Consumer-Oberfläche; API-Doku nicht gefunden | `nicht verifiziert` |
| Ahrefs Brand Radar | Tools im Ahrefs-MCP sichtbar (Mentions, Citations, SoV, Prompts); API-Doku und Plan nicht gelesen | `nicht verifiziert` |
| Semrush AI-Tracking | MCP-Tool `aio_prompt_tracking` sichtbar; API-Doku nicht gelesen | `nicht verifiziert` |
| DataForSEO LLM Scraper/Mentions | Scraper für ChatGPT und Gemini mit Quellen/Zitaten ($0,0012 bis $0,004 je Seite), LLM Mentions live | Key/Vertrag fehlt |

---

## 3. Stripe

Basis: https://docs.stripe.com/ (abgerufen 27.11.2026). API-Version: zum Implementierungszeitpunkt aus dem SDK festlegen; die Doku nennt flexiblen Abrechnungsmodus ab API `2025-06-30.basil`.

| Thema | Befund (verifiziert) |
|---|---|
| Checkout Einmalkauf | `mode=payment` |
| Checkout gemischt | Doku "Abo-Integration mit Checkout": in `mode=subscription` kann zusätzlich zu den wiederkehrenden Preisen ein **einmaliger Preis (z. B. Einrichtungsgebühr)** übergeben werden (Preis-ID mitgeben). Details/Grenzen (Zahlarten, Rabatte) nicht gelesen. Alternative bleibt: zwei getrennte Zahlungen |
| Feste Laufzeit | Subscription Schedules: Phasen plus `end_behavior` (`cancel` kündigt nach der letzten Phase, `release` löst das Abo aus dem Plan). Ein Schedule kann 12 Monate laufen und dann freigegeben werden. **Ob Checkout direkt einen Schedule anlegt, ist nicht verifiziert**; üblicher Weg: Checkout-Abo, danach Schedule serverseitig daraus erzeugen (nicht bestätigt) |
| Kundenportal | Kunden können Zahlungsmethoden, Rechnungen, Steuer-IDs ändern, Abos pausieren und kündigen (sofort oder zum Periodenende). **Achtung:** "Kunden können Abos nicht ändern oder kündigen, wenn ein Update per Subscription Schedule geplant ist". Für die 36-Monats-Bindung heißt das: Kündigungs-/Änderungsverhalten im Portal mit Testmode prüfen, bevor Vertragsmodell festgelegt wird (Master §10.2: keine versteckte Kündigungsblockade) |
| Webhooks | Zu verarbeiten: `checkout.session.completed`, `invoice.paid` (Zugriff erst, wenn Abo `active`), `invoice.payment_failed`, `invoice.payment_action_required`, `invoice.finalization_failed`, `customer.subscription.created/updated/deleted/paused/resumed/trial_will_end`, `subscription_schedule.created/updated/completed/expiring/released/canceled/aborted`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`, `customer.updated`, `entitlements.active_entitlement_summary.updated`. Retries im Live-Modus bis 3 Tage mit exponentiellem Backoff. `invoice.created`-Antwort steuert Finalisierung (Verzögerung bis 72 h bei Nichtantwort) |
| Stripe Tax | **Tax Basic** nutzungsbasiert: **0,5 % je Transaktion** (ohne Code über Billing/Checkout/Invoicing/Payment Links) oder **API €0,45 je Transaktion** (10 Berechnungsaufrufe inklusive, weitere €0,04). **Tax Complete** €80/400/930/1.400 pro Monat. Registrierungsgebühren nicht genannt. USt-ID-Prüfung und Reverse Charge unterstützt. Steuer wird nur in Gebieten mit aktiver Registrierung berechnet |
| Gebühren (stripe.com/de/pricing) | EWR-Standardkarten **1,5 % + €0,25**; SEPA-Lastschrift **€0,35**; Billing **0,7 %** des Volumens (Pay-as-you-go); Invoicing 0,4 % je bezahlter Rechnung (Starter) |
| Status | Key/Vertrag fehlt (Konto, Testmode-Keys, Webhook-Secret). Rechtsprüfung 36-Monats-Laufzeit vor Produktivbetrieb (Master §10.1, §309 BGB) |

---

## 4. Crawler-Regeln für den GEO-Audit (Plattformmatrix, getrennt nach Zweck)

| Anbieter | User-Agent / Token | Zweck (laut offizieller Doku) | Wirkung robots.txt | Quelle |
|---|---|---|---|---|
| OpenAI | `OAI-SearchBot` | Anzeige in ChatGPT-Suchfunktionen; wer ihn sperrt, erscheint nicht in ChatGPT-Suchantworten, evtl. als Navigationslink | wird beachtet; Anpassung dauert ca. 24 h | https://developers.openai.com/api/docs/bots |
| OpenAI | `GPTBot` | Training generativer Modelle | Sperre = nicht fürs Training | dito |
| OpenAI | `ChatGPT-User` | nutzergesteuerte Abrufe in ChatGPT/Custom GPTs, kein automatisches Crawlen, **robots.txt gilt ggf. nicht**; nicht für Search-Inklusion | nicht maßgeblich für Suche | dito |
| OpenAI | `OAI-AdsBot` | Prüfung von ChatGPT-Anzeigen-Landingpages, nicht fürs Training | | dito |
| Google | `Googlebot` | Suchindex; Regeln wirken auch auf Discover, Bilder, Video, News; **robots für Googlebot ist die Steuerung für AI Overviews/AI Mode** (Crawling muss erlaubt sein) | | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers , https://developers.google.com/search/docs/appearance/ai-features |
| Google | `Google-Extended` | reines robots.txt-Token (kein eigener Crawler): steuert Nutzung für Gemini-Training, Gemini Apps, Vertex AI und Grounding; **beeinflusst weder Suche noch Ranking** | | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers |
| Anthropic | `ClaudeBot` | Training | Sperre = aus Trainingsdaten ausgeschlossen; Crawl-delay unterstützt | https://privacy.claude.com/en/articles/8896518 |
| Anthropic | `Claude-SearchBot` | Indexierung für Suchqualität | Sperre kann Sichtbarkeit in Claude-Suchantworten mindern | dito |
| Anthropic | `Claude-User` | nutzergesteuerte Abrufe | Sperre verhindert Abruf bei Nutzerfragen | dito |
| Anthropic | IP-Liste https://claude.com/crawling/bots.json; seit 30.10.2026 zusätzlich allgemeines "no AI training"-Signal (IETF-AIPREF-Entwurf), spezifische ClaudeBot-Regel hat Vorrang | | | dito |
| Perplexity | `PerplexityBot` | Anzeige/Verlinkung in Perplexity-Suche; **nicht fürs Training** | wird beachtet | https://docs.perplexity.ai/docs/resources/perplexity-crawlers |
| Perplexity | `Perplexity-User` | nutzerinitiierte Abrufe; **ignoriert robots.txt in der Regel** | | dito |
| Microsoft/Bing | `bingbot` | **nicht verifiziert** (Bing-Hilfeseite war nicht lesbar; Hinweis: Copilot/AI-Antworten und Bing-Index in dieser Recherche nicht belegt) | | Bing Webmaster Help (nicht gelesen) |

Audit-Regeln: Such-/Retrieval-Bots und Trainings-Bots getrennt darstellen; WAF/CDN-Regeln gegen die veröffentlichten IP-Bereiche prüfen (OpenAI: `searchbot.json`, `gptbot.json`, `chatgpt-user.json`; Perplexity: `perplexitybot.json`, `perplexity-user.json`); "erlaubt" garantiert keine Aufnahme. Kein Trainings-Crawler-Zwang.

---

## 5. Kostenmodell GEO-Baseline

**Mengengerüst:** 48 unbranded + 12 branded = 60 Prompts. Voll: 60 x 3 Wiederholungen = **180 Läufe je Plattform**. Startmodus: 12 Prompts x 2 = **24 Läufe je Plattform**. Plattformen: ChatGPT (OpenAI Websuche), Gemini (Grounding), Claude (Websuche), Perplexity (Agent API).

**Annahmen (nicht verifiziert, bewusst vorsichtig; vor Freigabe mit Pilotlauf messen):**
- A1: pro Antwort 2 Websuchen (Claude-Doku: Einzelfragen oft 1-3 Suchen).
- A2: 12.000 Input-Token (Prompt, Tooldefinition, Such-Inhalte) und 1.000 Output-Token je Antwort für ChatGPT, Claude, Perplexity.
- A3: Gemini: Such-Kontext wird nicht als Input berechnet (Preisseite), daher 2.000 Input / 1.500 Output (inkl. Thinking).
- A4: Modelle: ChatGPT `gpt-6.2-sol` ($2/$10), Gemini `gemini-3.8-flash` (Preise bis 31.12.2026: $0,75/$3,75), Claude Sonnet 5.5 ($2/$10), Perplexity `perplexity/sonar` ($0,25/$2,50). Das gewählte Modell entspricht nicht notwendig der Consumer-Oberfläche.
- A5: Judge (LLM-Bewertung der Antworten): 3.000 Input / 500 Output je Antwort, Claude Haiku 5.5 ($0,10/$0,50); mit Sonnet 5.5 als Judge steigt der Wert (siehe Tabelle).
- A6: Wechselkurs EUR = USD x 0,86 ist eine **Annahme**, nicht verifiziert.
- A7: Keine Kosten für Parsing, Speicher, Retries bei Fehlern; Fehlerläufe teils nicht berechnet (Claude: fehlgeschlagene Suchen nicht berechnet).

**Kosten je Antwort (USD):**

| Plattform | Token | Suche | Gesamt/Antwort |
|---|---|---|---|
| ChatGPT | 0,024 + 0,010 = 0,034 | 2 x $0,01 = 0,020 | **0,054** |
| Gemini (nach Freikontingent) | 0,0015 + 0,0056 = 0,0071 | 2 x $0,014 = 0,028 | **0,0351** (ab 01.01.2027 Token x2: 0,0423) |
| Claude Sonnet 5.5 | 0,034 | 2 x $0,01 = 0,020 | **0,054** (Haiku 5.5: 0,0217) |
| Perplexity (Agent API, sonar) | 0,003 + 0,0025 = 0,0055 | 2 x $0,0025 = 0,005 | **0,0105** |

**Projekt-Baseline (USD):**

| Szenario | ChatGPT | Gemini | Claude | Perplexity | Summe 4 Plattformen | + Judge (Haiku) | Gesamt USD | ca. EUR (A6) |
|---|---|---|---|---|---|---|---|---|
| **Voll** 180 Läufe/Plattform | 9,72 | 6,32 | 9,72 | 1,89 | 27,65 | + 0,40 | **ca. 28,05** | ca. 24,1 |
| Voll, Gemini im Gratiskontingent (360 Suchen < 5.000/Monat) | 9,72 | 1,28 | 9,72 | 1,89 | 22,61 | + 0,40 | ca. 23,0 | ca. 19,8 |
| **Startmodus** 24 Läufe/Plattform | 1,30 | 0,84 | 1,30 | 0,25 | 3,69 | + 0,05 | **ca. 3,74** | ca. 3,2 |
| Nur ChatGPT, voll | 9,72 | | | | 9,72 | + 0,10 | ca. 9,82 | ca. 8,4 |
| Nur ChatGPT, Startmodus | 1,30 | | | | 1,30 | + 0,01 | ca. 1,31 | ca. 1,1 |

Sensitivität: Mit Sonnet 5.5 als Judge +$7,92 (voll) bzw. +$1,06 (Start). Bei doppeltem Such- und Tokenvolumen (4 Suchen, 24.000 Input) steigen ChatGPT/Claude auf ca. $0,098 je Antwort, die Vollkosten über vier Plattformen auf grob das 1,7- bis 1,8-fache. Claude mit Haiku 5.5 statt Sonnet spart voll rund $5,8 (3,91 statt 9,72).

**Wiederkehrend (Orientierung, gleiche Annahmen):** wöchentlicher stabiler Kern von 12 Prompts x 1 Lauf x 4 Plattformen = 48 Antworten, ca. $2 pro Woche bei Sonnet/gpt-6.2-sol (48 x ca. 0,038 im Mittel der vier Plattformen) - als Kalkulationsgrundlage für das Growth-Paket, vor Preisfestlegung mit Pilotdaten ersetzen (Master §12.4).

**SEO-Datenkosten (DataForSEO, grobe Orientierung, Annahme: 200 Keywords, 8 Domains):** 200 Live-SERPs x $0,002 = $0,40; mit AI-Overview-Nachladen x $0,004 = $0,80; Backlinks je Domain Summary + 1.000 Referring Domains ca. $0,024 + $0,024 + $0,036 = rund $0,09, für 8 Domains ca. $0,7 (Startpreise, Detailpreise Backlinks nicht verifiziert). Summe im niedrigen einstelligen Dollarbereich je Projekt-Baseline. Kostenwerte sind Annahmen auf Basis der Startpreise.

---

## 6. Empfohlene Startkonfiguration

**GEO-Oberfläche zuerst (Phase 3): ChatGPT-Websuche über die OpenAI Responses API.**
Begründung:
1. Einzige der vier Oberflächen, bei der alles für unseren Messvertrag **dokumentiert** ist: Länderparameter (`user_location.country` = DE/AT/CH), strukturierte `url_citation`-Annotationen plus vollständige `sources`-Liste, Domain-Filter, stateless Aufrufe.
2. Kosten sind vertretbar: ca. $9,8 pro voller Baseline, ca. $1,3 im Startmodus (Annahmen siehe oben).
3. Der Master nennt ChatGPT als erste Plattform (§5.4); Marktanteil in DACH wurde in dieser Recherche **nicht belegt**, ist also keine Begründung.

**Zweite Oberfläche (Phase 3b, billig nachziehen): Gemini Grounding.** Die 5.000 Gratissuchen pro Monat decken eine Baseline (360 Suchen) komplett ab. Einschränkung: Orts-/Ländersteuerung für Grounding nicht dokumentiert, Search-Suggestion-Anzeigepflicht aus den Terms prüfen. Perplexity ist am billigsten (ca. $1,9 voll), aber API-Umstellung (Sonar eingestellt) und DACH-Relevanz nicht belegt: später. Claude: als Ergänzung, nicht als Erstoberfläche. Copilot und Google AI Overviews als Oberfläche **nicht verfügbar** (AI Overviews nur über DataForSEO, dann kostenpflichtig).

**SEO-Datenquelle zuerst (Phase 2): DataForSEO** (SERP inkl. `ai_overview`, Keywords Data, Backlinks) **plus** kostenlose Google-Quellen (PSI, CrUX, Search Console für die eigene Domain).
Begründung: Pay-as-you-go ohne Abo ($50 Top-up) passt zu schwankenden Projektmengen; ein Vertrag deckt SERP, AI-Overview, AI-Mode, Keywords und Backlinks ab; Preise pro Aufruf sind veröffentlicht und erlauben Budgetvorschau (Master §1). Semrush und Ahrefs verlangen Abos plus Einheiten bzw. Enterprise-Hürden, bei Ahrefs 60 Requests/Minute und mindestens 50 Einheiten je Request; beide erst bei Bedarf. **Pflichtprüfung vor Aktivierung:** DACH-Orts- und Sprachcodes im DataForSEO-Locations-Endpunkt (Positivkontrolle), Datenschutzprüfung der Drittlandübermittlungen (DPA, Unterauftragsverarbeiter).

**Was Dennis besorgen muss** (Keys/Verträge, nach Priorität):
1. OpenAI API-Key mit Abrechnung (Responses API, web_search aktiv).
2. DataForSEO-Konto, $50 Top-up, API-Login, DPA unterschreiben/prüfen.
3. Google Cloud: API-Key für PSI und CrUX; OAuth-Client für Search Console (Consent-Screen, Scopes `webmasters.readonly`/`webmasters`, ggf. Google-Verifizierung).
4. Stripe-Konto mit Testmode-Keys, Webhook-Secret; Stripe Tax Entscheidung (0,5 % ohne Code oder API-Variante).
5. Gemini-API-Key mit aktivierter Abrechnung (Grounding nur bezahlt) - Phase 3b.
6. Optional später: Anthropic-API-Key, Perplexity-API-Key (Agent API), Bing-Webmaster-API-Key, Semrush/Ahrefs-Abo nur bei Bedarf.
7. Rechtsprüfung: 36-Monats-B2B-Vertrag, Verbraucherausschluss (§309 BGB), Terms der LLM-Anbieter für Ausgaben-Nutzung.

**Nicht verifiziert / offene Punkte:** DataForSEO-DACH-Codes; Google-Grounding-Ortsparameter; Bing-Crawler-Regeln; PSI-/CrUX-/Bing-Webmaster-Quoten; Semrush-Einheitenpreise; Ahrefs-API-Plan und -preise; Peec/Otterly/Profound-Preise und -Zugang; Copilot/Bing-Grounding-Preis; Checkout-Direkt-Schedule bei Stripe; ToS-Wortlaut aller LLM-Anbieter.
