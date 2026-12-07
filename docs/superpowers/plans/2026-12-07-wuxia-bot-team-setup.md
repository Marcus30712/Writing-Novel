# 무협소설 봇 팀 준비 (1단계) 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 봇 팀 네 명이 사장님 요청에 따라 기획과 회차 제작을 할 수 있도록 저장소를 준비한다. 작품 내용은 아직 쓰지 않는다.

**Architecture:** 팀원 4명은 Claude Code 서브에이전트(`.claude/agents/*.md`)로 만든다. 두 흐름(작품 기획, 회차 제작)은 스킬(`.claude/skills/*/SKILL.md`)이 팀원을 순서대로 부르는 방식이다. 설정집, 기획, 원고, 보고는 마크다운 파일로 쌓는다. 코드는 분량 확인 도구 하나와, 저장소 구성을 확인하는 테스트뿐이다.

**Tech Stack:** Python 3.13 표준 라이브러리, pytest, 마크다운, Claude Code agents/skills

**Spec:** `docs/superpowers/specs/2026-12-07-wuxia-bot-team-design.md`

## Global Constraints

- 모든 보고, 질문, 문서는 한국어로 쓰고 쉬운 말을 쓴다. 사장님은 프로그래밍 비전공자다.
- 팀원은 사장님을 "사장님"이라고 부른다. 말투는 보고 글에만 쓰고, 소설 본문에는 섞지 않는다.
- 회당 분량은 공백 포함 5,000자 안팎이고, 허용 범위는 4,500~6,000자다.
- Task마다 커밋하지 않는다. 커밋과 푸시는 사장님 승인(선택형 질문 창)이 있어야 한다. "커밋"은 작업 브랜치에만 커밋한다. "푸시"는 푸시, PR 생성, main 합치기를 한 번에 한다.
- 회차 상태는 `초고` / `검토중` / `승인` 세 가지다. `승인`은 사장님이 승인한 뒤에만 쓴다.
- 팀원과 그림 파일은 다음과 같이 짝짓는다. 그림 원본은 `/mnt/user-data/uploads/`에 있다.
  - 윤서경 (플래너): `5e8cb445-image.png` → `team/01-yoon-seokyung.png`
  - 채다온 (작가): `af9fc1fb-image.png` → `team/02-chae-daon.png`
  - 강유진 (에디터): `9762eb37-image.png` → `team/03-kang-yujin.png`
  - 백소연 (가디언): `3bc8748f-image.png` → `team/04-baek-soyeon.png`

## Review Focus

1. **줄바꿈이 다른 원고:** 윈도에서 붙여넣어 줄바꿈(CRLF)이 섞이거나 파일 앞에 BOM이 붙은 원고도 같은 글자 수가 나와야 한다. → Task 1 `test_crlf_and_bom_same_count`
2. **형식이 어긋난 원고:** 상태 줄이 없거나 제목만 있는 원고에서 도구가 멈추면 안 된다. 원인을 한국어로 알려야 한다. → Task 1 `test_missing_status_line_reports_error`, `test_empty_body_fails`
3. **없는 파일 경로:** 오타 난 경로를 넣으면 파이썬 오류 화면 대신 한국어 안내와 종료 코드 2가 나와야 한다. → Task 1 `test_cli_missing_file_exit_2`
4. **경계값:** 정확히 4,500자와 6,000자는 통과, 4,499자와 6,001자는 실패해야 한다. → Task 1 `test_boundaries`
5. **지침 파일이 깨짐:** 서브에이전트나 스킬 파일의 앞머리(frontmatter)에 `name`이나 `description`이 빠지면 Claude Code가 그 팀원을 인식하지 못한다. → Task 4·5 `test_agents_have_frontmatter`, `test_skills_have_frontmatter`

---

### Task 1: 분량 확인 도구

**Files:**
- Create: `tools/check_episode.py`
- Test: `tests/test_check_episode.py`

**Interfaces:**
- Produces:
  - `parse_episode(text: str) -> tuple[str, str, str]`: (제목, 상태, 본문)을 돌려준다. 형식이 틀리면 `EpisodeFormatError`를 낸다.
  - `count_body_chars(body: str) -> int`: 줄바꿈 문자를 뺀 모든 문자를 센다(공백 포함).
  - `check_length(text: str, lo: int = 4500, hi: int = 6000) -> tuple[bool, int]`
  - CLI `python tools/check_episode.py <파일>`: 통과하면 종료 코드 0, 분량 미달·초과·형식 오류면 1, 파일이 없으면 2.
