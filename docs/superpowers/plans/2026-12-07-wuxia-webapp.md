# 무협 작가실 웹앱 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 봇 팀 네 명이 조사 → 옵션 → 사장님 선택 → 실행 순서로 일하는 리포트 카드형 웹앱을 claude.ai 아티팩트로 만들고, 주간 시장 조사 예약 작업을 붙인다.

**Architecture:**
- `app/` 폴더의 여러 파일(index.html, ES 모듈 JS, 이미지)을 `publish_files`로 아티팩트 하나에 올린다.
- 논리는 순수 함수 모듈로 나눠 Node 내장 테스트(`node --test`)로 검증한다.
  - `length.js`: 분량 확인
  - `flow.js`: 다음 카드 결정
  - `prompts.js`: 지시문과 응답 해석
  - `cards.js`: 카드 상태와 시간 판단
- 화면(`main.js`)은 이 모듈들과 `claude.use("sample"|"db"|"user")`를 엮기만 한다.

**Tech Stack:** HTML/CSS, 브라우저 ES 모듈, Node 22 `node --test`, Python Pillow(이미지 자르기), claude-artifacts MCP(publish_files, declare_capabilities, db_write/db_get), 예약 작업(create_trigger)

**Spec:** `docs/superpowers/specs/2026-12-07-wuxia-webapp-design.md` (앞선 설계 `2026-12-07-wuxia-bot-team-design.md`의 규칙을 이어받음)

## Global Constraints

- 화면 글자, 보고, 옵션은 모두 한국어로 쓴다. 팀원은 사장님을 "사장님"이라고 부른다. 말투는 보고에만 쓰고 소설 본문에는 쓰지 않는다.
- 분량은 공백 포함 4,500~6,000자다. 줄바꿈은 세지 않고, BOM과 CRLF는 무시한다. `tools/check_episode.py`와 같은 결과가 나와야 한다.
- 회차 상태는 `초고` / `검토중` / `승인` 세 가지다. `승인`은 사장님의 승인 버튼으로만 쓴다.
- 앱 저장 공간이 원본이다. 내용은 카드로만 바뀐다. 직접 편집 화면은 만들지 않는다.
- 실행 버튼은 사장님(`user.isOwner()`)에게만 보인다. 저장 공간 규칙도 읽기와 쓰기를 모두 owner로 둔다.
- Claude 호출이 실패하면 자동으로 다시 시도하지 않는다. 오류 카드에 [다시 시도] 버튼을 둔다.
- "실행 중"이 10분을 넘으면 중단된 것으로 본다. 결과는 실행이 끝난 뒤 한 번에 저장한다.
- 설정 확인 수정은 최대 2번이다. 작은 요소와 큰 요소를 나누고, 애매하면 큰 요소로 본다. 에디터는 표현만 고친다.
- 커밋과 푸시는 대화창에서 사장님 승인(선택형 질문 창)을 받은 뒤에만 한다. Task마다 커밋하지 않고 마지막에 한 번 한다.
- 팀원 그림은 `team/01-yoon-seokyung.png`, `team/02-chae-daon.png`, `team/03-kang-yujin.png`, `team/04-baek-soyeon.png`이다.

## Review Focus

1. **실행 중에 앱을 닫거나 새로고침:** 카드가 영원히 "실행 중"으로 남으면 안 된다. 10분이 지나면 [다시 시도]가 보여야 한다. → Task 4 `isStale` 테스트
2. **Claude가 형식이 깨진 응답을 줌:** 옵션이 1개뿐이거나 JSON이 아니거나 추천이 0개 또는 2개 이상인 경우다. 앱이 멈추지 않고 한 번 다시 요청한 뒤 오류 카드로 가야 한다. → Task 3 `parseResearch` 테스트
3. **설정 어긋남이 계속 남음:** 수정 2번이 지나면 무한 반복하지 않고 사장님 결정 카드로 가야 한다. → Task 2 `fix rounds cap` 테스트
4. **회차 승인에서 수정 요청 후 다시 들어옴:** 설정 수정을 요청하면 수정 횟수가 0으로 초기화돼야 한다. 그래야 다시 2번 기회가 생긴다. → Task 2 `revise resets rounds` 테스트
5. **Claude 응답의 HTML:** 원고나 보고에 `<script>`나 `<img onerror>` 같은 HTML이 섞여도 실행되면 안 된다. 텍스트로 보여야 한다. → Task 5 `render escapes` 테스트

