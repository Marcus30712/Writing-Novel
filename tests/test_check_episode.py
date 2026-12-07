import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from tools.check_episode import EpisodeFormatError, check_length, count_body_chars, parse_episode  # noqa: E402

TOOL = ROOT / "tools" / "check_episode.py"


def make(body, status="초고"):
    return f"# 1화. 시험\n상태: {status}\n\n{body}"


def run_cli(path):
    return subprocess.run([sys.executable, str(TOOL), str(path)], capture_output=True, text=True)


def test_counts_spaces_not_newlines():
    assert count_body_chars("가 나\n다") == 4


def test_boundaries():
    assert check_length(make("가" * 4500))[0] is True
    assert check_length(make("가" * 6000))[0] is True
    assert check_length(make("가" * 4499))[0] is False
    assert check_length(make("가" * 6001))[0] is False


def test_title_and_status_not_counted():
    assert check_length(make("가" * 10))[1] == 10


def test_crlf_and_bom_same_count():
    text = "﻿" + make("가 나\n다").replace("\n", "\r\n")
    assert check_length(text)[1] == 4


def test_missing_status_line_reports_error():
    with pytest.raises(EpisodeFormatError) as e:
        parse_episode("# 1화\n\n본문")
    assert "상태" in str(e.value)


def test_invalid_status_reports_error():
    with pytest.raises(EpisodeFormatError):
        parse_episode(make("가", status="완료"))


def test_empty_body_fails():
    assert check_length(make("")) == (False, 0)


def test_cli_pass_and_fail(tmp_path):
    ok = tmp_path / "ok.md"
    ok.write_text(make("가" * 5000), encoding="utf-8")
    r = run_cli(ok)
    assert r.returncode == 0 and "통과" in r.stdout
    short = tmp_path / "short.md"
    short.write_text(make("가" * 100), encoding="utf-8")
    r = run_cli(short)
    assert r.returncode == 1 and "부족" in r.stdout


def test_cli_missing_file_exit_2(tmp_path):
    r = run_cli(tmp_path / "없는파일.md")
    out = r.stdout + r.stderr
    assert r.returncode == 2
    assert "파일을 찾을 수 없습니다" in out
    assert "Traceback" not in out


def test_cli_non_utf8_file_no_traceback(tmp_path):
    p = tmp_path / "cp949.md"
    p.write_bytes(make("가" * 10).encode("cp949"))
    r = run_cli(p)
    out = r.stdout + r.stderr
    assert r.returncode == 1
    assert "UTF-8" in out
    assert "Traceback" not in out
