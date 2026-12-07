"""README 카드뉴스 PNG를 만든다. 사용법: python3 tools/cards/render.py"""
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "docs" / "img"
SIZES = {"card-01": (1600, 900), "card-02": (1080, 1080), "card-03": (1080, 1080), "card-04": (1600, 900)}

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for name, (w, h) in SIZES.items():
        page = browser.new_page(viewport={"width": w, "height": h})
        page.goto((HERE / f"{name}.html").as_uri())
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / f"{name}.png"))
        page.close()
    browser.close()
print("카드 4장을 docs/img/에 만들었습니다")