---

### Task 1: 분량 확인 JS 모듈

**Files:**
- Create: `app/lib/length.js`, `tests/js/length.test.mjs`

**Interfaces:**
- Produces:
  - `export function countBodyChars(body: string): number`
  - `export function checkLength(body: string, lo = 4500, hi = 6000): {ok: boolean, n: number, diff: number}`
    - `diff`: 미달이면 음수, 초과면 양수, 통과면 0이다.
  - `export const LO = 4500, HI = 6000`
- 앱 원고는 제목과 상태를 따로 저장하고 `body`만 잰다. 그래서 형식 파싱은 넣지 않는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `countBodyChars("가 나\n다") === 4`
  - `countBodyChars("﻿가 나\r\n다") === 4`
  - 경계값: `"가".repeat(4500)`, `"가".repeat(6000)`은 ok이고, `"가".repeat(4499)`(diff -1)와 `"가".repeat(6001)`(diff 1)은 ok가 아니다.
  - `checkLength("")`는 `{ok:false, n:0, diff:-4500}`이다.
- [ ] **Step 2: 실행: `node --test tests/js/`.** 기대 결과: 모듈을 찾지 못해 실패.
- [ ] **Step 3: `app/lib/length.js`를 구현한다.**
- [ ] **Step 4: 실행: `node --test tests/js/`.** 기대 결과: 전부 통과.
- [ ] **Step 5: `git status`로 확인한다.** 커밋은 하지 않는다.

### Task 2: 흐름 모듈 (다음 카드 결정)

**Files:**
- Create: `app/lib/flow.js`, `tests/js/flow.test.mjs`

**Interfaces:**
- Produces:
  - `export const STEPS`: 단계 id → `{role, mode, label}`
    - `role`은 `planner|writer|editor|guardian|owner`
    - `mode`는 `options|auto|approve`
    - `label`은 카드 제목(한국어)

| id | role | mode | label |
|---|---|---|---|
| P1 | planner | options | 콘셉트 제안 |
| P2 | planner | options | 줄거리·1권 구성표 |
| P3 | guardian | options | 설정집 초안 |
| P4 | owner | approve | 작품 기획 승인 |
| E1 | planner | options | 기획 메모 |
| E2 | writer | options | 초고 |
| E3 | guardian | auto | 설정 확인 |
| E3F | writer | auto | 설정 수정 |
| E3D | guardian | options | 남은 어긋남 결정 (실행은 writer) |
| E4 | editor | options | 편집·교정 |
| E5 | guardian | auto | 편집 후 재확인 |
| E5R | editor | auto | 내용 변경 되돌리기 |
| E6 | planner | auto | 기획 대비 확인 |
| E7 | owner | approve | 회차 승인 |
| E8 | guardian | auto | 연표 기록 |
| LEN | (직전 카드의 role) | options | 분량 결정 |
| DIRECT | (지정 role) | auto | 사장님 지시 |

  - `export function nextSteps(card, result): Array<{step: string, episode: number|null, fixRounds: number, role?: string}>`
    - `card`: `{step, episode, fixRounds}`
    - `result`의 키: `lengthOk?`, `mismatches?: number`, `contentChanged?`, `decision?: 'approve'|'revise'`, `area?: 'setting'|'wording'|'direction'|'synopsis'|'bible'`, `concepts?`
- 전이 규칙은 spec 7절 그대로다. 아래 테스트가 그 규칙이다.

