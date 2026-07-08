from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "宣传用" / "assets" / "video"
OUT.mkdir(parents=True, exist_ok=True)

URL = "http://127.0.0.1:18899/index.html"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(
        viewport={"width": 1280, "height": 720},
        device_scale_factor=1,
        record_video_dir=str(OUT),
        record_video_size={"width": 1280, "height": 720},
    )
    page = context.new_page()
    page.goto(URL, wait_until="networkidle", timeout=60000)

    page.locator("#viewer").scroll_into_view_if_needed()
    page.wait_for_timeout(1000)
    page.add_style_tag(content="""
      .teaching-notice, .main-nav, .hero-scroll { display: none !important; }
      #viewer { padding-top: 24px !important; min-height: 720px !important; }
      #viewer .section-title { margin-bottom: 20px !important; }
      #viewer .viewer-stage { min-height: 520px !important; }
      body { background: #2C2A28 !important; }
    """)

    page.wait_for_function(
        "() => { const el = document.querySelector('#viewerLoading'); return el && getComputedStyle(el).display === 'none'; }",
        timeout=30000,
    )
    page.locator("#viewer .viewer-layout").scroll_into_view_if_needed()
    page.wait_for_timeout(1000)

    box = page.locator("#viewerStage canvas").bounding_box()
    if not box:
        raise RuntimeError("3D canvas not found")

    cx = box["x"] + box["width"] * 0.52
    cy = box["y"] + box["height"] * 0.50
    radius_x = min(box["width"] * 0.28, 230)
    radius_y = min(box["height"] * 0.18, 90)

    # Continuous drag creates an easy-to-read free rotation for the exported clip.
    page.mouse.move(cx, cy)
    page.mouse.down()
    steps = 240
    for i in range(steps):
        # Sawtooth loops keep OrbitControls rotating instead of just orbiting back.
        phase = (i % 80) / 79
        x = cx - radius_x + phase * radius_x * 2
        y = cy + (0.5 - abs(phase - 0.5)) * radius_y
        page.mouse.move(x, y, steps=2)
        page.wait_for_timeout(90)
    page.mouse.up()

    page.wait_for_timeout(1200)
    page.close()
    context.close()
    browser.close()

videos = sorted(OUT.glob("*.webm"), key=lambda p: p.stat().st_mtime, reverse=True)
if not videos:
    raise RuntimeError("No video was recorded")
videos[0].rename(OUT / "danggui-3d-rotation.webm")
print(OUT / "danggui-3d-rotation.webm")
