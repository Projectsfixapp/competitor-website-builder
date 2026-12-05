#!/usr/bin/env python3
"""Prueftor-Entscheidung (laeuft als root, QUALITAETSSTANDARD Q8).

Aufruf: urteil.py <job-dir> <ad-dir> <urteil-dir> <pruefer-exitcode> <grund> <markenfarbe>
pruefer.json liegt bereits eingefroren in <urteil-dir> (vom Worker vor dem Art Director kopiert). Liest nur
echte Dateien (O_NOFOLLOW), kopiert art-director.json nach <urteil-dir> und entscheidet selbst aus den
Rohwerten. Die Felder "bestanden" von Agent und Art Director werden NICHT uebernommen, sondern nachgerechnet.
Exit 0 = bestanden. Schreibt <urteil-dir>/tor.json.
"""
import json
import os
import sys

NOTEN = ["erster_eindruck", "bildqualitaet", "markentreue", "typografie_raster", "einheit", "animation",
         "inhalt_glaubwuerdigkeit", "mobil"]
MAX = 4 * 1024 * 1024


def lies(pfad):
    """Datei nur lesen, wenn sie eine echte Datei ist (kein Link), max. 4 MB. Sonst None."""
    try:
        fd = os.open(pfad, os.O_RDONLY | os.O_NOFOLLOW)
    except OSError:
        return None
    try:
        st = os.fstat(fd)
        if not (st.st_mode & 0o170000 == 0o100000) or st.st_size > MAX:
            return None
        with os.fdopen(fd, "rb") as f:
            fd = None
            return f.read()
    finally:
        if fd is not None:
            os.close(fd)


def json_von(pfad):
    roh = lies(pfad)
    if roh is None:
        return None
    try:
        return json.loads(roh.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None


def main():
    job, ad_dir, urteil, prc, grund, marke = sys.argv[1:7]
    befunde = []
    if grund:
        befunde.append(f"dist: {grund}")

    roh_p = lies(os.path.join(urteil, "pruefer.json"))
    roh_a = lies(os.path.join(ad_dir, "art-director.json"))
    if roh_a is not None:
        with open(os.path.join(urteil, "art-director.json"), "wb") as f:
            f.write(roh_a)

    # 1. Harte Messung
    p = json_von(os.path.join(urteil, "pruefer.json")) if roh_p is not None else None
    pruefer_ok = False
    if prc != "0":
        befunde.append(f"pruefer.mjs Exitcode {prc}")
    elif not isinstance(p, dict) or not isinstance(p.get("punkte"), list) or not p["punkte"]:
        befunde.append("pruefer.json fehlt oder ungueltig")
    else:
        falsch = [x.get("id") for x in p["punkte"] if not (isinstance(x, dict) and x.get("bestanden") is True)]
        pruefer_ok = not falsch
        if falsch:
            befunde.append("Pruefer: " + ", ".join(map(str, falsch)))

    # 2. Art Director – aus den Noten nachgerechnet
    a = json_von(os.path.join(urteil, "art-director.json")) if roh_a is not None else None
    ad_ok = False
    if not isinstance(a, dict) or not isinstance(a.get("noten"), dict):
        befunde.append("art-director.json fehlt oder ungueltig")
    else:
        n = a["noten"]
        schwach = [k for k in NOTEN if not (isinstance(n.get(k), (int, float)) and not isinstance(n.get(k), bool) and 8 <= n[k] <= 10)]
        ad_ok = not schwach and a.get("agentur_10k") is True and a.get("mindestens_bwa") is True
        if schwach:
            befunde.append("Art Director unter 8: " + ", ".join(f"{k}={n.get(k)}" for k in schwach))
        if a.get("agentur_10k") is not True:
            befunde.append("Art Director: kein 10.000-EUR-Niveau")
        if a.get("mindestens_bwa") is not True:
            befunde.append("Art Director: unter BWA")

    # 3. Selbstpruefung des Bauers (kann nur verschaerfen, nie freigeben)
    b = json_von(os.path.join(job, "bericht.json"))
    selbst_ok = isinstance(b, dict) and b.get("bestanden") is True
    if not selbst_ok:
        befunde.append("Selbstpruefung (bericht.json) nicht bestanden oder fehlt")

    marke_ok = marke.startswith("#")
    if not marke_ok:
        befunde.append("Markenfarbe nicht belegbar")

    bestanden = not grund and pruefer_ok and ad_ok and selbst_ok and marke_ok
    tor = {"bestanden": bestanden, "pruefer": pruefer_ok, "art_director": ad_ok, "selbst": selbst_ok,
           "markenfarbe": marke, "befunde": befunde}
    with open(os.path.join(urteil, "tor.json"), "w", encoding="utf-8") as f:
        json.dump(tor, f, ensure_ascii=False, indent=1)
    print(json.dumps(tor, ensure_ascii=False))
    sys.exit(0 if bestanden else 1)


if __name__ == "__main__":
    main()