- [ ] **Step 1: 실패하는 테스트를 쓴다(이름: 기대값).**
  - `planning chain`: P1 → P2, P2 → P3, P3 → P4
  - `plan approve ends`: P4에 `{decision:'approve'}` → `[]`
  - `plan revise`: P4에 revise·synopsis → P2, revise·bible → P3
  - `episode chain`:
    - E1 → E2
    - E2 `{lengthOk:true}` → E3(fixRounds 0)
    - E4 `{lengthOk:true}` → E5
    - E6 → E7
  - `length fail`: E2·E4에 `{lengthOk:false}` → LEN이고, role은 각각 writer·editor다. LEN 다음은 원래 다음 단계다(E2 다음 → E3, E4 다음 → E5).
    - 이를 위해 LEN 카드는 `after` 필드에 원래 다음 step을 들고 다닌다. `nextSteps`가 LEN에서 `after`를 꺼낸다.
  - `check clean`: E3 `{mismatches:0}` → E4
  - `fix loop`: E3(fixRounds 0) `{mismatches:2}` → E3F(fixRounds 1). E3F → E3(fixRounds 1).
  - `fix rounds cap`: E3(fixRounds 2) `{mismatches:1}` → E3D. E3D → E4.
  - `recheck`: E5 `{contentChanged:true}` → E5R, E5R → E6, E5 `{contentChanged:false}` → E6
  - `approve`: E7 approve → E8, E8 → `[]`
  - `revise resets rounds`:
    - E7 revise·setting → E3(fixRounds 0)
    - E7 revise·wording → E4
    - E7 revise·direction → E1
  - `direct ends`: DIRECT → `[]`
  - `unknown step throws`: `nextSteps({step:'ZZ'}, {})`에서 오류가 난다.
- [ ] **Step 2: 실행: `node --test tests/js/`.** 기대 결과: flow 테스트 실패.
- [ ] **Step 3: `app/lib/flow.js`를 구현한다.**
- [ ] **Step 4: 실행: `node --test tests/js/`.** 기대 결과: 전부 통과.
- [ ] **Step 5: `git status`로 확인한다.**

### Task 3: 지시문과 응답 해석 모듈

**Files:**
- Create: `app/lib/prompts.js`, `tests/js/prompts.test.mjs`

