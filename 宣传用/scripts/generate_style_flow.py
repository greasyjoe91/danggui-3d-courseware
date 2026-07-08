from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "article" / "08-3d-flow.png"

W, H = 1600, 900
BG = "#F7F4EF"
BROWN = "#8B4A2F"
RED = "#A23B2A"
GREEN = "#4A5D43"
INK = "#2C2A28"
MUTED = "#7B746C"
LINE = "#C8BAA5"


def font(size):
    for p in [
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/System/Library/Fonts/Supplemental/Songti.ttc",
        "/System/Library/Fonts/STHeiti Light.ttc",
    ]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


img = Image.new("RGB", (W, H), BG)
draw = ImageDraw.Draw(img)

# Subtle paper texture and museum-display line.
for y in range(0, H, 6):
    shade = 244 + (y % 18)
    draw.line((0, y, W, y), fill=(shade, shade - 2, shade - 6), width=1)
draw.arc((-180, 130, 1780, 760), 196, 344, fill="#E1D7C8", width=2)
draw.arc((-260, 170, 1860, 830), 198, 342, fill="#ECE4D8", width=1)

title_font = font(58)
label_font = font(36)
desc_font = font(24)
small_font = font(26)

draw.text((88, 70), "图生 3D 流程", fill=INK, font=title_font)
draw.text((92, 145), "从一张药材参考图，到一个可旋转观察的网页课件", fill=MUTED, font=small_font)

steps = [
    ("药材参考图", "白底、单根、清晰", "photo"),
    ("生成 3D 模型", "把平面图变成立体模型", "model"),
    ("放入课件", "接入页面和操作说明", "chat"),
    ("旋转观察", "拖动、缩放、看观察点", "screen"),
]

card_w, card_h = 310, 280
gap = 62
x0, y0 = 88, 310


def rounded_card(x, y):
    shadow = Image.new("RGBA", (card_w + 30, card_h + 30), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((15, 15, card_w + 15, card_h + 15), radius=26, fill=(80, 60, 40, 28))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    img.paste(shadow, (x - 15, y - 5), shadow)
    draw.rounded_rectangle((x, y, x + card_w, y + card_h), radius=24, fill="#FFFDF9", outline=LINE, width=3)


def icon_photo(cx, cy):
    draw.rounded_rectangle((cx - 58, cy - 42, cx + 58, cy + 42), radius=12, outline=BROWN, width=5)
    draw.ellipse((cx - 35, cy - 18, cx + 45, cy + 18), fill="#D7B98B", outline=BROWN, width=3)
    draw.line((cx - 44, cy + 26, cx + 42, cy + 22), fill=GREEN, width=5)


def icon_model(cx, cy):
    draw.ellipse((cx - 62, cy - 26, cx + 60, cy + 28), fill="#D0A16C", outline=BROWN, width=4)
    draw.line((cx - 48, cy - 8, cx + 48, cy + 12), fill="#6C4A32", width=7)
    draw.line((cx - 8, cy + 22, cx + 44, cy + 54), fill="#6C4A32", width=6)
    draw.ellipse((cx - 70, cy - 34, cx + 70, cy + 36), outline="#BFA78A", width=2)


def icon_chat(cx, cy):
    draw.rounded_rectangle((cx - 68, cy - 42, cx + 48, cy + 28), radius=14, outline=BROWN, width=5)
    draw.polygon([(cx - 12, cy + 28), (cx + 8, cy + 28), (cx - 4, cy + 50)], fill=BROWN)
    for yy in [-18, 0, 18]:
        draw.line((cx - 42, cy + yy, cx + 22, cy + yy), fill=MUTED, width=4)


def icon_screen(cx, cy):
    draw.rounded_rectangle((cx - 70, cy - 48, cx + 70, cy + 38), radius=10, outline=BROWN, width=5)
    draw.line((cx - 34, cy + 52, cx + 34, cy + 52), fill=BROWN, width=5)
    draw.arc((cx - 38, cy - 28, cx + 38, cy + 28), 35, 320, fill=GREEN, width=5)
    draw.polygon([(cx + 36, cy - 2), (cx + 54, cy + 4), (cx + 40, cy + 18)], fill=GREEN)


icons = {
    "photo": icon_photo,
    "model": icon_model,
    "chat": icon_chat,
    "screen": icon_screen,
}

for i, (label, desc, kind) in enumerate(steps):
    x = x0 + i * (card_w + gap)
    rounded_card(x, y0)
    icons[kind](x + card_w // 2, y0 + 88)
    draw.text((x + 38, y0 + 158), label, fill=BROWN if i != 3 else RED, font=label_font)
    draw.text((x + 38, y0 + 210), desc, fill=MUTED, font=desc_font)
    if i < len(steps) - 1:
        ax = x + card_w + 16
        ay = y0 + card_h // 2
        draw.line((ax, ay, ax + gap - 30, ay), fill=BROWN, width=5)
        draw.polygon([(ax + gap - 30, ay), (ax + gap - 52, ay - 13), (ax + gap - 52, ay + 13)], fill=BROWN)

draw.rounded_rectangle((92, 710, 1508, 790), radius=20, fill="#EFE7DB", outline="#DBCBB7", width=2)
draw.text((130, 733), "先跑通，再按教学风险逐步修正：模型只作示意，题库和内容交给老师审核。", fill=GREEN, font=small_font)

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, optimize=True)
