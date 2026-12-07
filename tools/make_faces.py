"""팀원 그림에서 얼굴 프로필과 앱용 축소 그림을 만든다.

사용법: python3 tools/make_faces.py
결과: app/img/face-<role>.jpg (256px 정사각형), app/img/team-<role>.jpg (가로 720px)
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
# (역할, 원본 파일, 얼굴 중심 x, 얼굴 중심 y, 자를 한 변 길이) — 원본 1408x768 기준
FACES = [
    ("planner", "01-yoon-seokyung.png", 728, 235, 430),
    ("writer", "02-chae-daon.png", 712, 235, 430),
    ("editor", "03-kang-yujin.png", 728, 230, 430),
    ("guardian", "04-baek-soyeon.png", 712, 230, 430),
]


def main() -> None:
    out = ROOT / "app" / "img"
    out.mkdir(parents=True, exist_ok=True)
    for role, src, cx, cy, side in FACES:
        im = Image.open(ROOT / "team" / src).convert("RGB")
        half = side // 2
        face = im.crop((cx - half, cy - half, cx + half, cy + half)).resize((256, 256), Image.LANCZOS)
        face.save(out / f"face-{role}.jpg", quality=85)
        w, h = im.size
        im.resize((720, round(h * 720 / w)), Image.LANCZOS).save(out / f"team-{role}.jpg", quality=82)


if __name__ == "__main__":
    main()