**Interfaces:**
- Consumes: Task 2 `STEPS`
- Produces:
  - `export const PROFILES`: `{planner, writer, editor, guardian}` → `{name, title, persona, rules}`
    - 문장은 `.claude/agents/*.md`의 정체성과 규칙에서 가져온다.
  - `export const RESEARCH_SCOPE`: role별 조사 범위 문장(spec 6절 표)
  - `export function buildResearchPrompt(step: string, ctx: Ctx): string`
  - `export function buildExecutePrompt(step: string, ctx: Ctx, choice: {option?: {title, detail}, directive?: string}): string`
    - `Ctx = {episode, materials: Record<string,string>, market?: string, extra?: string}`
    - `materials`는 앱이 이 단계에 필요한 문서(설정집, 기획 메모, 직전 회차 등)를 이름→본문으로 담아 준 것이다. 어떤 문서를 담을지는 `MATERIALS[step]`(문서 키 목록)로 정한다.
  - `export const MATERIALS`: step → 문서 키 배열. 예: `E2: ['notes:cur','bible:*','episodes:prev3']`
  - `export function parseResearch(text: string): {summary: string, options: Array<{title, detail, recommended: boolean}>, reason: string}`
    - JSON을 찾아 읽는다(앞뒤 글, ```json 울타리 허용).
    - 옵션이 2~3개가 아니면 `ResponseFormatError`를 낸다.
    - 추천이 정확히 1개가 아니면 첫 번째 옵션을 추천으로 고친다.
  - `export function parseExecute(step: string, text: string): object`
    - 단계별 필수 키를 확인하고, 없으면 `ResponseFormatError`를 낸다.
  - `export class ResponseFormatError extends Error`
- 단계별 실행 응답 키 (필수):

| 단계 | 키 |
|---|---|
| P1 | `concepts` (3개), `report` |
| P2 | `synopsis`, `outline`, `report` |
| P3 | `world`, `factions`, `characters`, `report` |
| E1 | `memo`, `newBigElements` (배열), `report` |
| E2·E3F·E5R·DIRECT(writer) | `title`, `body`, `report` |
| E3·E5 | `mismatches` (배열 `{quote, basis, fix}`), `contentChanged` (E5만), `report` |
| E3D | `body`, `report` |
| E4 | `body`, `report` |
| E6 | `gaps` (배열), `report` |
| E8 | `timelineRow`, `characterAdds`, `report` |
| DIRECT (그 밖의 role) | `target`, `content`, `report` |

- 지시문 공통 규칙:
  - 한국어로 쓴다.
  - 보고(`report`)에만 팀원 말투를 쓴다.
  - "JSON 하나만 출력"을 요구한다.
  - 조사 지시문에는 "옵션 2~3개, 추천 정확히 1개, 실행하지 말 것"을 넣는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `parses fenced json`: 앞뒤에 글이 붙은 json 울타리 블록을 읽어 옵션 2개와 summary를 얻는다.
  - `rejects one option`: 옵션이 1개면 `ResponseFormatError`
  - `rejects non json`: `"안녕하세요"`면 `ResponseFormatError`
  - `fixes recommend count`: 추천이 0개이거나 2개이면 결과의 추천 수가 1이고, 그 추천은 options[0]이다.
  - `execute requires keys`: `parseExecute('E2', '{"title":"t","report":"r"}')`이면 오류가 나고, 오류 메시지에 `body`가 있다.
  - `research prompt has persona and scope`: `buildResearchPrompt('E2', ctx)`에 `채다온`, 작가 조사 범위 문장, `"옵션"`, `"JSON"`이 들어 있다.
  - `research prompt forbids execution`: 지시문에 `"실행하지"`가 있다.
  - `execute prompt carries choice`: `buildExecutePrompt('E2', ctx, {option:{title:'대결로 시작'}})`에 `대결로 시작`이 있고, `buildExecutePrompt('E2', ctx, {directive:'시점은 1인칭'})`에 `시점은 1인칭`이 있다.
  - `materials included`: ctx.materials 문서 본문이 지시문에 들어간다.
  - `guardian rule`: guardian 지시문에 `"애매하면"`과 `"새 큰 요소"`가 있다.
  - `editor rule`: E4 실행 지시문에 `"표현만"`이 있다.
  - `market note`: P1 조사 지시문에 ctx.market 본문이 들어간다. market이 없으면 `"시장 메모 없음"`이 들어간다.
- [ ] **Step 2: 실행: `node --test tests/js/`.** 기대 결과: prompts 테스트 실패.
- [ ] **Step 3: `app/lib/prompts.js`를 구현한다.**
- [ ] **Step 4: 실행: `node --test tests/js/`.** 기대 결과: 전부 통과.
- [ ] **Step 5: `git status`로 확인한다.**

### Task 4: 카드 상태 모듈

**Files:**
- Create: `app/lib/cards.js`, `tests/js/cards.test.mjs`

**Interfaces:**
- Consumes: Task 2 `STEPS`
- Produces:
  - `export const STATUS = {RESEARCH:'조사중', WAIT:'결정대기', RUN:'실행중', DONE:'완료', ERROR:'오류'}`
  - `export function newCard({step, episode=null, fixRounds=0, role, after, directive}, now: number): Card`
    - `Card = {id, step, role, episode, fixRounds, status, createdAt, updatedAt, research?, choice?, result?, report?, error?, after?, directive?}`
    - `id`는 `` `c${now}${rand4}` ``이다.
    - `role`은 STEPS에서 가져오되, 인자로 주면 그 값을 쓴다.
    - 첫 상태는 다음과 같다.
      - options 모드: RESEARCH
      - auto 모드: RUN
      - approve 모드: WAIT
      - DIRECT: RESEARCH (조사 후 바로 실행)
  - `export function isStale(card, now): boolean`: RUN이나 RESEARCH 상태에서 `now - updatedAt > 600000`이면 true
  - `export function pickCurrent(cards): Card|null`
    - 완료가 아닌 카드 중 우선순위가 가장 높은 것을 고른다. 순서는 WAIT > ERROR > RESEARCH·RUN이고, 같으면 오래된 순이다.
  - `export function teamStatus(cards): Record<role, string>`
    - 팀원 줄에 보일 한 단어다. 결정대기 / 일하는 중 / 오류 / 대기 중 하나다.
  - `export function episodeId(n: number): string`: `ep001` 형식

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `stale after 10 min`: RUN 카드가 updatedAt+600001이면 true, +599999이면 false. DONE 카드는 언제나 false.
  - `initial status by mode`: E2는 RESEARCH, E3는 RUN, E7은 WAIT
  - `pick wait first`: RUN 카드와 WAIT 카드가 있으면 WAIT 카드를 고른다.
  - `pick null when all done`: 모두 DONE이면 null
  - `team status`: writer에 WAIT 카드가 있으면 writer는 `결정대기`이고, 다른 role은 `대기 중`이다.
  - `episode id`: `episodeId(3) === 'ep003'`
- [ ] **Step 2: 실행: `node --test tests/js/`.** 기대 결과: cards 테스트 실패.
- [ ] **Step 3: `app/lib/cards.js`를 구현한다.**
- [ ] **Step 4: 실행: `node --test tests/js/`.** 기대 결과: 전부 통과.
- [ ] **Step 5: `git status`로 확인한다.**

### Task 5: 화면과 연결 (index.html + main.js + render.js + 이미지)

**Files:**
- Create: `app/index.html`, `app/main.js`, `app/lib/render.js`, `tests/js/render.test.mjs`, `tools/make_faces.py`, `app/img/face-planner.jpg`, `app/img/face-writer.jpg`, `app/img/face-editor.jpg`, `app/img/face-guardian.jpg`, `app/img/team-planner.jpg`, `app/img/team-writer.jpg`, `app/img/team-editor.jpg`, `app/img/team-guardian.jpg`

**Interfaces:**
- Consumes: Task 1~4의 모든 export
- Produces:
  - `render.js`: `export function esc(s): string`, `export function cardHTML(card, {isOwner, profiles}): string`, `export function readerHTML(episode): string`
    - Claude가 만든 값은 모두 `esc`를 거친다.
  - 저장 공간 경로(Task 6의 시드와 Task 8의 반영이 같은 경로를 쓴다):
    - `project/state` = `{phase:'기획'|'연재', episode, title}`
    - `cards/{id}`
    - `planning/concepts|synopsis|outline` = `{text}`
    - `notes/{epNNN}` = `{text}`
    - `bible/style|world|factions|characters|timeline` = `{text}`
    - `episodes/{epNNN}` = `{title, status, body}`
    - `reviews/{epNNN}` = `{planner, writer, guardian, editor, owner}` (각 문자열)
    - `market/{YYYY-Www}` = `{text, sources:[url], createdAt}`

- [ ] **Step 1: 실패하는 테스트를 쓴다(`render.test.mjs`).**
  - `render escapes`: 원고 body에 `<img src=x onerror=alert(1)>`를 넣으면 결과 HTML에 `<img`가 없고 `&lt;img`가 있다.
  - `options only for owner`: WAIT 카드를 `isOwner:false`로 그리면 `data-act="go"` 버튼이 없고, true로 그리면 있다.
  - `approve card buttons`: E7 카드에 `승인`, `수정 요청` 버튼이 있다.
  - `concept card has refresh`: P1 WAIT 카드에 `새 후보 3개 다시 받기`가 있다.
  - `error card retry`: ERROR 카드에 `다시 시도`가 있다.
  - `reader paragraphs`: 빈 줄로 나뉜 본문이 `<p>` 여러 개가 된다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: `render.js`를 구현한다.**
- [ ] **Step 4: 통과를 확인한다.**
- [ ] **Step 5: `tools/make_faces.py`로 이미지를 만든다.**
  - 각 원본에서 얼굴 중심을 정사각형으로 자르고 256px JPEG(품질 85)로 저장한다.
  - 원본 전체는 가로 720px JPEG로 줄인다.
  - 자를 위치는 원본을 보고 정해서 스크립트 안 표에 적는다.
  - 결과 얼굴 4장을 Read로 열어 얼굴이 가운데 오는지 눈으로 확인한다.
- [ ] **Step 6: `index.html`과 `main.js`를 쓴다.**
  - 첫 화면은 spec 5절의 리포트 카드형이다.
  - 탭은 홈 · 원고 · 설정집 · 팀이고, `#home` `#episodes` `#bible` `#team` 해시로 오간다.
  - 홈 빈 상태에서는 상황에 맞는 버튼을 보여준다.
    - 기획 전: "작품 기획 시작"
    - 연재 중: "N화 시작"
    - 늘: [팀원에게 지시]
  - 카드 실행 루프(`main.js`)는 다음과 같다.
    1. RESEARCH: `buildResearchPrompt` → `sample` → `parseResearch`. 형식 오류면 1번 더 요청하고, 그래도 안 되면 ERROR로 둔다. 성공하면 WAIT로 바꾸고 저장한다.
    2. [이대로 진행]: RUN으로 바꾸고 저장한다 → `buildExecutePrompt` → `sample` → `parseExecute` → 결과 문서들을 저장한다 → 분량 확인이 필요한 단계(E2, E3F, E3D, E4, E5R)는 `checkLength`로 잰다. 분량 실패면 같은 단계를 1번 더 자동으로 실행하고, 그래도 실패면 `lengthOk:false`로 본다. → 카드를 DONE으로 저장한다 → `nextSteps` → 새 카드를 만들어 저장한다.
    3. auto 카드는 생기자마자 2번 실행으로 들어간다. E3·E5는 조사 없이 실행한다.
    4. approve 카드는 버튼으로 결과를 정해 `nextSteps`에 넘긴다.
       - E7 승인: `episodes/{ep}.status = '승인'`
       - P4 승인: `project/state.phase = '연재'`
  - `sample` 호출은 `modelTier:'complex'`로 하고, 초고와 편집은 `onText`로 진행 글자 수를 보여준다.
  - 사장님이 아니거나 `db`가 null이면 안내 화면만 보여준다.
  - 화면을 열 때 `isStale`인 카드는 ERROR("중단됨")로 바꿔 보여준다.
  - 디자인은 무협 작가실 콘셉트다. 한지 느낌의 밝은 바탕, 먹색 글자, 붉은 낙관색 강조, 제목은 명조 계열 Google Font로 한다. 어두운 모드도 지원한다.
- [ ] **Step 7: 실행: `node --test tests/js/`.** 기대 결과: 전부 통과.
- [ ] **Step 8: artifact-emulator 스킬로 index.html을 열어 확인한다.** 휴대폰 폭과 데스크톱 폭에서 스크린샷을 찍고 콘솔 오류를 본다. 저장 공간이 없는 상태에서도 오류 없이 안내 화면이 나와야 한다.
- [ ] **Step 9: `git status`로 확인한다.**

### Task 6: 게시, 기능 선언, 초기 데이터

- [ ] **Step 1: `publish_files`로 `app/` 아래 파일을 올린다.**
  - 제목은 "무협 작가실", 아이콘은 "book"이다.
  - slug와 url을 `app/ARTIFACT.md`에 적는다.
- [ ] **Step 2: `declare_capabilities`로 `sample`, `user`, `db`를 선언한다.**
  - db 규칙은 `cards`, `project`, `planning`, `notes`, `bible`, `episodes`, `reviews`, `market` 각각에 read·write를 owner로 둔다.
  - `read_declaration`으로 저장된 값을 확인한다.
- [ ] **Step 3: `db_write`로 초기 데이터를 넣는다.**
  - `project/state = {phase:'기획', episode:0, title:''}`
  - `bible/*`는 저장소 `bible/*.md`의 현재 본문으로 채운다.
  - `planning/*`는 빈 틀 본문으로 채운다.
  - `db_get`으로 `project/state`와 `bible/style`을 읽어 확인한다.
- [ ] **Step 4: 게시 결과를 확인한다.** artifact-emulator로 게시된 페이지를 열어 콘솔 오류가 없는지 본다.

### Task 7: 주간 시장 조사 예약 작업

- [ ] **Step 1: `create_trigger`로 예약 작업을 만든다.**
  - 이름은 "무협 작가실 시장 조사"다.
  - 실행 시각은 cron `CRON_TZ=Asia/Seoul 41 9 * * 1`(월요일 오전 9:41, 붐비는 시간 회피 규칙 적용)로 둔다.
  - 프롬프트(단독으로 읽혀도 되게) 내용은 다음과 같다.
    - 요즘 한국 무협 웹소설의 인기 설정·전개·연재 플랫폼 경향을 인터넷으로 조사한다.
    - 1,500자 안팎의 한국어 메모와 출처 URL을 만든다.
    - Task 6의 slug에 `db_write`로 `market/{ISO 주차}` 문서 `{text, sources, createdAt}`를 쓴다.
    - 다른 문서나 저장소는 건드리지 않는다.
- [ ] **Step 2: `list_triggers`로 등록을 확인한다.** 승인 설정(permission_mode)이 어떻게 됐는지 기록한다.
- [ ] **Step 3: 첫 메모를 바로 받기 위해 `fire_trigger`로 한 번 실행한다.** 이후 `db_get`으로 `market/` 문서가 생겼는지 확인한다. 실행이 끝나기 전에 확인하지 못하면 다음 대화로 미루고 기록한다.

### Task 8: 저장소 문서 정리

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `tests/test_repo_structure.py`
- Create: `docs/app-sync.md`

- [ ] **Step 1: 테스트를 추가한다.**
  - `test_app_files_exist`: `app/index.html`, `app/main.js`, `app/lib/{length,flow,prompts,cards,render}.js`, 얼굴 이미지 4장이 있다.
  - `test_claude_md_mentions_app`: CLAUDE.md에 `무협 작가실`과 `docs/app-sync.md`가 있다.
  - `test_sync_doc_paths`: `docs/app-sync.md`에 Task 5 저장 공간 경로 8개(`project/state`, `cards/`, `planning/`, `notes/`, `bible/`, `episodes/`, `reviews/`, `market/`)가 모두 있다.
- [ ] **Step 2: 실패를 확인한다.** 실행: `python3 -m pytest -q`
- [ ] **Step 3: 문서를 쓴다.**
  - **`docs/app-sync.md`:** "푸시" 때 Claude가 하는 절차를 적는다. db_list·db_get으로 읽고, 저장소 파일로 바꿔 쓰고, `check_episode.py`와 테스트를 돌리고, 커밋·PR·합치기를 한다. 경로 대응표도 넣는다.
  - **CLAUDE.md:** 일하는 곳은 앱이 기본이고, 대화창 흐름은 앱을 쓰기 전 예비라고 적는다. 앱 링크, 동기화 문서 위치, 시장 조사 예약 작업도 적는다.
  - **README:** "작업실" 줄을 추가한다. 앱은 사장님 전용이고 외부 공개는 이 저장소라고 적는다.
- [ ] **Step 4: 실행: `python3 -m pytest -q && node --test tests/js/`.** 기대 결과: 전부 통과.

### Task 9: 마무리 확인

- [ ] **Step 1: 실행: `python3 -m pytest -q && node --test tests/js/`.** 결과를 사장님께 보여준다.
- [ ] **Step 2: 게시된 앱에서 사장님과 실제로 확인한다.**
  1. "작품 기획 시작"을 누른다.
  2. 윤서경 카드가 조사 중 → 결정 대기로 바뀌는지 본다.
  3. 옵션 3개와 추천이 보이는지 본다.
  4. 첫 호출에서 Claude 사용 동의 창이 뜨는지 본다.

  이 단계는 사장님이 직접 눌러야 하므로, 안내 메시지와 함께 요청한다.
- [ ] **Step 3: "커밋"·"푸시" 승인을 선택형 질문 창으로 받는다.**