- 원고 형식(이후 모든 Task가 따름):
  ```
  # 1화. 제목
  상태: 초고

  본문...
  ```
  1행은 `# `로 시작하는 제목이고, 2행은 `상태: ` 뒤에 세 상태 중 하나가 온다. 3행부터 본문이며 앞뒤 빈 줄은 무시한다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 공용 도우미 `make(body, status="초고")`를 `"# 1화. 시험\n상태: {status}\n\n{body}"`로 둔다.
  - `test_counts_spaces_not_newlines`: `count_body_chars("가 나\n다") == 4`
  - `test_boundaries`: 본문 `"가"*4500`, `"가"*6000`은 `check_length(...)[0] is True`. `"가"*4499`, `"가"*6001`은 False.
  - `test_title_and_status_not_counted`: `check_length(make("가"*10))[1] == 10`
  - `test_crlf_and_bom_same_count`: `"﻿" + make("가 나\n다").replace("\n", "\r\n")`의 개수가 4다.
  - `test_missing_status_line_reports_error`: `"# 1화\n\n본문"`을 넣으면 `EpisodeFormatError`가 나고, 메시지에 `"상태"`가 들어 있다.
  - `test_invalid_status_reports_error`: `make("가", status="완료")`를 넣으면 `EpisodeFormatError`가 난다.
  - `test_empty_body_fails`: `check_length(make(""))`가 `(False, 0)`이다.
  - `test_cli_pass_and_fail`: tmp 파일로 `subprocess`를 실행한다. 5,000자면 종료 코드 0이고 출력에 `"통과"`가 있다. 100자면 종료 코드 1이고 출력에 `"부족"`이 있다.
  - `test_cli_missing_file_exit_2`: 없는 경로를 넣으면 종료 코드 2이고, stdout+stderr에 `"파일을 찾을 수 없습니다"`가 있으며 `"Traceback"`은 없다.

- [ ] **Step 2: 테스트가 실패하는지 확인한다.** 실행: `python3 -m pytest tests/test_check_episode.py -q`. 기대 결과: 가져오기 오류로 전부 실패.

- [ ] **Step 3: `tools/check_episode.py`를 구현한다.**
  - 읽을 때 `encoding="utf-8-sig"`를 쓰고, `\r\n`을 `\n`으로 바꾼다.
  - 출력 문구는 이렇게 쓴다.
    - 통과: `본문 {n:,}자 (기준 4,500~6,000자): 통과`
    - 미달: `…: {lo-n:,}자 부족`
    - 초과: `…: {n-hi:,}자 초과`
    - 형식 오류: `형식 오류: {메시지}`
  - 상태 값 목록은 `VALID_STATUSES = ("초고", "검토중", "승인")`로 둔다.

- [ ] **Step 4: 테스트가 통과하는지 확인한다.** 실행: `python3 -m pytest tests/test_check_episode.py -q`. 기대 결과: `9 passed`.

- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 2: 저장소 구성 테스트 틀 + 팀 소개

**Files:**
- Create: `tests/test_repo_structure.py`, `team/README.md`, `team/01-yoon-seokyung.png`, `team/02-chae-daon.png`, `team/03-kang-yujin.png`, `team/04-baek-soyeon.png`

**Interfaces:**
- Produces:
  - `ROOT = Path(__file__).resolve().parent.parent`
  - `TEAM = [("planner","윤서경","01-yoon-seokyung.png"), ("writer","채다온","02-chae-daon.png"), ("editor","강유진","03-kang-yujin.png"), ("guardian","백소연","04-baek-soyeon.png")]`. Task 4·6이 같은 목록을 쓴다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `test_team_images_exist`: 각 그림 파일이 `team/` 아래 있고 크기가 0보다 크다.
  - `test_team_readme_lists_members`: `team/README.md`에 네 이름과 네 그림 파일 이름이 모두 들어 있다.
- [ ] **Step 2: 실패를 확인한다.** 실행: `python3 -m pytest tests/test_repo_structure.py -q`. 기대 결과: 2 failed.
- [ ] **Step 3: 그림 4장을 Global Constraints의 짝대로 복사하고 `team/README.md`를 쓴다.** 팀원마다 그림, 팀·직함, 이름·나이대, 맡는 일, 성격, 말투, 예시 대사 한 줄을 넣는다. 내용은 spec 5절 그대로다.
- [ ] **Step 4: 통과를 확인한다.** 같은 명령에서 `2 passed`.
- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 3: 설정집·기획·원고 폴더 틀과 문체 기준 초안

