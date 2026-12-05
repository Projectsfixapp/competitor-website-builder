#!/usr/bin/env bash
# cwb-motor Worker (laeuft als root). Baut Jobs nacheinander und entscheidet ueber die Freigabe.
#
# Vertrauensgrenze (OCR-Review 05.12.2026):
# - Bau-Agent, Pruefer und Art Director laufen als "node" (uid 1000) und sehen das Secret nicht.
# - Nach jedem Lauf werden ALLE node-Prozesse beendet, bevor root etwas liest.
# - Geprueft wird eine eingefrorene Kopie von dist unter /urteil/<job>/dist (root, fuer node nur lesbar).
# - Nur root schreibt /urteil/<job>/urteil.json (HMAC-signiert). Die App vertraut nur diesem Ordner.
# - Jobs ohne gueltige App-Signatur werden nie gebaut; fremde Jobs sind fuer node gesperrt (root, 0700).
set -uo pipefail
ZEIT=${MOTOR_ZEITLIMIT:-14400}        # Sekunden je Bau-Runde
RUNDEN=${MOTOR_NACHBESSERN:-2}        # Nachbesser-Runden, wenn das Prueftor durchfaellt
URTEIL=/urteil
BWA=/tmp/bwa-pruefung
log() { echo "[$(date -u +%FT%TZ)] $*"; }

[ "$(id -u)" = 0 ] || { log "Worker muss als root laufen"; exit 1; }
[ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ] || { log "kein Token"; exit 1; }
S=${MOTOR_FREIGABE_SECRET:-}; [ "${#S}" -ge 32 ] || { log "MOTOR_FREIGABE_SECRET fehlt/zu kurz"; exit 1; }
chown root:root /jobs "$URTEIL" && chmod 755 /jobs "$URTEIL"

als_node() { runuser -u node -- env -u MOTOR_FREIGABE_SECRET HOME=/home/node "$@"; }
aufraeumen() { pkill -9 -u node 2>/dev/null; sleep 2; pkill -9 -u node 2>/dev/null; true; }
signatur() { node -e 'process.stdout.write(require("crypto").createHmac("sha256",process.env.MOTOR_FREIGABE_SECRET).update(process.argv[1]).digest("hex"))' "$1"; }
# Links des Agenten zuerst loeschen (root folgt sonst beim Schreiben/chown einem untergeschobenen Link); chown -h nie ins Ziel.
sperren() { find "$1" -mindepth 1 -type l -delete; chown -hR root:root "$1"; chmod 700 "$1"; }
oeffnen() { chown -hR node:node "$1"; chmod 700 "$1"; }
status() { echo "$2" > "$1/status"; }

urteil_schreiben() { # $1 job-dir, $2 fertig|fehler
  local j; j=$(basename "$1")
  mkdir -p "$URTEIL/$j"
  jq -n --arg job "$j" --arg e "$2" --arg s "$(signatur "$j")" --arg z "$(date -u +%FT%TZ)" \
    '{job:$job, ergebnis:$e, signatur:$s, zeit:$z}' > "$URTEIL/$j/urteil.json.tmp" \
    && mv "$URTEIL/$j/urteil.json.tmp" "$URTEIL/$j/urteil.json"
  chown -hR root:root "$URTEIL/$j"; chmod -R a+rX,go-w "$URTEIL/$j"
}

# Referenz-Screenshots BWA einmal je Containerstart (fuer den Art Director)
if [ ! -d "$BWA/ad" ]; then
  rm -rf /tmp/bwa "$BWA"; cp -r /referenz/bwa-heckmann-web /tmp/bwa; mkdir -p "$BWA"; chown -hR node:node /tmp/bwa "$BWA"
  als_node bash -c "cd /tmp/bwa && python3 build.py >/tmp/bwa-build.log 2>&1 && node /motor/pruefer.mjs /tmp/bwa/dist $BWA >/tmp/bwa-pruefer.log 2>&1" \
    || log "BWA-Referenz unvollstaendig (siehe /tmp/bwa-*.log)"
  aufraeumen; find /tmp/bwa "$BWA" -type l -delete; chown -hR root:root /tmp/bwa "$BWA"; chmod -R a+rX,go-w /tmp/bwa "$BWA"
fi

