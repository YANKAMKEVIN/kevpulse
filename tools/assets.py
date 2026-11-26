#!/usr/bin/env python3
"""Convertit les illustrations Codex (PNG) en WebP optimisés pour le jeu.

Usage : python3 tools/assets.py <dossier_png> [public/assets/img]
Les décors et écrans sont limités à 1920 px de large, les personnages à 1100 px de haut,
les portraits à 640 px. La transparence est conservée.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "art/out")
DST = Path(sys.argv[2] if len(sys.argv) > 2 else "public/assets/img")
DST.mkdir(parents=True, exist_ok=True)

def limits(name: str):
    if name.startswith(("fond_", "key_art", "carte", "fin")):
        return (1920, 1080), 82
    if name.startswith("portrait_"):
        return (640, 640), 85
    return (900, 1100), 86

total = 0
for png in sorted(SRC.glob("*.png")):
    if png.stem.startswith("ui_"):
        continue  # maquettes d'inspiration, pas utilisées en jeu
    im = Image.open(png)
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    if im.mode == "RGBA":
        bbox = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        if bbox and not png.stem.startswith(("fond_", "key_art", "carte", "fin")):
            pad = 12
            im = im.crop((max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(im.width, bbox[2] + pad), min(im.height, bbox[3] + pad)))
    box, q = limits(png.stem)
    im.thumbnail(box, Image.LANCZOS)
    out = DST / f"{png.stem}.webp"
    tmp = out.with_suffix(".tmp")
    im.save(tmp, "WEBP", quality=q, method=6)
    tmp.replace(out)  # écriture atomique : jamais de fichier à moitié écrit
    total += out.stat().st_size
    print(f"{png.stem:22s} {im.size[0]}x{im.size[1]}  {out.stat().st_size // 1024} Ko")
print(f"Total : {total / 1024 / 1024:.1f} Mo")
