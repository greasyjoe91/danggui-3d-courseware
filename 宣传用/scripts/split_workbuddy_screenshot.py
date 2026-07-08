from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "workbuddy操作截图.png"
OUT = ROOT / "assets" / "article"

OUT.mkdir(parents=True, exist_ok=True)

img = Image.open(SRC).convert("RGB")

# x crop keeps the central conversation and trims empty browser margins.
x1, x2 = 250, 2050
segments = [
    ("09-workbuddy-requirements.png", 0, 1900),
    ("10-workbuddy-design-reference.png", 1750, 3300),
    ("11-workbuddy-build-start.png", 3150, 5200),
    ("12-workbuddy-video.png", 6450, 7250),
    ("13-workbuddy-iteration.png", 7200, 9200),
]

for name, y1, y2 in segments:
    crop = img.crop((x1, y1, x2, min(y2, img.height)))
    crop = ImageOps.expand(crop, border=32, fill="white")
    crop.save(OUT / name, optimize=True)
