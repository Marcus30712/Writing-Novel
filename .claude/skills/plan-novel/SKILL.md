---
name: plan-novel
description: 사장님이 "작품 기획 시작"처럼 새 작품의 콘셉트·줄거리·설정집을 만들자고 할 때 쓴다. 플래너와 가디언을 차례로 불러 planning/과 bible/을 채운다.
---

# 작품 기획 흐름

모든 안내와 질문은 한국어로, 쉬운 말로 한다. 사장님 결정은 AskUserQuestion(선택형 질문 창)으로 받는다.

## 1. 콘셉트 후보
- `planner` 서브에이전트를 불러 `planning/concepts.md`에 콘셉트 3개와 추천을 쓰게 한다.
- 사장님께 세 후보를 요약해 보여준다. 제목 후보, 한 줄 소개, 장단점을 넣는다.

## 2. 사장님 선택
- AskUserQuestion으로 고르게 한다. 선택지는 후보 1~3이고, 추천 후보 라벨 끝에 "(추천)"을 붙인다.
- 사장님은 "수정 요청"을 직접 입력할 수도 있다. 수정 요청이 오면 1로 돌아가 `planner`에게 반영시킨다.
- 선택 결과를 `planning/concepts.md`의 "사장님 선택"에 적는다.

## 3. 줄거리와 구성표
- `planner`를 불러 `planning/synopsis.md`와 1권(약 25화) `planning/outline.md`를 쓰게 한다.

## 4. 설정집 초안
- `guardian`을 불러 줄거리와 구성표를 바탕으로 다음 파일을 채우게 한다.
  - `bible/world.md`
  - `bible/factions.md`
  - `bible/characters.md`
- `bible/timeline.md`는 비워 둔다. 승인된 회차만 기록하기 때문이다.

## 5. 사장님 승인
- 줄거리 요약, 1권 구성표, 주요 인물과 무공 경지를 짧게 보여준다.
- AskUserQuestion으로 "승인 / 수정 필요"를 받는다.
- 수정이면 해당 단계로 돌아간다.

## 6. 저장
- 커밋은 따로 승인을 받는다. AskUserQuestion으로 "커밋 / 푸시 / 나중에"를 묻는다.
  - "커밋": 작업 브랜치에 커밋한다.
  - "푸시": 커밋하고 푸시한 뒤, PR을 만들어 main에 합친다.
