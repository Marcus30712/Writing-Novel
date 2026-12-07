# 공개 페이지·원고 열쇠·README 카드뉴스 작업 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 팀·작품 소개는 공개하고 원고는 열쇠로 잠그는 GitHub Pages 공개 페이지를 만들고, README를 카드뉴스와 "바로 플레이" 링크로 바꾼다.

**Architecture:**
- 공개 페이지는 `docs/`(GitHub Pages 소스)에 둔 정적 페이지다. 데이터는 `docs/data/public.json`과 `docs/data/sealed/*.json`을 읽는다.
- 잠금과 열기는 `docs/lib/seal.js` 하나를 브라우저와 Node가 함께 쓴다.
- GitHub 반영 때는 앱 저장 공간을 저장소 밖 임시 폴더의 `export.json` 한 파일로 내려받는다. 이어서 `tools/build-public.mjs`가 공개·잠금 파일을 만들고, `tools/check-public.mjs`가 새는 곳이 없는지 검사한다.

**Tech Stack:** HTML/CSS, 브라우저 ES 모듈, WebCrypto(RSA-OAEP 2048 + AES-GCM 256), Node 22 `node --test`, Python Playwright(카드 스크린샷), pytest(저장소 구성 검사)

**Spec:** `docs/superpowers/specs/2026-12-07-public-page-design.md`

## Global Constraints

- 화면과 문서는 한국어로 쓰고 쉬운 말을 쓴다.
- 공개해도 되는 것은 팀 소개, 작품 제목과 한 줄 소개(`project/state.title`, `pitch`), 단계, 승인된 회차 번호, 갱신일이다. 나머지(원고, 회차 제목, 설정집, 기획 문서, 기획 메모, 팀 보고)는 잠근다.
- 승인되지 않은 회차와 그 기획 메모·팀 보고는 GitHub에 올리지 않는다. 설정집과 기획 문서는 `phase === '연재'`일 때만 잠가 올린다.
- 페이지에서 읽을 수 있는 것은 원고, 설정집, 줄거리·구성표다. 기획 메모와 팀 보고는 잠긴 백업일 뿐이다.
- 개인 열쇠는 저장소, 페이지, 커밋 어디에도 넣지 않는다. 브라우저 저장소 키 이름은 `wnovel.key`다.
- 열쇠가 없는 방문자에게는 "이 원고는 작가실 주인만 볼 수 있어요"만 보여주고, 열쇠 넣는 방법은 안내하지 않는다.
- 커밋, 푸시, GitHub Pages 켜기는 사장님 승인(선택형 질문 창) 후 마지막에 한 번 한다.
- 페이지 주소는 `https://marcus30712.github.io/Writing-Novel/`이다.

## Review Focus

1. **틀린 열쇠이거나 잠긴 파일 하나가 깨짐:** 열리는 원고는 그대로 보이고, 안 열리는 카드만 "열쇠가 맞지 않아요"로 표시돼야 한다. → Task 4 `partial open` 테스트
2. **회차 제목이나 본문이 공개 파일에 섞임:** `public.json`에 title·body가 들어가면 안 된다. → Task 2 `public has no secrets` 테스트, Task 3 검사 도구
3. **기획 전 상태(phase 기획):** 설정집·기획 잠금 파일이 만들어지면 안 되고, 페이지는 "작품 준비 중"을 보여야 한다. → Task 2 `planning phase seals nothing`, Task 4 `preparing intro`
4. **원고에 HTML이 섞임:** 열쇠로 연 원고와 설정집의 HTML은 글자로 보여야 한다. → Task 4 `reader escapes`
5. **개인 열쇠가 저장소에 들어감:** 검사 도구가 개인 열쇠 형식(`MIIE` 로 시작하는 긴 base64)을 찾아 실패해야 한다. → Task 3 `detects private key`

---

### Task 1: 잠금 모듈

**Files:**
- Create: `docs/lib/seal.js`, `tests/js/seal.test.mjs`

