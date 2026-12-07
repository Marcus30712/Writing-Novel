# 무협 작가실 → GitHub 반영 절차

앱(무협 작가실)의 저장 공간이 원본이다. 반영은 앱 → GitHub 한쪽 방향으로만 한다. 사장님이 대화창에서 반영을 요청하고 선택형 질문 창에서 "푸시"를 승인했을 때만 진행한다.

- 앱 slug: `8be00af7-ce8e-41f2-867a-2d9d350c8d61` (`app/ARTIFACT.md` 참고)

## 절차

1. `db_list` / `db_get`(claude-artifacts 도구)으로 아래 경로의 문서를 모두 읽는다.
2. 대응표대로 저장소 파일을 쓴다. 기존 파일은 덮어쓴다.
3. 회차 파일마다 `python3 tools/check_episode.py episodes/epNNN.md`를 실행한다. `승인` 회차가 분량 기준을 벗어나면 그대로 두되 PR 설명에 적는다.
4. `python3 -m pytest -q`와 `sh -c 'node --test tests/js/*.test.mjs'`를 실행해 통과를 확인한다.
5. 작품 기획이 승인돼 있으면(`project/state`의 phase가 `연재`) README의 "작품" 칸을 제목과 승인 회차 수로 채운다.
6. 작업 브랜치에 커밋하고 푸시한 뒤, PR을 만들어 main에 합친다.

## 경로 대응표

| 앱 저장 공간 | 저장소 파일 | 변환 |
|---|---|---|
| `project/state` | (README "작품" 칸) | phase, title, episode 사용 |
| `planning/concepts`, `planning/synopsis`, `planning/outline` | `planning/concepts.md`, `synopsis.md`, `outline.md` | `text` 그대로 |
| `notes/epNNN` | `planning/notes/epNNN.md` | `text` 그대로 |
| `bible/style`, `bible/world`, `bible/factions`, `bible/characters`, `bible/timeline` | `bible/<같은 이름>.md` | `text` 그대로 |
| `episodes/epNNN` | `episodes/epNNN.md` | 1행 `# N화. {title}`(제목에 이미 "N화"가 있으면 `# {title}`), 2행 `상태: {status}`, 빈 줄, `body` |
| `reviews/epNNN` | `reviews/epNNN.md` | `reviews/_template.md` 형식. planner·writer·guardian·editor·owner 값을 해당 칸에, gaps·mismatches는 해당 칸 아래 목록으로 |
| `cards/` | (반영하지 않음) | 작업 기록용 |
| `market/YYYY-Www` | (반영하지 않음) | 주간 시장 메모, 앱 안에서만 사용 |

## 주의

- GitHub에서 고친 내용은 앱으로 돌아가지 않는다. 내용 수정은 앱의 [팀원에게 지시]로 한다.
- `episodes`의 `beforeEdit` 필드는 반영하지 않는다(편집 전 원고 임시 보관용).
