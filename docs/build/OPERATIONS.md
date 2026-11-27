# OPERATIONS

## Lokaler Start (gemessen 27.11.2026)
- Server startet ohne DB/Keys: `/api/health` ok, Seite 200; Registrierung scheitert mit „DB not available".
- Für vollen Lauf nötig: MySQL 8 (docker compose), `DATABASE_URL`, `JWT_SECRET`, `ANTHROPIC_API_KEY` oder `GEMINI_API_KEY`, für Uploads die fünf `R2_*`. Werte nie ins Repo.
- Ob der Docker-Daemon hier läuft: nicht geprüft.

## Deploy
- Render-Demo tot: `render.yaml` legt Postgres an, Code ist MySQL (sehr wahrscheinlich Ursache, gegen Render-Doku nicht geprüft). Nicht reparieren, bis Hosting-Ziel entschieden ist (Gate G0, EU-Hosting-Default §2).
- Produktiv-Deploy, DNS, Live-Zahlungen: nur nach ausdrücklicher Freigabe (§0.4).

## Offen (wird in Phase 8 gefüllt)
- Runbooks, RPO/RTO, Restore-Test, Observability-Kennzahlen, Rollback-Anleitung.