**Interfaces:**
- Produces (CX 오피스 `lib/seal.js`와 같은 형식):
  - `export async function makeKeyPair(): Promise<{publicKey: string, privateKey: string}>` (base64 spki / pkcs8)
  - `export async function sealJson(value, publicKeyB64): Promise<{key, iv, data}>`
  - `export async function openJson(sealed, privateKeyB64): Promise<any>` (틀린 열쇠면 throw)

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `round trip`: `openJson(await sealJson({a:'한글'}, pub), priv)`가 `{a:'한글'}`이다.
  - `wrong key throws`: 다른 열쇠 쌍의 priv로 열면 reject된다.
  - `sealed hides text`: `JSON.stringify(sealed)`에 `한글`이 없다.
- [ ] **Step 2: 실행: `sh -c 'node --test tests/js/*.test.mjs'`.** 기대 결과: seal 테스트 실패.
- [ ] **Step 3: `docs/lib/seal.js`를 구현한다.** CX 오피스 구현을 그대로 옮긴다.
- [ ] **Step 4: 실행해서 전부 통과하는지 확인한다.**

### Task 2: 공개·잠금 파일 만들기

**Files:**
- Create: `tools/lib/publish.mjs`, `tools/build-public.mjs`, `tests/js/publish.test.mjs`

**Interfaces:**
- Consumes: Task 1 `sealJson`
- 내보내기 파일 형식(`export.json`, 저장소 밖):

  ```
  { state: {phase, episode, title, pitch?},
    episodes: {epNNN: {title, status, body}},
    bible: {style|world|factions|characters|timeline: {text}},
    planning: {concepts|synopsis|outline: {text}},
    notes: {epNNN: {text, newBigElements}},
    reviews: {epNNN: {...}} }
  ```

  앱 저장 공간 문서를 그대로 옮긴 모양이다.
- Produces:
  - `export async function buildPublic(exp, publicKey, today: string): Promise<{publicJson: object, sealed: Array<{name: string, content: object}>}>`
    - `publicJson = {title, pitch, phase, approved: number[], updated: today}`
      - `title`과 `pitch`는 phase가 `연재`일 때만 넣고, 아니면 `''`로 둔다.
      - `approved`는 status `승인`인 회차 번호를 오름차순으로 담는다.
    - `sealed` 항목은 `{name: 'ep003.json', content: {id:'ep003', kind:'episode', sealed}}` 모양이다. kind는 `episode|bible|planning|notes|reviews`이고, 파일 이름은 각각 `epNNN.json`, `bible.json`, `planning.json`, `notes-epNNN.json`, `reviews-epNNN.json`이다.
    - 잠금 내용은 다음과 같다.
      - episode: `{title, status, body}`
      - bible: `{style, world, factions, characters, timeline}` (text 문자열)
      - planning: `{concepts, synopsis, outline}`
      - notes: `{text}`
      - reviews: 원본 객체
  - CLI `node tools/build-public.mjs <export.json> [--out docs/data]`
    - `key.json`의 `publicKey`를 쓴다.
    - `public.json`을 쓰고 `sealed/`를 통째로 다시 만든다(이전 파일 삭제).
    - "공개 1개, 잠금 N개를 썼습니다"를 출력한다.

- [ ] **Step 1: 실패하는 테스트를 쓴다(테스트용 열쇠 쌍은 테스트 안에서 만든다).**
  - `only approved episodes`: ep001 승인, ep002 초고, notes·reviews가 둘 다 있으면, sealed 이름은 ep001·notes-ep001·reviews-ep001 등이고 ep002 관련 이름은 없다. approved는 `[1]`이다.
  - `planning phase seals nothing`: phase `기획`이면 bible·planning 잠금이 없고, title·pitch는 `''`다.
  - `serial phase seals bible and planning`: phase `연재`이면 bible.json·planning.json이 있고, 열면 world 등이 원문과 같다.
  - `public has no secrets`: `JSON.stringify(publicJson)`에 회차 제목·본문 문자열이 없다.
  - `opens back`: ep001.json을 열면 `{title, status:'승인', body}`가 원문과 같다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 구현한다.**
- [ ] **Step 4: 통과를 확인한다.**

### Task 3: 새는지 검사

**Files:**
- Create: `tools/lib/leaks.mjs`, `tools/check-public.mjs`, `tests/js/leaks.test.mjs`

