#!/usr/bin/env bash
# cwb-motor Worker: holt genau einen Job nach dem anderen aus /jobs und laesst Claude Code bauen.
# Job = /jobs/<id>/eingabe.json (+ quellen/). Status in /jobs/<id>/status: wartet|laeuft|fertig|fehler.
set -uo pipefail
ZEIT=${MOTOR_ZEITLIMIT:-5400}        # Sekunden je Bau-Runde
RUNDEN=${MOTOR_NACHBESSERN:-2}       # zusaetzliche Nachbesser-Runden, wenn die Selbstpruefung durchfaellt
log() { echo "[$(date -u +%FT%TZ)] $*"; }

[ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ] || { log "kein Token"; exit 1; }

bestanden() { jq -e '.bestanden == true' "$1/bericht.json" >/dev/null 2>&1; }

runde() { # $1 jobdir, $2 prompt, $3 logname
  ( cd "$1/projekt" && timeout --kill-after=60 "$ZEIT" claude -p "$2" \
      --dangerously-skip-permissions --model opus --max-turns 600 \
      --output-format stream-json --verbose ) >>"$1/$3" 2>&1
  echo $?
}

while true; do
  for d in /jobs/*/; do
    d=${d%/}
    [ -f "$d/eingabe.json" ] || continue
    [ "$(cat "$d/status" 2>/dev/null)" = "wartet" ] || continue
    echo laeuft > "$d/status"; date -u +%FT%TZ > "$d/start"
    mkdir -p "$d/projekt"
    log "Job $(basename "$d") startet"
    AUFTRAG=$(sed "s#__JOB__#$d#g" /motor/auftrag.md)
    rc=$(runde "$d" "$AUFTRAG" motor.log)
    n=0
    while ! bestanden "$d" && [ "$n" -lt "$RUNDEN" ] && [ -d "$d/projekt/dist" ]; do
      n=$((n+1)); log "Selbstpruefung nicht bestanden, Nachbessern Runde $n"
      rc=$(runde "$d" "Du bist im selben Kundenauftrag wie zuvor ($d/eingabe.json, Regeln in /motor/auftrag.md – lies sie erneut). Lies $d/bericht.json. Jeder Punkt mit bestanden=false ist ein Fehler. Behebe ALLE, baue neu, miss neu, sieh dir die Screenshots selbst an und schreibe bericht.json neu. Wenn das Ergebnis insgesamt unter BWA-Niveau liegt: Startseite neu bauen, nicht flicken." "nachbessern-$n.log")
    done
    date -u +%FT%TZ > "$d/ende"
    if bestanden "$d" && [ -f "$d/projekt/dist/index.html" ]; then echo fertig > "$d/status"; else echo fehler > "$d/status"; fi
    log "Job $(basename "$d") $(cat "$d/status") (rc=$rc, Nachbesserungen=$n)"
  done
  sleep 10
done