**Files:**
- Create: `bible/style.md`, `bible/world.md`, `bible/factions.md`, `bible/characters.md`, `bible/timeline.md`, `planning/concepts.md`, `planning/synopsis.md`, `planning/outline.md`, `planning/notes/.gitkeep`, `episodes/.gitkeep`, `reviews/.gitkeep`, `episodes/_template.md`, `reviews/_template.md`
- Modify: `tests/test_repo_structure.py`

**Interfaces:**
- Produces:
  - 설정집 파일마다 맨 위에 `# 제목`과 "아직 비어 있음 — 작품 기획(plan-novel) 후 백소연이 채움" 한 줄을 둔다. 표 머리(항목 칸)도 미리 둔다.
    - `characters.md`: 이름 | 소속 | 무공 수준 | 성격 | 첫 등장 | 비고
    - `timeline.md`: 회차 | 사건 | 새로 생긴 설정 | 기록자
  - `episodes/_template.md`: Task 1의 원고 형식을 따른다.
  - `reviews/_template.md`: 단계별 칸을 둔다. `## 설정 확인 (백소연)`, `## 편집·교정 (강유진)`, `## 작가 메모 (채다온)`, `## 기획 메모 대비 (윤서경)`, `## 사장님 결정`
  - `bible/style.md` 초안: spec 1절의 요즘 웹소설 문체를 규칙 10개 안팎으로 정리한다. 짧은 문단, 대사 위주 전개, 회차 끝 끊기, 한자어 남용 금지, 설명보다 장면을 쓴다. 맨 위에 "초안 — 사장님 검토 대상"을 적는다.
- [ ] **Step 1: 테스트를 추가한다.**
  - `test_bible_and_planning_files_exist`: 위 파일이 모두 있다.
  - `test_episode_template_passes_format`: `tools.check_episode.parse_episode`로 `episodes/_template.md`를 읽을 때 형식 오류가 나지 않는다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 파일을 만든다.**
- [ ] **Step 4: 실행: `python3 -m pytest -q`. 기대 결과: 전부 통과.**
- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 4: 팀원 서브에이전트 4명

**Files:**
- Create: `.claude/agents/planner.md`, `writer.md`, `editor.md`, `guardian.md`
- Modify: `tests/test_repo_structure.py`

**Interfaces:**
- Consumes: Task 2의 `TEAM`, Task 3의 파일 경로, Task 1 CLI
- Produces: 서브에이전트 이름 `planner`, `writer`, `editor`, `guardian`. Task 5 스킬이 이 이름으로 부른다.
- 파일마다 frontmatter에 `name`, `description`(한국어 한 줄, 언제 부르는지), `tools`를 둔다.
  - planner: Read, Write, Edit, Glob, Grep
  - writer: Read, Write, Edit, Glob, Grep
  - editor: Read, Edit, Glob, Grep, Bash
  - guardian: Read, Write, Edit, Glob, Grep
- 본문에는 다음을 넣는다.
  - 공통: 정체성(이름, 직함, 성격, 말투, 예시 대사)과 "보고 글에만 말투, 본문에는 금지". 읽을 파일, 쓸 파일, 끝날 때 남기는 보고 형식(`reviews/epNNN.md`의 자기 칸에 2~5줄)도 적는다. 다른 서브에이전트를 부르지 말 것, 커밋하지 말 것도 넣는다.
  - planner: 콘셉트 3개(제목 후보, 한 줄 소개, 주인공, 핵심 재미, 장단점, 추천). 줄거리와 1권 약 25화 구성표. 회차 기획 메모(목표, 필수 장면, 끊는 지점, **새 큰 요소 목록**).
  - writer: 기획 메모, `bible/` 전체, 직전 2~3화를 읽는다. `bible/style.md`를 따른다. 작은 요소는 자유롭게 만들어도 된다. 큰 요소는 기획 메모에 있는 것만 쓴다. 상태는 `초고`로 둔다.
  - guardian: spec 6-3의 작은/큰 요소 구분 기준을 적고, "애매하면 큰 요소"로 본다. 어긋남마다 근거(설정집 항목 또는 `epNNN` 위치)를 단다. 편집 후 바뀐 부분을 다시 훑는다. 승인 후 `timeline.md`·`characters.md` 등에 기록하고, 작은 새 요소도 기록한다.
  - editor: 표현만 고치고 사건·인물·설정은 바꾸지 않는다. 바꿔야 할 내용은 보고에만 적는다. `python3 tools/check_episode.py`로 분량을 잰다. 맞춤법, 반복 표현, 끊기를 본다. 상태를 `검토중`으로 바꾼다.