**Interfaces:**
- Produces:
  - `export function pickSecrets(exp): string[]`
    - 회차마다 제목과 본문 문장 최대 5개(15자 이상, 앞·가운데·끝에서 고루), bible·planning 각 문서에서 15자 이상 줄 최대 5개를 뽑는다. 승인 여부와 상관없이 전부 뽑는다.
  - `export function findLeaks(files: Array<{path, text}>, secrets: string[]): string[]`
    - 문제 설명 목록을 돌려준다. 예: `docs/data/public.json: 원고 문장이 들어 있음`
    - secrets 문자열이 들어 있거나, 개인 열쇠 형식 `/MIIE[A-Za-z0-9+/]{200,}/`이 있으면 문제다.
  - CLI `node tools/check-public.mjs <export.json>`
    - `git ls-files`와 아직 추적되지 않은 파일(`git ls-files --others --exclude-standard`) 중 텍스트 파일을 검사한다.
    - 문제가 없으면 "새는 곳 없음"을 출력하고 종료 코드 0, 있으면 목록을 출력하고 1로 끝낸다.
- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `finds body sentence`: 본문 문장이 들어간 파일 하나가 걸린다.
  - `finds title`: 회차 제목이 들어간 파일이 걸린다.
  - `detects private key`: makeKeyPair의 privateKey가 들어간 텍스트가 걸리고, publicKey만 있으면 걸리지 않는다.
  - `clean passes`: 잠긴 파일과 public.json만 있으면 `[]`다.
  - `short lines ignored`: 15자 미만 문장은 secrets에 들어가지 않는다.
- [ ] **Step 2: 실패 → Step 3: 구현 → Step 4: 통과를 확인한다.**

### Task 4: 공개 페이지

**Files:**
- Create: `docs/index.html`, `docs/site.js`, `docs/lib/view.js`, `docs/img/` (app/img의 얼굴·팀 그림 8장 복사), `docs/data/public.json` (임시 초기값 `{title:'',pitch:'',phase:'기획',approved:[],updated:''}`), `tests/js/view.test.mjs`

**Interfaces:**
- Consumes: Task 1 `openJson`
- Produces (`docs/lib/view.js`, 순수 함수):
  - `esc(s)`, `markdownHTML(text)`: app/lib/render.js와 같은 동작이다. 공개 페이지는 docs/만 서비스되므로 복사본을 쓴다.
  - `introHTML(pub)`: phase가 `기획`이거나 title이 비면 "작품 준비 중"을 보여준다. 그렇지 않으면 제목, 한 줄 소개, "N화 승인 · 갱신일"을 보여준다.
  - `episodeListHTML(pub, opened: Map<number, {title, status, body}|'bad'>)`: 회차마다 카드 하나를 만든다.
    - 열리지 않았으면 자물쇠와 `N화`, 그리고 "이 원고는 작가실 주인만 볼 수 있어요"를 보여준다.
    - 'bad'면 "열쇠가 맞지 않아요. 설정에서 다시 넣어 주세요."를 보여준다.
    - 열렸으면 `N화 · 제목` 링크(`#ep-N`)를 보여준다.
  - `readerHTML(n, ep, hasPrev, hasNext)`: 이전·다음 링크를 둔다.
  - `bibleHTML(bible, planning)`: 설정집 5칸과 줄거리·구성표를 `<details>`로 보여준다.
  - `teamHTML()`: 팀 4명. 문구는 `team/README.md` 내용 요약이다.
- `site.js`:
  1. 로드 때 `data/public.json`을 fetch한다.
  2. 열쇠(`localStorage['wnovel.key']`, try/catch)가 있으면 `data/sealed/epNNN.json`(approved의 회차만)과 `bible.json`, `planning.json`을 fetch해서 openJson으로 연다. 각각 실패해도 다른 것은 계속 연다.
  3. 탭은 `#home`(소개+원고 목록), `#ep-N`(읽기), `#team`, `#settings`다. 설정집은 열쇠가 있고 열렸을 때만 홈 아래에 나온다.
  4. 설정 탭에는 원고 열쇠 칸(textarea, [저장], [지우기], "이 브라우저에만 저장돼요")과 테마 선택(시스템/밝게/어둡게, `wnovel.theme`)을 둔다.
