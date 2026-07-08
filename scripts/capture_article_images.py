from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageOps
from PIL import ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "article"
URL = "http://127.0.0.1:18899/index.html"

OUT.mkdir(parents=True, exist_ok=True)


def shot(locator, name):
    locator.screenshot(path=str(OUT / name))


def stitch_cards():
    card_paths = []
    for i in range(6):
        path = OUT / f"_card-{i + 1}.png"
        card_paths.append(path)
        page.locator("#features .feature-card").nth(i).scroll_into_view_if_needed()
        page.wait_for_timeout(200)
        page.locator("#features .feature-card").nth(i).screenshot(path=str(path))

    cards = [Image.open(path).convert("RGB") for path in card_paths]
    width = max(card.width for card in cards)
    gap = 36
    pad = 48
    height = sum(card.height for card in cards) + gap * (len(cards) - 1) + pad * 2
    canvas = Image.new("RGB", (width + pad * 2, height), "#F7F4EF")
    y = pad
    for card in cards:
        framed = ImageOps.expand(card, border=0, fill="#F7F4EF")
        canvas.paste(framed, (pad + (width - card.width) // 2, y))
        y += card.height + gap
    canvas.save(OUT / "02-feature-cards.png")
    for path in card_paths:
        path.unlink(missing_ok=True)


def screenshot_markdown(path, name):
    page.goto(path.as_uri(), wait_until="domcontentloaded")
    page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / name), clip={"x": 0, "y": 0, "width": 1200, "height": 900})


def draw_flow():
    font_path = next(
        path for path in [
            "/System/Library/Fonts/STHeiti Medium.ttc",
            "/System/Library/Fonts/Supplemental/Songti.ttc",
            "/System/Library/Fonts/STHeiti Light.ttc",
        ]
        if Path(path).exists()
    )
    img = Image.new("RGB", (1400, 560), "#F7F4EF")
    draw = ImageDraw.Draw(img)
    font = ImageFont.truetype(font_path, 34)
    small = ImageFont.truetype(font_path, 22)
    title = ImageFont.truetype(font_path, 42)
    draw.text((70, 52), "图生 3D 流程", fill="#2B2B2B", font=title)
    steps = [
        ("药材参考图", "白底、单根、无标尺"),
        ("混元 3D 生成", "输出 GLB 模型"),
        ("WorkBuddy 接入", "Three.js 加载和交互"),
        ("网页课件", "旋转、缩放、观察点"),
    ]
    x = 70
    y = 190
    for i, (head, desc) in enumerate(steps):
        draw.rounded_rectangle((x, y, x + 260, y + 160), radius=22, fill="#FFFFFF", outline="#C8BAA5", width=3)
        draw.text((x + 34, y + 42), head, fill="#8B4A2F", font=font)
        draw.text((x + 34, y + 94), desc, fill="#666666", font=small)
        if i < len(steps) - 1:
            ax = x + 290
            draw.line((ax, y + 80, ax + 70, y + 80), fill="#8B4A2F", width=5)
            draw.polygon([(ax + 70, y + 80), (ax + 48, y + 68), (ax + 48, y + 92)], fill="#8B4A2F")
        x += 340
    draw.text((70, 455), "重点不是模型一次完美，而是把参考图、模型文件和网页交互快速串起来，再按教学风险做限制。", fill="#4A5D43", font=small)
    img.save(OUT / "08-3d-flow.png")


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 1200}, device_scale_factor=1)
    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(1500)

    shot(page.locator("#hero"), "01-hero.png")

    page.evaluate("""
      for (const selector of ['.teaching-notice', '.main-nav']) {
        const el = document.querySelector(selector);
        if (el) el.style.display = 'none';
      }
    """)
    page.locator("#features").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    stitch_cards()

    page.locator("#viewer").scroll_into_view_if_needed()
    page.wait_for_timeout(5000)
    shot(page.locator("#viewer .viewer-layout"), "03-3d-viewer.png")

    page.locator("#practice").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    page.locator("#practiceApp .quiz-option").nth(2).click()
    page.locator("#practiceApp #quizNextBtn").click()
    page.wait_for_timeout(300)
    shot(page.locator("#practice .quiz-app"), "04-practice-feedback.png")

    page.locator("#quiz").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    answers = [0, 1, 0, "false", 0, 2]
    for answer in answers:
        q = page.locator("#quizApp")
        if isinstance(answer, int):
            q.locator(".quiz-option").nth(answer).click()
        else:
            q.locator(f'.quiz-option[data-index="{answer}"]').click()
        q.locator("#quizNextBtn").click()
        page.wait_for_timeout(150)
        q.locator("#quizNextBtn").click()
        page.wait_for_timeout(150)
    shot(page.locator("#quiz .container"), "05-quiz-result.png")

    screenshot_markdown(ROOT / "选题构思-当归药材3D展示系统.md", "06-requirements.png")
    screenshot_markdown(ROOT / "design.md", "07-design-md.png")
    draw_flow()

    browser.close()
