# Claude-Code-Motor (Plan, Stand 05.12.2026)

Auftrag Dennis 05.12.: Der Builder liefert nicht die Qualität, die Claude Code mit Dennis' Stack von Hand
liefert. Mindeststandard = BWA Heckmann (Skill `website-meisterwerk`, `references/messlatte.md`).
Der Builder soll den kompletten Claude-Code-Werkzeugkasten nutzen. Läuft auf Server 3.

## Warum der Abstand nicht per Prompt zu schließen ist
- Heute: 2 API-Aufrufe → `SiteModel` → deterministischer Compiler (Kern ca. 1 €, Voll ca. 4,50 €).
- BWA Heckmann: Claude Code mit Skill, 3 Text-Agenten parallel, Logo-Freistellung mit Prüftafel,
  Higgsfield-Bilder (Vorher/Während/Nachher), Build + Messung (`shot.js`, `kontrast.js`, `clickcal.js`),
  34 Inhaltsdateien / 46.774 Wörter, Bau über rund einen Arbeitstag (Dateizeiten 02./03.12.).

## Stand Werkzeugkasten auf S3 (05.12., gemessen)
- Claude Code 2.1.292 installiert, **nicht angemeldet** (Abo-Login, Entscheidung Dennis 05.12.).
- Skills (558 von 627 übertragen, Rest = tote Symlinks auf S2), 93 Agenten unter `/root/.claude/`.
- BWA-Referenz unter demselben Pfad wie auf S2: `/root/fernzugriff/bwa-heckmann-web`.
- Python: PIL, fontTools, numpy, yaml, markdown (apt). Node 22, playwright-core in `tools/`.
- Gegenprobe: BWA auf S3 frisch gebaut (41/41 Seiten neu), `shot.js` mobil 390×844: 60 fps, 0 lange Bilder, 0 Fehler.
- 🪤 Chromium auf ARM liegt in `chrome-linux-arm64`; `shot.js` sucht `chrome-linux64` → immer
  `CHROME=/root/.cache/ms-playwright/chromium-1248/chrome-linux-arm64/chrome` setzen.
- 🪤 Desktop 1440×900 auf S3: 24 fps / 45 lange Bilder, gleiche Seite auf S2: 42 fps / 5. Messumgebung
  (Software-Rendering, ARM, Last), nicht die Seite. Desktop-fps auf S3 ist **kein** verlässliches Gate.

## 🚨 Sicherheitsbefund vor dem Bau (bindet)
Der Motor verarbeitet **fremde Webseiten** (Kunde + Mitbewerber) und gibt sie einem Agenten mit Shell.
Prompt-Injection in einer gescrapten Seite = Befehle auf dem Bauserver. S3 trägt 46 Container
(anna, onos, fachbuch, jarvis-core, gpu-broker …) mit deren Secrets. Deshalb:
1. Claude Code läuft **nie** direkt auf dem Host, sondern in einem eigenen Container `cwb-motor`:
   kein Docker-Socket, kein Host-Netz, nur das Job-Verzeichnis gemountet, read-only Werkzeuge,
   ausgehend nur Anthropic (+ optional Higgsfield), kein Zugriff auf `10.0.0.0/24` und andere Container.
2. Kein `--dangerously-skip-permissions` außerhalb dieses Containers. Werkzeug-Freigabe per `--allowedTools`.
3. Token (`CLAUDE_CODE_OAUTH_TOKEN`) nur als Datei `/opt/bau/cwb/motor.env` (600), nie im Job-Verzeichnis.
4. Gescrapter Text geht als **Daten** (Datei) an den Agenten, nie in den Systemprompt.

## Ablauf
1. App (Analyse wie heute) schreibt Job: `jobs/<id>/eingabe.json` (Fakten, Leistungen, Farben, Logo,
   eigene Fotos aus dem Upload-Speicher, Mitbewerber-Befunde, Umfang Kern/Voll).
   **Seit D-011 (05.12.) zusätzlich:** `kundenwunsch` (Freitext, als Evidenz `ev-briefing` nutzbar) und
   `designstil` (fester Stil oder bei `auto` die Claude-Wahl samt Begründung). Der Motor baut im gewählten
   Stil; die Stil-Ebene `server/site/styles.ts` ist dafür die Referenz (Farbregeln, Liquid-Glass-Annäherung,
   System-Fonts), der Motor darf darüber hinausgehen, aber nicht dagegen.
2. `cwb-motor` holt den nächsten Job (genau einer gleichzeitig, Abo-Limits), startet
   `claude -p` mit Skill `website-meisterwerk` im **Kundenmodus**: keine Rückfragen, keine Mail,
   keine Livegänge, nichts erfinden; Bau → Messung → Nachbessern bis Messlatte oder Zeitlimit.
3. Ergebnis `jobs/<id>/dist/` + `bericht.json` (Messlatte je Punkt, fps, Kontrast, Wortzahlen).
4. App übernimmt `dist/` als Build (Vorschau im Sandbox-iframe, Paywall wie heute).
5. **Rückfall:** Motor scheitert/Zeitlimit → Meisterwerk-Compiler (`bau/meisterwerk-20261203`) liefert.

## Offen, wartet auf Dennis
- **Token:** auf S3 `claude setup-token` ausführen und als `CLAUDE_CODE_OAUTH_TOKEN` in `/opt/bau/cwb/motor.env` (600) ablegen.
- ~~Higgsfield~~ **entschieden 05.12. (Dennis): kein Higgsfield, keine generierten Bilder.** Nur Fotos der alten Kundenwebsite + Kunden-Uploads. Verwandlung/Szenen nur daraus (Bildfolge, Tiefe, Freistellen); nie Wettbewerberfotos. Higgsfield-MCP im Motor-Container nicht verfügbar machen.
- Zeitlimit je Lauf und Anzahl Läufe pro Tag (Abo-Kontingent wird mit Dennis' eigener Arbeit geteilt).

## Abo-Login: Risiko benannt
Dennis hat am 05.12. den Abo-Login statt API-Key gewählt. Benanntes Risiko: Ein Verbraucher-Abo für ein
Produkt, das Dritte bedient, verstößt nach meinem Stand gegen die Bedingungen; nicht gegen den aktuellen
Wortlaut geprüft. Folgen: Kontosperre trifft dann auch Dennis' eigene Claude-Arbeit. Wechsel auf
API-Key = eine Umgebungsvariable, Motor bleibt gleich.