- 디자인은 앱(app/index.html)의 색과 글꼴 변수를 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `preparing intro`: phase 기획이면 `작품 준비 중`이 나온다.
  - `intro shows title pitch`: 연재·title·pitch가 있으면 둘 다 나오고, `3화 승인`이 나온다.
  - `locked cards hide titles`: opened가 비어 있으면 카드마다 `주인만 볼 수 있어요`가 나오고 `#ep-` 링크가 없다.
  - `partial open`: opened가 `{1:{title:'첫 칼'}, 2:'bad'}`이면 `첫 칼` 링크와 `열쇠가 맞지 않아요`가 함께 나온다.
  - `reader escapes`: body에 `<img onerror>`가 있으면 결과에 `&lt;img`가 있다.
  - `reader nav`: hasPrev·hasNext에 따라 `#ep-` 이전·다음 링크 수가 맞다.
- [ ] **Step 2: 실패 → Step 3: 구현(view.js, site.js, index.html, 이미지 복사) → Step 4: 통과를 확인한다.**
- [ ] **Step 5: 화면을 확인한다.** `python3 -m http.server`로 docs/를 띄우고 Playwright로 390px 폭 스크린샷 세 장을 찍는다.
  - ① 열쇠 없음(초기 public.json)
  - ② 테스트용 열쇠 쌍으로 만든 샘플 데이터(임시 폴더, 연재 2화)를 열쇠 없이 본 화면
  - ③ 같은 샘플을 열쇠를 넣고 본 화면과 읽기 화면

  스크린샷을 열어 본다. 샘플은 임시 폴더에서만 쓰고 docs/에 남기지 않는다.

### Task 5: 앱의 한 줄 소개 저장

**Files:**
- Create: `app/lib/concept.js`, `tests/js/concept.test.mjs`
- Modify: `app/main.js` (P1 applyResult)

**Interfaces:**
- Produces: `export function conceptState(concepts): {title: string, pitch: string}`. concepts[0](사장님이 고른 콘셉트)의 title·pitch를 쓰고, 없으면 `''`다.
- [ ] **Step 1: 테스트를 쓴다.**
  - `picks first`: `conceptState([{title:'가',pitch:'나'},{title:'x'}])`가 `{title:'가',pitch:'나'}`다.
  - `empty safe`: `conceptState([])`가 `{title:'',pitch:''}`다.
- [ ] **Step 2: 실패 → Step 3: 구현하고, main.js P1에서 `merge('project/state', conceptState(out.concepts))`를 쓴다 → Step 4: 통과를 확인한다.**
- [ ] **Step 5: 앱을 다시 올린다.** `publish_files`로 slug `8be00af7-ce8e-41f2-867a-2d9d350c8d61`에 `main.js`와 `lib/concept.js`를 올린다. base_version은 get_artifact로 확인한다.

### Task 6: 열쇠 만들기와 첫 공개 데이터

**Files:**
- Create: `tools/make-keys.mjs`, `docs/data/key.json`
- Modify: `docs/data/public.json`

- [ ] **Step 1: `tools/make-keys.mjs <비밀 폴더>`를 쓴다.**
  - `makeKeyPair()`로 열쇠 쌍을 만든다.
  - 공개 열쇠는 `docs/data/key.json`(`{publicKey}`)에 쓴다.
  - 개인 열쇠는 인자로 받은 저장소 밖 폴더의 `private-key.txt`(권한 600)에만 쓴다.
  - 인자 폴더가 저장소 안이면 거부한다.
- [ ] **Step 2: 실행한다.** `node tools/make-keys.mjs /tmp/wn-secret`
- [ ] **Step 3: 앱 저장 공간을 내려받는다.** db_list·db_get으로 `/tmp/wn-export/export.json`을 만들고 `build-public.mjs`를 실행한다. 지금은 기획 단계라 잠금 파일이 0개이고 public.json만 바뀐다.
- [ ] **Step 4: 실행: `node tools/check-public.mjs /tmp/wn-export/export.json`.** 기대 결과: "새는 곳 없음".
- [ ] **Step 5: 개인 열쇠 전달은 Task 9 마지막으로 미룬다.** 푸시가 승인돼 페이지가 켜진 뒤에 한 번 보내고, 사본을 지운다.

### Task 7: README 카드뉴스

