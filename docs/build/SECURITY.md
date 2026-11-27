# SECURITY

Grundlage: MASTER_BUILD_ORDER §13. Befunde mit Belegen in `CURRENT_STATE.md`.

## Bedrohungsmodell (Kurzfassung)
| Fläche | Risiko | Gegenmaßnahme | Status |
|---|---|---|---|
| URL-Eingaben | SSRF, DNS-Rebinding, metadata endpoints | `server/_core/ssrf.ts` (24 Tests); IP-Prüfung je Redirect-Hop | vorhanden, für Crawl-Worker erweitern |
| Uploads | Dateityp, SVG/HTML-Injection, EXIF/PII | Typ-/Größenprüfung, SVG sanitizen oder ablehnen, EXIF entfernen | offen |
| Gescrapte Inhalte | Prompt-Injection in Analyse/Generierung | Inhalte als Daten markieren, Ausgabe nur JSON-Schema, nie als Befehl | offen |
| KI-generierter Code | Ausführung im Build | Content-Modell + deterministischer Compiler (D-005), isolierte Build-Worker | offen |
| Preview | XSS, Cross-Origin, Cookie-Zugriff | eigene Origin, sandboxed iframe, CSP, postMessage-Protokoll | offen |
| Checkout | Preis-/Entitlement-Manipulation, Webhook-Replay | serverseitige Preis-IDs, Signatur mit Raw Body, event.id-Dedup | offen |
| Mandanten | Tenant-Leaks | scoped Daten-Layer, Zwei-Mandanten-E2E | offen |
| Auth | **R-08:** Registrierung mit `OWNER_EMAIL` vor dem Owner = Admin (keine Verifikation) | E-Mail-Verifikation, Owner nur per Seed/CLI | offen, Ticket Phase 1 |

## Regeln
- Secrets nur serverseitig, nie in generierten Kundenseiten oder Exports.
- LLM-Ausgaben nie als Shell-Befehl.
- Vor Livegang: Skill `security-audit` (Full-Audit) auf Schnappschuss, Validatoren auf Server 2.