# Nach Neustart: abgebrochene Laeufe einmal wiederholen, beim zweiten Mal aufgeben
for d in /jobs/*/; do
  d=${d%/}; [ "$(cat "$d/status" 2>/dev/null)" = "laeuft" ] || continue
  if [ -f "$d/.wiederholt" ]; then status "$d" fehler; urteil_schreiben "$d" fehler; log "$(basename "$d"): zweimal abgebrochen -> fehler"
  else touch "$d/.wiederholt"; status "$d" wartet; log "$(basename "$d"): nach Neustart wieder in die Warteschlange"; fi
done

claude_bau() { # $1 dir, $2 prompt, $3 logname
  oeffnen "$1"
  als_node bash -c 'cd "$1/projekt" && timeout --kill-after=60 "$2" claude -p "$3" --dangerously-skip-permissions --model opus --max-turns 600 --output-format stream-json --verbose' _ "$1" "$ZEIT" "$2" >>"$1/$3" 2>&1
  local rc=$?
  aufraeumen; sperren "$1"
  return $rc
}

pruefen() { # $1 job-dir -> 0 = bestanden. Schreibt /urteil/<job>/tor.json
  local d=$1 j u p a marke prc
  j=$(basename "$d"); u="$URTEIL/$j"; p="/tmp/pruef-$j"; a="/tmp/ad-$j"
  aufraeumen
  rm -rf "$u" "$p" "$a"; mkdir -p "$u" "$p" "$a"
  local dist="$d/projekt/dist" grund=""
  if [ -L "$d/projekt" ] || [ -L "$dist" ] || [ ! -f "$dist/index.html" ]; then grund="dist fehlt oder ist ein Link"
  elif [ "$(find "$dist" | wc -l)" -gt 4000 ]; then grund="zu viele Dateien"
  elif [ "$(du -sb "$dist" | cut -f1)" -gt 209715200 ]; then grund="dist groesser als 200 MB"; fi
  if [ -z "$grund" ]; then
    cp -a "$dist" "$u/dist" && find "$u/dist" ! -type f ! -type d -delete
    chown -hR root:root "$u"; chmod -R a+rX,go-w "$u"
    marke=$(python3 /motor/markenfarbe.py "$d/quellen/css" "$(jq -r '.markenfarbe // empty' "$d/bericht.json" 2>/dev/null)" 2>>"$d/pruefer.log")
    chown node:node "$p"
    als_node node /motor/pruefer.mjs "$u/dist" "$p" "${marke%% *}" >>"$d/pruefer.log" 2>&1; prc=$?
    aufraeumen
    # Pruefergebnis einfrieren, BEVOR der Art Director (node) laeuft
    find "$p" -type l -delete; chown -hR root:root "$p"; chmod -R a+rX,go-w "$p"
    [ -f "$p/pruefer.json" ] && cp "$p/pruefer.json" "$u/pruefer.json"
    chown node:node "$a"
    log "Markenfarbe $j: $marke"
    local ad
    ad=$(sed -e "s#__JOB__#$d#g" -e "s#__PRUEF__#$p#g" -e "s#__ADAUS__#$a#g" -e "s#__BWA__#$BWA#g" /motor/art-director.md)
    chmod 711 "$d"; chmod -R a+rX "$d/quellen" 2>/dev/null   # AD darf Quellen lesen, nicht schreiben
    als_node bash -c 'cd /tmp && timeout 1800 claude -p "$1" --dangerously-skip-permissions --disallowedTools "Bash,Edit,NotebookEdit,WebSearch,WebFetch,Task" --model opus --max-turns 150 --output-format stream-json --verbose' _ "$ad" >>"$d/art-director.log" 2>&1
    aufraeumen; sperren "$d"
  fi
  find "$a" -type l -delete 2>/dev/null
  python3 /motor/urteil.py "$d" "$a" "$u" "${prc:-1}" "$grund" "${marke:-}" >>"$d/pruefer.log" 2>&1
  local ok=$?
  # Befunde fuer eine Nachbesser-Runde in den Job legen (Kopien, root liest nie Links mit)
  mkdir -p "$d/pruefung-urteil"
  for f in tor.json pruefer.json art-director.json; do [ -f "$u/$f" ] && cp "$u/$f" "$d/pruefung-urteil/$f"; done
  [ -d "$p/ad" ] && [ ! -L "$p/ad" ] && rm -rf "$d/pruefung-urteil/ad" && cp -r --no-dereference "$p/ad" "$d/pruefung-urteil/ad"
  log "Prueftor $j: $(jq -c . "$u/tor.json" 2>/dev/null)"
  return $ok
}

while true; do
  for d in /jobs/*/; do
    d=${d%/}; j=$(basename "$d")
    [[ "$j" =~ ^p[0-9]+-[0-9]+$ ]] || continue
    [ -L "$d" ] && continue
    [ "$(cat "$d/status" 2>/dev/null)" = "wartet" ] || continue
    if [ -L "$d/signatur" ] || [ "$(cat "$d/signatur" 2>/dev/null)" != "$(signatur "$j")" ]; then
      sperren "$d"; status "$d" fehler; log "$j: ohne gueltige App-Signatur - verworfen"; continue
    fi
    sperren "$d"; status "$d" laeuft; date -u +%FT%TZ > "$d/start"
    mkdir -p "$d/projekt"
    log "Job $j startet"
    AUFTRAG=$(sed "s#__JOB__#$d#g" /motor/auftrag.md)
    rc=0
    if [ -f "$d/nur-pruefen" ] && [ -f "$d/projekt/dist/index.html" ]; then
      log "nur-pruefen: vorhandenes dist durch das Prueftor"
    else
      claude_bau "$d" "$AUFTRAG" motor.log; rc=$?
    fi
    n=0; ok=false
    while :; do
      if pruefen "$d"; then ok=true; break; fi
      [ "$n" -ge "$RUNDEN" ] && break
      n=$((n+1)); log "Prueftor nicht bestanden, Nachbessern Runde $n"
      claude_bau "$d" "Du bist im selben Kundenauftrag wie zuvor ($d/eingabe.json). Lies /motor/auftrag.md und /motor/QUALITAETSSTANDARD.md erneut. Das Prueftor ist durchgefallen. Lies die Befunde vollstaendig in $d/pruefung-urteil/: tor.json (Gesamturteil), pruefer.json (unabhaengige Messung - jeder Punkt mit bestanden=false ist ein harter Fehler), art-director.json (Urteil des Art Directors mit konkreten Befunden) und die Screenshots in ad/. Behebe ALLES. Liegt eine Note unter 8 oder ist agentur_10k false: die betroffenen Teile neu gestalten, nicht flicken. Danach neu bauen, nach dist kopieren, selbst pruefen, bericht.json neu schreiben." "nachbessern-$n.log"; rc=$?
    done
    date -u +%FT%TZ > "$d/ende"
    if $ok; then status "$d" fertig; urteil_schreiben "$d" fertig; else status "$d" fehler; urteil_schreiben "$d" fehler; fi
    sperren "$d"
    log "Job $j $(cat "$d/status") (rc=$rc, Nachbesserungen=$n)"
  done
  sleep 10
done