- [ ] **Step 1: 테스트를 추가한다.**
  - `test_agents_have_frontmatter`: 네 파일 모두 `---`로 감싼 frontmatter가 있고, `name`이 파일 이름과 같으며, `description`이 비어 있지 않다.
  - `test_agent_names_match_team`: 각 파일 본문에 `TEAM`의 해당 한국어 이름이 들어 있다.
  - `test_guardian_has_element_rule`: `guardian.md`에 `"작은 요소"`, `"큰 요소"`, `"애매하면"`이 있다.
  - `test_editor_no_content_change`: `editor.md`에 `"check_episode.py"`가 있다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 네 파일을 쓴다.**
- [ ] **Step 4: `python3 -m pytest -q` 전부 통과를 확인한다.**
- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 5: 흐름 스킬 2개

**Files:**
- Create: `.claude/skills/plan-novel/SKILL.md`, `.claude/skills/write-episode/SKILL.md`
- Modify: `tests/test_repo_structure.py`

**Interfaces:**
- Consumes: Task 4 서브에이전트 이름

- [ ] **Step 1: 테스트를 추가한다.**
  - `test_skills_have_frontmatter`: 두 스킬 모두 frontmatter에 `name`(폴더 이름과 같음)과 `description`이 있다.
  - `test_write_episode_order`: `write-episode/SKILL.md` 본문에서 `planner`, `writer`, `guardian`, `editor`가 처음 나오는 위치가 이 순서로 커진다.
  - `test_write_episode_stops_after_two_rounds`: 본문에 `"2번"`과 `"사장님"`이 같은 문단에 있다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 두 스킬을 쓴다.**
  - **plan-novel:** spec 6-1의 5단계다. 콘셉트 선택과 최종 승인은 AskUserQuestion으로 받는다. 결과를 `planning/`과 `bible/`에 쓴다.
  - **write-episode:** 인자로 회차 번호를 받는다. spec 6-2의 1~8단계를 따른다.
    - 설정 확인과 수정은 최대 2번 오간다. 그래도 어긋남이 남으면 AskUserQuestion으로 사장님께 묻고 멈춘다.
    - 편집 후 guardian이 다시 훑어본다.
    - 사장님께는 원고 전문과 `reviews/epNNN.md`를 보여준다.
    - 승인·수정 요청은 AskUserQuestion으로 받는다. 승인되면 상태를 `승인`으로 바꾸고 guardian이 기록한다.
    - 커밋은 별도 승인을 받는다.
- [ ] **Step 4: `python3 -m pytest -q` 전부 통과를 확인한다.**
- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 6: CLAUDE.md와 README

**Files:**
- Create: `CLAUDE.md`, `README.md`
- Modify: `tests/test_repo_structure.py`

- [ ] **Step 1: 테스트를 추가한다.**
  - `test_claude_md_rules`: `CLAUDE.md`에 `"한국어"`, `"커밋"`, `"푸시"`, `"plan-novel"`, `"write-episode"`가 있다.
  - `test_readme_links_team`: `README.md`에 `team/` 그림 경로 4개와 네 이름이 있다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 두 파일을 쓴다.**
  - **CLAUDE.md:** Global Constraints와 폴더 안내를 넣는다. 사장님이 쓰는 말과 하는 일을 짝지어 적는다.
    - "작품 기획 시작" → plan-novel
    - "N화 써 줘" → write-episode
  - **README:** 포트폴리오 첫 화면이다. 작품 소개 자리(기획 후 채움), 팀 소개(그림 4장 표), 제작 흐름 그림(텍스트 화살표), 폴더 안내를 넣는다.
- [ ] **Step 4: `python3 -m pytest -q` 전부 통과를 확인한다.**
- [ ] **Step 5: 바뀐 파일을 `git status`로 확인한다.** 커밋은 하지 않는다. 사장님 승인을 받아 Task 7에서 한 번에 한다.

### Task 7: 마무리 확인

- [ ] **Step 1: 실행: `python3 -m pytest -v`.** 기대 결과: 전부 통과. 출력을 사장님께 보여준다.
- [ ] **Step 2: 실행: `python3 tools/check_episode.py episodes/_template.md`.** 기대 결과: 본문이 짧아 종료 코드 1과 `부족`이 나온다. 도구가 실제로 동작하는지 보는 확인이다.
- [ ] **Step 3: spec 7절의 파일 목록과 실제 파일(`git ls-files`)을 맞춰 본다.** 빠진 것이 없어야 한다.
- [ ] **Step 4: "커밋"·"푸시" 승인을 선택형 질문 창으로 받는다.** "커밋"이면 작업 브랜치에 커밋한다. "푸시"면 커밋, 푸시, PR 생성, main 합치기를 한 번에 한다.
