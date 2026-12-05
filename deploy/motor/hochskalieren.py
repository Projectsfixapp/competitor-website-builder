#!/usr/bin/env python3
"""KI-Hochskalierung offline (Real-ESRGAN realesr-general-x4v3, BSD-3, CPU).

Aufruf: hochskalieren <eingabe> <ausgabe> [faktor 2|3|4]
Schreibt die Kennzeichnung "hochskaliert" in die Bild-Metadaten (PNG-Text bzw. EXIF ImageDescription)
und eine Zeile nach stdout. Alphakanal wird klassisch (Lanczos) mitskaliert.
"""
import sys
import time

# torch vor numpy laden (pip-numpy mit eigenem openblas; Debians numpy kollidiert mit torch).
import torch  # noqa: I001
import torch.nn.functional as F
import numpy as np
from PIL import Image, PngImagePlugin
from torch import nn

MODELL = "/opt/hochskalieren/realesr-general-x4v3.pth"
KACHEL, RAND = 256, 12
torch.set_num_threads(max(1, torch.get_num_threads()))


class SRVGGNetCompact(nn.Module):
    def __init__(self, feat=64, conv=32, scale=4):
        super().__init__()
        self.scale = scale
        body = [nn.Conv2d(3, feat, 3, 1, 1), nn.PReLU(num_parameters=feat)]
        for _ in range(conv):
            body += [nn.Conv2d(feat, feat, 3, 1, 1), nn.PReLU(num_parameters=feat)]
        body.append(nn.Conv2d(feat, 3 * scale * scale, 3, 1, 1))
        self.body = nn.ModuleList(body)
        self.upsampler = nn.PixelShuffle(scale)

    def forward(self, x):
        out = x
        for layer in self.body:
            out = layer(out)
        return self.upsampler(out) + F.interpolate(x, scale_factor=self.scale, mode="nearest")


def modell():
    m = SRVGGNetCompact()
    sd = torch.load(MODELL, map_location="cpu", weights_only=True)
    m.load_state_dict(sd.get("params_ema", sd.get("params", sd)), strict=True)
    return m.eval()


@torch.inference_mode()
def x4(m, rgb):
    t = torch.from_numpy(rgb).permute(2, 0, 1).unsqueeze(0).float() / 255.0
    _, _, h, w = t.shape
    out = torch.zeros(1, 3, h * 4, w * 4)
    for y in range(0, h, KACHEL):
        for x in range(0, w, KACHEL):
            y0, x0 = max(0, y - RAND), max(0, x - RAND)
            y1, x1 = min(h, y + KACHEL + RAND), min(w, x + KACHEL + RAND)
            r = m(t[:, :, y0:y1, x0:x1])
            oy, ox = (y - y0) * 4, (x - x0) * 4
            hh, ww = min(KACHEL, h - y) * 4, min(KACHEL, w - x) * 4
            out[:, :, y * 4:y * 4 + hh, x * 4:x * 4 + ww] = r[:, :, oy:oy + hh, ox:ox + ww]
    return (out.clamp(0, 1).squeeze(0).permute(1, 2, 0).numpy() * 255.0).round().astype(np.uint8)


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    ein, aus = sys.argv[1], sys.argv[2]
    faktor = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0
    if not 1 < faktor <= 4:
        sys.exit("faktor muss zwischen 1 und 4 liegen")
    t0 = time.time()
    img = Image.open(ein)
    img.load()
    alpha = img.getchannel("A") if "A" in img.getbands() else None
    rgb = np.array(img.convert("RGB"))
    big = Image.fromarray(x4(modell(), rgb))
    ziel = (round(img.width * faktor), round(img.height * faktor))
    if big.size != ziel:
        big = big.resize(ziel, Image.LANCZOS)
    if alpha is not None:
        big.putalpha(alpha.resize(ziel, Image.LANCZOS))
    notiz = f"hochskaliert x{faktor:g} mit realesr-general-x4v3 aus {img.width}x{img.height}"
    endung = aus.lower().rsplit(".", 1)[-1]
    if endung == "png":
        info = PngImagePlugin.PngInfo()
        info.add_text("Comment", notiz)
        big.save(aus, pnginfo=info, optimize=True)
    else:
        exif = Image.Exif()
        exif[0x010E] = notiz
        if endung in ("jpg", "jpeg"):
            big.convert("RGB").save(aus, quality=92, exif=exif, subsampling=0)
        else:
            big.save(aus, quality=90, exif=exif)
    print(f"{aus}: {big.width}x{big.height} ({notiz}, {time.time() - t0:.1f}s)")


if __name__ == "__main__":
    main()
