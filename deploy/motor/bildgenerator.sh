#!/usr/bin/env bash
# Platzhalter: KI-Bilderzeugung ist im Motor noch nicht freigeschaltet (kein Bilddienst/Key zugewiesen).
# Sobald Dennis einen Dienst freigibt, wird dieses Skript ersetzt. Bis dahin: Vektor-Szenen (SVG).
if [ "${1:-}" = "--verfuegbar" ]; then echo "nein (kein Bilddienst freigeschaltet - Szenen als SVG bauen)"; exit 1; fi
echo "Bilderzeugung nicht verfuegbar. Nutze SVG-Szenen oder hochskalieren." >&2
exit 1
