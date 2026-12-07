from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

TEAM = [
    ("planner", "윤서경", "01-yoon-seokyung.png"),
    ("writer", "채다온", "02-chae-daon.png"),
    ("editor", "강유진", "03-kang-yujin.png"),
    ("guardian", "백소연", "04-baek-soyeon.png"),
]


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def test_team_images_exist():
    for _, _, img in TEAM:
        p = ROOT / "team" / img
        assert p.is_file() and p.stat().st_size > 0, img


def test_team_readme_lists_members():
    text = read("team/README.md")
    for _, name, img in TEAM:
        assert name in text
        assert img in text


BIBLE_PLANNING = [
    "bible/style.md", "bible/world.md", "bible/factions.md", "bible/characters.md", "bible/timeline.md",
    "planning/concepts.md", "planning/synopsis.md", "planning/outline.md", "planning/notes/.gitkeep",
    "episodes/.gitkeep", "reviews/.gitkeep", "episodes/_template.md", "reviews/_template.md",
]


def test_bible_and_planning_files_exist():
    missing = [p for p in BIBLE_PLANNING if not (ROOT / p).is_file()]
    assert missing == []


def test_episode_template_passes_format():
    import sys
    sys.path.insert(0, str(ROOT))
    from tools.check_episode import parse_episode
    title, status, _ = parse_episode(read("episodes/_template.md"))
    assert title and status == "초고"


def frontmatter(rel):
    text = read(rel)
    assert text.startswith("---\n"), rel
    end = text.index("\n---", 4)
    fields = {}
    for line in text[4:end].splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            fields[k.strip()] = v.strip()
    return fields, text[end + 4:]


def test_agents_have_frontmatter():
    for key, _, _ in TEAM:
        fields, _ = frontmatter(f".claude/agents/{key}.md")
        assert fields.get("name") == key
        assert fields.get("description")


def test_agent_names_match_team():
    for key, name, _ in TEAM:
        _, body = frontmatter(f".claude/agents/{key}.md")
        assert name in body


def test_guardian_has_element_rule():
    text = read(".claude/agents/guardian.md")
    for word in ("작은 요소", "큰 요소", "애매하면"):
        assert word in text


def test_editor_no_content_change():
    assert "check_episode.py" in read(".claude/agents/editor.md")


def test_skills_have_frontmatter():
    for skill in ("plan-novel", "write-episode"):
        fields, _ = frontmatter(f".claude/skills/{skill}/SKILL.md")
        assert fields.get("name") == skill
        assert fields.get("description")


def test_write_episode_order():
    _, body = frontmatter(".claude/skills/write-episode/SKILL.md")
    positions = [body.index(a) for a in ("planner", "writer", "guardian", "editor")]
    assert positions == sorted(positions)


def test_write_episode_stops_after_two_rounds():
    _, body = frontmatter(".claude/skills/write-episode/SKILL.md")
    paragraphs = body.split("\n\n")
    assert any("2번" in p and "사장님" in p for p in paragraphs)


def test_claude_md_rules():
    text = read("CLAUDE.md")
    for word in ("한국어", "커밋", "푸시", "plan-novel", "write-episode"):
        assert word in text


def test_readme_links_team():
    text = read("README.md")
    for _, name, _ in TEAM:
        assert name in text
    team = read("team/README.md")
    for _, _, img in TEAM:
        assert img in team


def test_guardian_recheck_has_next_step():
    _, body = frontmatter(".claude/skills/write-episode/SKILL.md")
    para = next(p for p in body.split("\n\n") if "바뀐 부분만 다시" in p)
    assert "되돌" in para and "사장님" in para


def test_writer_checks_length_before_handoff():
    fields, body = frontmatter(".claude/agents/writer.md")
    assert "Bash" in fields["tools"]
    assert "check_episode.py" in body


def test_editor_returns_big_length_gap_to_writer():
    assert "작가에게 돌려보낸다" in read(".claude/agents/editor.md")


def test_mismatch_rule_only_for_new_big_elements():
    assert "목록에 없는 새 큰 요소" in read(".claude/agents/guardian.md")
    assert "새 큰 요소는 기획 메모" in read(".claude/agents/writer.md")


APP_FILES = [
    "app/index.html", "app/main.js",
    "app/lib/length.js", "app/lib/flow.js", "app/lib/prompts.js", "app/lib/cards.js", "app/lib/render.js",
] + [f"app/img/face-{r}.jpg" for r, _, _ in TEAM]


def test_app_files_exist():
    missing = [p for p in APP_FILES if not (ROOT / p).is_file()]
    assert missing == []


def test_claude_md_mentions_app():
    text = read("CLAUDE.md")
    assert "무협 작가실" in text
    assert "docs/app-sync.md" in text


def test_sync_doc_paths():
    text = read("docs/app-sync.md")
    for p in ("project/state", "cards/", "planning/", "notes/", "bible/", "episodes/", "reviews/", "market/"):
        assert p in text, p


import re


def test_readme_card_news():
    text = read("README.md")
    head = "\n".join(text.splitlines()[:10])
    assert "https://marcus30712.github.io/Writing-Novel/" in head
    assert "바로 플레이" in head
    for i in range(1, 5):
        assert f"docs/img/card-0{i}.png" in text
        assert (ROOT / f"docs/img/card-0{i}.png").is_file()


def test_fallback_marked_unused():
    for skill in ("plan-novel", "write-episode"):
        _, body = frontmatter(f".claude/skills/{skill}/SKILL.md")
        first = body.strip().split("\n\n")[1]
        assert "쓰지 않음" in first, skill
    assert "쓰지 않음" in read("CLAUDE.md")


def test_sync_doc_seals():
    text = read("docs/app-sync.md")
    for word in ("build-public.mjs", "check-public.mjs", "저장소 밖"):
        assert word in text
    assert "| `episodes/epNNN` | `episodes/epNNN.md`" not in text


def test_no_private_key_in_repo():
    import subprocess
    files = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    pat = re.compile(r"MII[A-Za-z0-9+/]{3}IBADANBgkqhkiG9w0BAQEFAAS")
    for f in files:
        if f.endswith((".png", ".jpg")):
            continue
        assert not pat.search(re.sub(r"\s+", "", (ROOT / f).read_text(encoding="utf-8", errors="ignore"))), f


def test_public_page_tabbar_clears_home_indicator():
    html = read("docs/index.html")
    assert "viewport-fit=cover" in html
    tabs = re.search(r"\.tabs\{[^}]*\}", html).group(0)
    assert re.search(r"padding[^;]*calc\(\s*\d+px\s*\+\s*env\(safe-area-inset-bottom\)\)", tabs), tabs
    assert re.search(r"\.wrap\{[^}]*env\(safe-area-inset-bottom\)", html)


def test_app_tabbar_clears_home_indicator():
    html = read("app/index.html")
    assert "viewport-fit=cover" in html
    tabs = re.search(r"\.tabs\{[^}]*\}", html).group(0)
    assert re.search(r"calc\(\s*\d+px\s*\+\s*env\(safe-area-inset-bottom\)\)", tabs), tabs
    wrap = re.search(r"\.wrap\{[^}]*\}", html).group(0)
    assert "safe-area-inset-top" in wrap and "safe-area-inset-bottom" in wrap


def test_app_header_does_not_hide_under_claude_button():
    html = read("app/index.html")
    top = re.search(r"\.top\{[^}]*\}", html).group(0)
    assert "flex-direction:column" in top
    assert re.search(r"\.top h1\{[^}]*white-space:nowrap", html)
