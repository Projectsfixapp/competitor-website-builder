#!/usr/bin/env bash
# cwb-motor Worker: holt genau einen Job nach dem anderen aus /jobs und laesst Claude Code bauen.
# Job = /jobs/<id>/eingabe.json (+ quellen/). Status in /jobs/<id>/status: wartet|laeuft|fertig|fehler.
# Pruefttor (QUALITAETSSTANDARD.md Q8): Selbstpruefung UND unabhaengiger Pruefer UND Art Director.
set -uo pipefail
ZEIT=${MOTOR_ZEITLIMIT:-5400}        # Sekunden je Bau-Runde
RUNDEN=${MOTOR_NACHBESSERN:-2}       # Nachbesser-Runden, wenn das Prueftor durchfaellt
BWA=/tmp/bwa-pruefung
log() { echo "[$(date -u +%FT%TZ)] $*"; }

[ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ] || { log "kein Token"; exit 1; }

# Referenz-Screenshots BWA einmal je Containerstart (fuer den Art Director)
if [ ! -d "$BWA/ad" ]; then
  rm -rf /tmp/bwa && cp -r /referenz/bwa-heckmann-web /tmp/bwa \
    && (cd /tmp/bwa && python3 build.py >/tmp/bwa-build.log 2>&1) \
    && node /motor/pruefer.mjs /tmp/bwa/dist "$BWA" >/tmp/bwa-pruefer.log 2>&1 \
    || log "BWA-Referenz konnte nicht gebaut werden (siehe /tmp/bwa-build.log)"
fi

claude_lauf() { # $1 dir, $2 prompt, $3 logname
  ( cd "$1/projekt" && timeout --kill-after=60 "$ZEIT" claude -p "$2" \
      --dangerously-skip-permissions --model opus --max-turns 600 \
      --output-format stream-json --verbose ) >>"$1/$3" 2>&1
  echo $?
}

pruefen() { # $1 dir -> setzt Gesamturteil in $1/tor.json
  local d=$1 marke
  rm -rf "$d/projekt/pruefung/ad" "$d/art-director.json"
  marke=$(jq -r '.markenfarbe // empty' "$d/bericht.json" 2>/dev/null)
  node /motor/pruefer.mjs "$d/projekt/dist" "$d/projekt/pruefung" "$marke" >>"$d/pruefer.log" 2>&1
  local ad
  ad=$(sed -e "s#__JOB__#$d#g" -e "s#__BWA__#$BWA#g" /motor/art-director.md)
  ( cd /tmp && timeout 1800 claude -p "$ad" --dangerously-skip-permissions --model opus --max-turns 120 \
      --output-format stream-json --verbose ) >>"$d/art-director.log" 2>&1
  jq -n --slurpfile b "$d/bericht.json" --slurpfile p "$d/projekt/pruefung/pruefer.json" --slurpfile a "$d/art-director.json" \
    '{selbst: ($b[0].bestanden == true), pruefer: ($p[0].bestanden == true), art_director: ($a[0].bestanden == true)}
     | .bestanden = (.selbst and .pruefer and .art_director)' >"$d/tor.json" 2>/dev/null \
    || echo '{"bestanden":false,"fehler":"Pruefdateien fehlen oder ungueltig"}' >"$d/tor.json"
  log "Prueftor $(basename "$d"): $(jq -c . "$d/tor.json")"
  jq -e '.bestanden == true' "$d/tor.json" >/dev/null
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
    if [ -f "$d/nur-pruefen" ] && [ -f "$d/projekt/dist/index.html" ]; then
      rc=0; log "nur-pruefen: vorhandenes dist durch das Prueftor"   # Bestandsbau (vor QUALITAETSSTANDARD) nachpruefen
    else
      rc=$(claude_lauf "$d" "$AUFTRAG" motor.log)
    fi
    n=0
    ok=false
    while :; do
      if [ -f "$d/projekt/dist/index.html" ] && pruefen "$d"; then ok=true; break; fi
      [ "$n" -ge "$RUNDEN" ] && break
      n=$((n+1)); log "Prueftor nicht bestanden, Nachbessern Runde $n"
      rc=$(claude_lauf "$d" "Du bist im selben Kundenauftrag wie zuvor ($d/eingabe.json). Lies /motor/auftrag.md und /motor/QUALITAETSSTANDARD.md erneut. Das Prueftor ist durchgefallen: $d/tor.json. Lies die Befunde vollstaendig: $d/bericht.json (deine Selbstpruefung), $d/projekt/pruefung/pruefer.json (unabhaengige Messung – jeder Punkt mit bestanden=false ist ein harter Fehler) und $d/art-director.json (Urteil des Art Directors mit konkreten Befunden). Behebe ALLES. Liegt eine Note unter 8 oder ist agentur_10k false: die betroffenen Teile neu gestalten, nicht flicken. Danach neu bauen, nach dist kopieren, selbst pruefen, bericht.json neu schreiben." "nachbessern-$n.log")
    done
    date -u +%FT%TZ > "$d/ende"
    if $ok; then echo fertig > "$d/status"; else echo fehler > "$d/status"; fi
    log "Job $(basename "$d") $(cat "$d/status") (rc=$rc, Nachbesserungen=$n)"
  done
  sleep 10
done