**Files:**
- Create: `tools/cards/card.css`, `tools/cards/card-01.html` ~ `card-04.html`, `tools/cards/render.py`, `docs/img/card-01.png` ~ `card-04.png`

- [ ] **Step 1: 카드 HTML 4장을 쓴다.** 크기는 1080×1080이다. ②~③은 README에서 나란히 놓이므로 1080×1350으로 해도 된다. 앱 색·글꼴(로컬 Noto Serif/Sans CJK KR)을 쓰고, 문구는 spec 10절대로 한다.
  - ① 무협 작가실 소개와 바로 플레이
  - ② 팀 4명(얼굴 `app/img/face-*.jpg`)
  - ③ 조사 → 옵션 → 사장님 선택 → 실행 → 승인
  - ④ 잠긴 원고와 열쇠
- [ ] **Step 2: `render.py`로 PNG를 만든다.** Playwright로 각 HTML을 열어 스크린샷한다.
- [ ] **Step 3: PNG 4장을 Read로 열어 확인한다.** 글자가 잘리거나 겹치지 않아야 하고, 한글 글꼴이 나와야 한다.

### Task 8: README·CLAUDE.md·반영 절차·예비 흐름 정리

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `docs/app-sync.md`, `.claude/skills/plan-novel/SKILL.md`, `.claude/skills/write-episode/SKILL.md`, `tests/test_repo_structure.py`

- [ ] **Step 1: 테스트를 추가하고 기존 테스트를 고친다.**
  - `test_readme_card_news`: README 첫 10줄 안에 `https://marcus30712.github.io/Writing-Novel/`과 `바로 플레이`가 있고, `docs/img/card-01.png`~`04`가 모두 있다. 각 카드 이미지 파일이 존재한다.
  - `test_readme_links_team`(기존)은 README에 팀 그림 경로를 요구한다. 카드뉴스로 바뀌므로 "네 이름이 있다"로만 남기고, 그림 경로 검사는 `team/README.md`로 옮긴다.
  - `test_fallback_marked_unused`: 두 SKILL.md 본문 첫 문단에 `쓰지 않음`이 있고, CLAUDE.md 표에 `쓰지 않음`이 있다.
  - `test_sync_doc_seals`: app-sync.md에 `build-public.mjs`, `check-public.mjs`, `저장소 밖`이 있고, 예전 문구 `| episodes/epNNN.md |` 대응 줄은 없다.
  - `test_no_private_key_in_repo`: 저장소의 모든 추적 파일에 `MIIE`로 시작하는 200자 이상 base64가 없다.
- [ ] **Step 2: 실패를 확인한다.**
- [ ] **Step 3: 문서를 고친다.**
  - **README:** 맨 위 링크 다음에 카드 4장을 놓는다(1장 크게, 2·3장 나란히 49%, 4장 크게). 이어서 짧은 소개 세 줄, "더 보기"(팀 소개, 운영 규칙 CLAUDE.md, 설계 문서)를 둔다.
  - **CLAUDE.md:** "공개 페이지와 원고 열쇠" 절을 추가한다. 예비 흐름 표 줄에는 "(쓰지 않음 — 원고를 평문으로 올림)"을 붙인다.
  - **app-sync.md:** spec 8절 절차로 바꿔 쓴다.
  - **두 SKILL.md:** 맨 앞에 쓰지 않는다는 안내를 넣는다.
- [ ] **Step 4: 실행: `python3 -m pytest -q && sh -c 'node --test tests/js/*.test.mjs'`.** 기대 결과: 전부 통과.

### Task 9: 마무리

- [ ] **Step 1: 테스트를 모두 실행하고, `check-public.mjs`로 새는 곳이 없는지 확인한다.**
- [ ] **Step 2: 검토자 한 명이 전체를 검토하게 한다.**
- [ ] **Step 3: "커밋"·"푸시" 승인을 받는다.** 푸시에는 GitHub Pages 켜기(`main` /docs)가 포함된다. 푸시 뒤 Pages API로 상태를 확인한다.
- [ ] **Step 4: 개인 열쇠를 전달한다.** 사장님께 개인 열쇠와 넣는 방법을 한 번 보내고, `/tmp/wn-secret`을 지운다.
