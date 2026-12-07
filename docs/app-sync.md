# 무협 작가실 → GitHub 반영 절차 (잠금 반영)

앱(무협 작가실)의 저장 공간이 원본이다. 반영은 앱 → GitHub 한쪽 방향으로만 한다. 사장님이 대화창에서 반영을 요청하고 선택형 질문 창에서 "푸시"를 승인했을 때만 진행한다.

**공개되는 것:** 팀 소개, 작품 제목과 한 줄 소개, 승인된 회차 번호
**잠기는 것:** 원고(회차 제목 포함), 설정집, 줄거리·구성표, 회차 기획 메모, 팀 보고

- 앱 slug: `8be00af7-ce8e-41f2-867a-2d9d350c8d61` (`app/ARTIFACT.md` 참고)
- 공개 열쇠: `docs/data/key.json`. 개인 열쇠는 사장님 브라우저에만 있고 저장소에 넣지 않는다.

## 절차

1. **내려받기.** `db_list`·`db_get`(claude-artifacts 도구)으로 앱 문서를 읽어 **저장소 밖** 임시 폴더에 `export.json` 한 파일로 쓴다(예: `/tmp/wn-export/export.json`). 모양은 이렇다.

   ```
   { state, episodes: {epNNN: {title, status, body}}, bible: {style|world|factions|characters|timeline: {text}},
     planning: {concepts|synopsis|outline: {text}}, notes: {epNNN: {...}}, reviews: {epNNN: {...}} }
   ```

   앱 저장 공간 경로와의 대응: `project/state` → state, `episodes/` → episodes, `bible/` → bible, `planning/` → planning, `notes/` → notes, `reviews/` → reviews. `cards/`(작업 기록), `market/`(주간 시장 메모), `episodes`의 `beforeEdit` 필드는 넣지 않는다.
2. **분량 확인.** 승인된 회차마다 임시 폴더에 `# N화. 제목` / `상태: 승인` / 본문 형식으로 써서 `python3 tools/check_episode.py`로 잰다. 벗어나면 PR 설명에 적는다.
3. **잠그기.** `node tools/build-public.mjs /tmp/wn-export/export.json`을 실행한다.
   - `docs/data/public.json`을 쓰고, `docs/data/sealed/`를 새로 만든다.
   - 승인된 회차와 그 기획 메모·팀 보고만 잠가 올린다.
   - 설정집·기획 문서는 단계가 `연재`일 때만 잠가 올린다.
4. **새는지 검사.** `node tools/check-public.mjs /tmp/wn-export/export.json`을 실행한다. "새는 곳 없음"이 나와야 한다.
5. **테스트.** `python3 -m pytest -q`와 `sh -c 'node --test tests/js/*.test.mjs'`를 실행한다.
6. **반영.** 작업 브랜치에 커밋하고 푸시한 뒤, PR을 만들어 main에 합친다. 끝나면 임시 폴더를 지운다.

## 주의

- 저장소의 `episodes/`, `bible/`, `planning/`, `reviews/` 폴더에는 빈 틀만 둔다. 실제 내용을 평문으로 쓰지 않는다. 문체 기준(`bible/style.md`)은 원래 공개라 예외다.
- GitHub에서 고친 내용은 앱으로 돌아가지 않는다. 내용 수정은 앱의 [팀원에게 지시]로 한다.
- 개인 열쇠를 잃으면 새 열쇠 쌍을 만들고(`node tools/make-keys.mjs <저장소 밖 폴더> --force`), 이 절차로 전부 다시 잠근다. 단, 예전 열쇠로 잠근 파일은 git 기록에 남으므로, 열쇠가 남에게 새어 나간 경우에는 다시 잠가도 지난 원고를 보호하지 못한다.
