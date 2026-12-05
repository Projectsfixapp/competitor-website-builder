#!/usr/bin/env python3
"""Markenfarbe unabhaengig vom Bauer bestimmen (laeuft als root).

Aufruf: markenfarbe.py <css-ordner der alten Seite> [farbe aus bericht.json]
Ausgabe: "#rrggbb <herkunft>" oder leer (dann faellt der Pruefpunkt durch).
Kandidaten = kraeftige Farben (HSV-Saettigung >= 0,35, Helligkeit >= 0,25) aus dem CSS der alten Seite, nach
Haeufigkeit. Die Angabe des Bauers zaehlt nur, wenn sie nahe (Delta E <= 12) an einem der fuenf haeufigsten
Kandidaten liegt – sonst gilt der haeufigste Kandidat. So kann der Bauer keine Farbe "waehlen", die er ohnehin trifft.
"""
import colorsys
import math
import os
import re
import sys
from collections import Counter

HEX = re.compile(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
RGB = re.compile(r"rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})")


def lab(rgb):
    def f(c):
        c /= 255
        return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    r, g, b = map(f, rgb)
    x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047
    y = r * 0.2126 + g * 0.7152 + b * 0.0722
    z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883
    t = lambda v: v ** (1 / 3) if v > 0.008856 else 7.787 * v + 16 / 116  # noqa: E731
    return 116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))


def hex_rgb(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lies_css(ordner):
    texte = []
    if not os.path.isdir(ordner) or os.path.islink(ordner):
        return texte
    for wurzel, _dirs, dateien in os.walk(ordner, followlinks=False):
        for n in dateien:
            p = os.path.join(wurzel, n)
            try:
                fd = os.open(p, os.O_RDONLY | os.O_NOFOLLOW)
            except OSError:
                continue
            with os.fdopen(fd, "rb") as f:
                texte.append(f.read(3 * 1024 * 1024).decode("utf-8", "replace"))
    return texte


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else ""
    vom_bauer = (sys.argv[2] if len(sys.argv) > 2 else "").strip().lower()
    zaehler = Counter()
    for css in lies_css(ordner):
        for m in HEX.finditer(css):
            zaehler[hex_rgb(m.group(1))] += 1
        for m in RGB.finditer(css):
            rgb = tuple(min(255, int(v)) for v in m.groups())
            zaehler[rgb] += 1
    kraeftig = []
    for rgb, n in zaehler.most_common():
        _h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in rgb))
        if s >= 0.35 and v >= 0.25:
            kraeftig.append(rgb)
    top = kraeftig[:5]
    if re.fullmatch(r"#[0-9a-f]{6}", vom_bauer):
        b = lab(hex_rgb(vom_bauer))
        if any(math.dist(b, lab(k)) <= 12 for k in top):
            print(f"{vom_bauer} bauer-bestaetigt")
            return
        if not top:
            print(f"{vom_bauer} bauer-unbelegt(kein-css)")
            return
    if top:
        print("#%02x%02x%02x alte-seite-css" % top[0])


if __name__ == "__main__":
    main()
