"""从实物照片提取当归 3D 模型用的树皮与断面贴图。"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "textures"
OUT.mkdir(parents=True, exist_ok=True)


def save_jpeg(image: Image.Image, name: str, quality: int = 88) -> None:
    image.convert("RGB").save(OUT / name, "JPEG", quality=quality, optimize=True)


def make_tileable(arr: np.ndarray, blend: int = 36) -> np.ndarray:
    h, w = arr.shape[:2]
    out = arr.astype(np.float32)
    blend = min(blend, w // 4, h // 4)
    for i in range(blend):
        t = i / blend
        out[:, i] = out[:, i] * t + out[:, w - blend + i] * (1 - t)
        out[:, w - 1 - i] = out[:, w - 1 - i] * t + out[:, blend - 1 - i] * (1 - t)
        out[i, :] = out[i, :] * t + out[h - blend + i, :] * (1 - t)
        out[h - 1 - i, :] = out[h - 1 - i] * t + out[blend - 1 - i, :] * (1 - t)
    return np.clip(out, 0, 255).astype(np.uint8)


def extract_bark() -> None:
    src = Image.open(ROOT / "assets" / "images" / "danggui-whole-01.jpg").convert("RGB")
    crop = src.crop((300, 400, 640, 520))
    crop = ImageEnhance.Contrast(crop).enhance(1.08)
    crop = ImageEnhance.Color(crop).enhance(1.04)
    crop = crop.resize((1024, 512), Image.Resampling.LANCZOS)
    tiled = Image.fromarray(make_tileable(np.array(crop)))
    save_jpeg(tiled, "danggui-bark.jpg")

    gray = ImageOps.grayscale(tiled)
    gray = ImageEnhance.Contrast(gray).enhance(1.25)
    gray = gray.filter(ImageFilter.GaussianBlur(radius=0.4))
    gray.save(OUT / "danggui-bark-bump.jpg", "JPEG", quality=86, optimize=True)


def extract_section() -> None:
    src = Image.open(ROOT / "assets" / "images" / "danggui-section-01.jpg").convert("RGB")
    crop = src.crop((300, 100, 1020, 840))
    arr = np.array(crop)
    white = (arr[:, :, 0] > 232) & (arr[:, :, 1] > 232) & (arr[:, :, 2] > 232)
    arr[white] = (214, 186, 132)
    img = Image.fromarray(arr)
    side = max(img.size)
    canvas = Image.new("RGB", (side, side), (214, 186, 132))
    canvas.paste(img, ((side - img.size[0]) // 2, (side - img.size[1]) // 2))
    canvas = canvas.resize((1024, 1024), Image.Resampling.LANCZOS)
    save_jpeg(canvas, "danggui-section.jpg", quality=90)


if __name__ == "__main__":
    extract_bark()
    extract_section()
    print("textures written to", OUT)
