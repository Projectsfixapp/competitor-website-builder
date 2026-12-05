# competitor-website-builder — verbindliche Bauregeln

Gilt fuer jede Sitzung, jeden Subagenten und den Motor. Bei Widerspruch zu anderen Dokumenten gilt diese Datei.

## R1 · Massstab ist BWA Heckmann — darunter wird nicht gebaut

Referenz: S3 `/root/fernzugriff/bwa-heckmann-web` ("die gruene Seite", Dennis 05.12.2026).
Jede Seite, die der Builder fuer einen Kunden, eine Demo oder Dennis erzeugt, muss mindestens dieses
Niveau haben. Gemeint ist das Bauen, nicht erst das Verschicken: eine Seite unter Standard wird gar nicht
erst erzeugt.

Kann der aktuelle Stand das nicht (z. B. nur Compiler-Stile ohne Motor): **nicht bauen**, sondern Dennis
vorher sagen "mit dem heutigen Stand wird das unter BWA-Niveau, weil …" — er entscheidet.

## R2 · Wow-Effekt ist Pflicht

Der Besucher muss beim Oeffnen staunen. Auf BWA-Niveau heisst das mindestens: inszenierter Hero mit
echter Bewegung, Scroll-Story, Uebergaenge zwischen Sektionen, fluessig (mobil 60 fps).
**Zaehlt nicht als Animation:** Einblenden beim Scrollen, Karten kippen/verschieben, Schatten am Header.

## R3 · Die Marke des Kunden wird uebernommen, nicht geraten

- Logo = freigestelltes Original (PNG/SVG mit Transparenz, groesste Fassung). Kein JPG mit weissem Grund,
  nur weil "Logo" im alt-Text steht.
- Markenfarbe der alten Seite — auch wenn sie nur im Logo oder in Bildern steckt, nicht im CSS
  (Weil: Magenta #a12a7c im Logo).
- Kein Foto wird groesser angezeigt als seine echte Aufloesung. Hero/Galerie nur ab ~1200 px Breite;
  lieber kein Foto als ein hochgezogenes Vorschaubild.

## R4 · Vor Baubeginn Anweisungen lesen, Stil und Animation benennen

Vor jedem Lauf lesen: `docs/build/DECISIONS.md`, `docs/build/MOTOR_PLAN.md`, `docs/build/STATUS.md`.
Dann in zwei Saetzen festhalten: welcher Stil, welche Wow-Animation, wie R1–R3 erfuellt werden.

## R5 · Abnahme vor jeder Weitergabe

Screenshots (Desktop + 390 px mobil) neben BWA und neben der alten Kundenseite legen, R1–R3 einzeln
abhaken. Ein Haken offen = Seite ist nicht fertig.

Herkunft: Projekt 12 (Dachdecker Ulrich Weil), 05.12.2026 — Stil "Minimal", nur Reveal/Karten-Animation,
Fotos 176 px auf 1200 px gezogen, JPG-Logo statt freigestelltem PNG, Magenta fehlte. Dennis: "Das ist
nicht der Standard, den ich wollte." Gebaut gegen die Anweisung vom selben Tag (BWA-Standard, Motor).
