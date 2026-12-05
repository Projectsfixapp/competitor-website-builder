"""
Screenshots der je Stil gebauten Fixture (siehe stylePreviews.ts) -> client/public/style-previews/<id>.webp
plus auto.webp (Mosaik aller Stile fuer "Claude entscheidet").

  python scripts/stylePreviews.py <outDir-von-stylePreviews.ts> [--chrome <pfad>] [--sheet <png>]

Chrome rendert mit --force-prefers-reduced-motion, damit Einblend-Animationen das Bild nicht leeren.
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image

STYLES = ["minimal", "luxury", "glass", "glass-extreme", "magazine", "commerce", "futuristic", "ai-dark", "brutalism"]
PAGE = "elektroinstallation/index.html"
W, H = 480, 300

ap = argparse.ArgumentParser()
ap.add_argument("src")
ap.add_argument("--chrome", default=r"C:\Program Files\Google\Chrome\Application\chrome.exe")
ap.add_argument("--sheet", default=None)
a = ap.parse_args()

src = Path(a.src).resolve()
dest = Path(__file__).resolve().parent.parent / "client" / "public" / "style-previews"
dest.mkdir(parents=True, exist_ok=True)

shots = {}
for s in STYLES:
    page = src / s / PAGE
    if not page.exists():
        sys.exit(f"fehlt: {page}")
    png = src / f"{s}.png"
    subprocess.run(
        [a.chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-prefers-reduced-motion",
         "--window-size=1280,800", f"--screenshot={png}", page.as_uri()],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60,
    )
    img = Image.open(png).convert("RGB").resize((W, H), Image.LANCZOS)
    tmp = dest / f".{s}.webp.tmp"
    img.save(tmp, "WEBP", quality=82, method=6)
    os.replace(tmp, dest / f"{s}.webp")
    shots[s] = img
    print(s, (dest / f"{s}.webp").stat().st_size, "Bytes")

# auto: 3x3-Mosaik aller Stile
mos = Image.new("RGB", (W, H))
cw, ch = W // 3, H // 3
for i, s in enumerate(STYLES):
    mos.paste(shots[s].resize((cw, ch), Image.LANCZOS), ((i % 3) * cw, (i // 3) * ch))
tmp = dest / ".auto.webp.tmp"
mos.save(tmp, "WEBP", quality=82, method=6)
os.replace(tmp, dest / "auto.webp")
print("auto", (dest / "auto.webp").stat().st_size, "Bytes")

if a.sheet:
    sheet = Image.new("RGB", (W * 3, H * 3), "white")
    for i, s in enumerate(STYLES):
        sheet.paste(shots[s], ((i % 3) * W, (i // 3) * H))
    sheet.save(a.sheet)
