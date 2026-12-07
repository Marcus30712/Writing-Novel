"""회차 원고 분량 확인 도구.

사용법: python3 tools/check_episode.py episodes/ep001.md
종료 코드: 0 통과, 1 분량 미달·초과·형식 오류, 2 파일 없음
"""
import sys
from pathlib import Path

VALID_STATUSES = ("초고", "검토중", "승인")
LO, HI = 4500, 6000


class EpisodeFormatError(ValueError):
    pass


def _normalize(text: str) -> str:
    return text.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")


def parse_episode(text: str) -> tuple[str, str, str]:
    lines = _normalize(text).split("\n")
    if not lines or not lines[0].startswith("# "):
        raise EpisodeFormatError("1번째 줄은 '# '로 시작하는 제목이어야 합니다.")
    title = lines[0][2:].strip()
    if len(lines) < 2 or not lines[1].startswith("상태:"):
        raise EpisodeFormatError("2번째 줄에 '상태: 초고/검토중/승인' 줄이 없습니다.")
    status = lines[1][len("상태:"):].strip()
    if status not in VALID_STATUSES:
        raise EpisodeFormatError(f"상태 '{status}'는 쓸 수 없습니다. 초고/검토중/승인 중 하나여야 합니다.")
    body = "\n".join(lines[2:]).strip("\n")
    return title, status, body


def count_body_chars(body: str) -> int:
    return len(_normalize(body).replace("\n", ""))


def check_length(text: str, lo: int = LO, hi: int = HI) -> tuple[bool, int]:
    _, _, body = parse_episode(text)
    n = count_body_chars(body)
    return lo <= n <= hi, n


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("사용법: python3 tools/check_episode.py <원고 파일>")
        return 2
    path = Path(argv[1])
    if not path.is_file():
        print(f"파일을 찾을 수 없습니다: {path}")
        return 2
    try:
        text = path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        print("형식 오류: 파일이 UTF-8 인코딩이 아닙니다. UTF-8로 다시 저장해 주세요.")
        return 1
    try:
        ok, n = check_length(text)
    except EpisodeFormatError as e:
        print(f"형식 오류: {e}")
        return 1
    head = f"본문 {n:,}자 (기준 {LO:,}~{HI:,}자)"
    if ok:
        print(f"{head}: 통과")
        return 0
    if n < LO:
        print(f"{head}: {LO - n:,}자 부족")
    else:
        print(f"{head}: {n - HI:,}자 초과")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
