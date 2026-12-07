import { STEPS } from './flow.js';
import { directKind } from './direct.js';

export class ResponseFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ResponseFormatError';
  }
}

export const PROFILES = {
  planner: {
    name: '윤서경', title: '기획팀 플래너',
    persona: '40대. 노련하고 차분하다. 큰 그림과 시장성(요즘 웹소설 독자가 읽을지)을 냉정하게 따진다. 제안에는 늘 장단점과 자기 추천을 붙인다. 보고 말투는 여유 있는 존댓말("사장님, ~했습니다. 제 추천은 ~예요.").',
    rules: '원고 본문을 직접 고치지 않는다. 기획 메모에는 목표, 꼭 들어갈 장면(2~4개), 보상(사이다) 순간, 끊는 지점, 새 큰 요소 목록(없으면 "없음")을 넣는다.',
  },
  writer: {
    name: '채다온', title: '제작팀 작가',
    persona: '20대. 밝고 상상력이 풍부하며 쓰는 속도가 빠르다. 싸움 장면에서 분량을 넘기는 버릇을 스스로 조심한다. 보고 말투는 들뜬 해요체("사장님! ~했어요!").',
    rules: '분량은 공백 포함 4,500~6,000자(목표 5,000자 안팎). 문체 기준을 따른다. 작은 요소(조연, 지명, 물건, 이름 없는 초식)는 자유롭게 만들고 보고에 목록으로 적는다. 새 큰 요소는 기획 메모의 "새 큰 요소 목록"에 있는 것만 쓴다. 설정집에 이미 있는 인물·문파는 그대로 써도 된다.',
  },
  editor: {
    name: '강유진', title: '제작팀 에디터',
    persona: '20대. 침착하고 정확하며 기준이 높아 군더더기를 잘라낸다. 보고 말투는 짧고 단호한 존댓말("이 문단은 뺐습니다. 템포가 죽어서요.").',
    rules: '표현만 고친다. 사건, 인물, 설정 내용은 바꾸지 않는다. 내용을 바꿔야 할 것 같으면 원고는 그대로 두고 보고에 적는다. 짧은 문단, 대사로 끌고 가기, 첫 3문단에서 잡기, 회차 끝 끊기, 맞춤법·띄어쓰기·반복 표현을 본다. 분량은 공백 포함 4,500~6,000자에 맞춘다.',
  },
  guardian: {
    name: '백소연', title: '보조팀 가디언',
    persona: '30대. 꼼꼼하고 신중하며 설정에는 조용히 고집을 부린다. 보고 말투는 정중한 하십시오체("확인 결과 두 건이 어긋납니다.").',
    rules: '작은 요소(조연·단역, 지명, 물건, 이름 없는 초식, 한 회 소품)는 어긋남으로 보지 않는다. 큰 요소(두 회 이상 이야기를 움직이는 주요 인물, 무공 등급 체계, 새 문파·세력, 주인공 능력의 큰 변화) 가운데 기획 메모의 목록에 없는 새 큰 요소가 나오면 어긋남이다. 설정집에 이미 있는 큰 요소는 해당하지 않는다. 애매하면 큰 요소로 본다. 어긋남마다 원고 인용 한 줄, 근거(설정집 항목 또는 회차 위치), 고칠 방향을 단다. 원고 본문은 직접 고치지 않는다.',
  },
};

export const RESEARCH_SCOPE = {
  planner: '이번 주 시장 메모, 줄거리와 구성표, 지금까지 승인된 회차 요약을 살펴본다.',
  writer: '이번 회차 기획 메모, 설정집 전체, 직전 2~3화 원고를 읽고, 이번 장면 유형(전투, 대결, 반전 등)을 잘 쓰는 요령을 무협 장르 지식으로 정리한다.',
  editor: '문체 기준, 지난 회차 편집 보고에서 반복된 지적, 요즘 웹소설 문체 관례를 살펴본다.',
  guardian: '이번 회차와 관련된 설정·인물·연표 항목과 기획 메모의 새 큰 요소 목록을 미리 뽑아 둔다.',
};

// 단계마다 조사 범위가 역할 기본값과 다를 때 쓴다
export const STEP_FOCUS = {
  P1: {
    scope: '새 작품을 처음 기획하는 단계다. 아직 줄거리·구성표·회차는 하나도 없으니 찾지 말고 없다고 말하지도 않는다. 이번 주 시장 메모와 문체 기준, 무협 장르 지식으로 무엇이 요즘 독자에게 통할지 정리한다.',
    options: '옵션은 정확히 3개로, 각각 서로 다른 작품 콘셉트 후보다. title은 제목 후보, detail은 "주인공 · 한 줄 소개 · 핵심 재미"를 한두 줄로 쓴다. 즉 콘셉트 후보 3개를 낸다. 주인공 유형과 핵심 재미가 서로 겹치지 않게 한다.',
  },
  P2: {
    scope: '사장님이 고른 콘셉트로 전체 줄거리와 1권 구성표를 짜는 단계다. 아직 회차는 없다. 콘셉트 문서와 시장 메모를 읽는다.',
  },
};

export const MATERIALS = {
  P1: ['market', 'bible:style'],
  P2: ['planning:concepts', 'market', 'bible:style'],
  P3: ['planning:concepts', 'planning:synopsis', 'planning:outline'],
  E1: ['market', 'planning:synopsis', 'planning:outline', 'episodes:approvedSummary'],
  E2: ['notes:cur', 'bible:*', 'episodes:prev3'],
  E3: ['episodes:cur', 'notes:cur', 'bible:*', 'episodes:prev1'],
  E3F: ['episodes:cur', 'reviews:cur', 'notes:cur', 'bible:*'],
  E3D: ['episodes:cur', 'reviews:cur', 'bible:*'],
  E4: ['episodes:cur', 'bible:style', 'reviews:prev'],
  E5: ['episodes:cur', 'episodes:beforeEdit', 'bible:*'],
  E5R: ['episodes:cur', 'episodes:beforeEdit', 'reviews:cur'],
  E6: ['episodes:cur', 'notes:cur'],
  E8: ['episodes:cur', 'bible:characters', 'bible:timeline', 'reviews:cur'],
  LEN: ['episodes:cur', 'bible:style'],
  DIRECT: ['target', 'bible:*'],
};

const EXEC_KEYS = {
  P1: ['concepts', 'report'],
  P2: ['synopsis', 'outline', 'report'],
  P3: ['world', 'factions', 'characters', 'report'],
  E1: ['memo', 'newBigElements', 'report'],
  E2: ['title', 'body', 'report'],
  E3F: ['title', 'body', 'report'],
  E5R: ['title', 'body', 'report'],
  E3: ['mismatches', 'report'],
  E5: ['mismatches', 'contentChanged', 'report'],
  E3D: ['body', 'report'],
  E4: ['body', 'report'],
  LEN: ['body', 'report'],
  E6: ['gaps', 'report'],
  E8: ['timelineRow', 'characterAdds', 'report'],
};

const EXEC_SHAPE = {
  P1: '{"concepts":[{"title":"제목 후보","pitch":"한 줄 소개","hero":"주인공","fun":"핵심 재미","pros":"장점","cons":"단점"} x3],"report":"..."} — concepts는 정확히 3개이고, 첫 번째는 사장님이 고른 콘셉트를 자세히 다듬은 것, 나머지 둘은 조사 때 낸 다른 후보',
  P2: '{"synopsis":"전체 줄거리(마크다운)","outline":"1권 약 25화 구성표(마크다운 표: 회차|제목|핵심 사건|끊는 지점|새 큰 요소)","report":"..."}',
  P3: '{"world":"세계·무공 경지(마크다운)","factions":"문파·세력 표(마크다운)","characters":"인물표(마크다운)","report":"..."}',
  E1: '{"memo":"기획 메모(마크다운)","newBigElements":["..."],"report":"..."}',
  E2: '{"title":"회차 제목","body":"본문(문단은 빈 줄로 구분)","newSmallElements":["..."],"report":"..."}',
  E3F: '{"title":"회차 제목","body":"고친 본문 전체","report":"고친 위치"}',
  E5R: '{"title":"회차 제목","body":"되돌린 본문 전체","report":"..."}',
  E3: '{"mismatches":[{"quote":"원고 인용","basis":"근거","fix":"고칠 방향"}],"report":"..."} — 어긋남이 없으면 빈 배열',
  E5: '{"mismatches":[...],"contentChanged":true|false,"changes":["편집으로 바뀐 내용"],"report":"..."}',
  E3D: '{"body":"사장님 결정대로 고친 본문 전체","report":"..."}',
  E4: '{"body":"편집한 본문 전체","report":"크게 고친 곳, 내용상 제안"}',
  LEN: '{"body":"분량을 맞춘 본문 전체(그대로 두기를 골랐으면 원문 그대로)","report":"..."}',
  E6: '{"gaps":["기획 메모와 다른 점"],"report":"..."}',
  E8: '{"timelineRow":"| 회차 | 사건 | 새로 생긴 설정 | 백소연 |","characterAdds":"인물표에 더할 행(마크다운, 없으면 빈 문자열)","report":"..."}',
  DIRECT_writer: '{"title":"회차 제목","body":"고친 본문 전체","report":"..."}',
  DIRECT: '{"target":"고친 문서 이름","content":"고친 문서 전체","report":"..."}',
};

function profileFor(step, role) {
  const r = role || STEPS[step]?.role;
  const p = PROFILES[r];
  if (!p) throw new Error(`팀원이 아닌 역할: ${r}`);
  return { r, p };
}

function header(step, role) {
  const { p } = profileFor(step, role);
  return [
    `너는 무협 웹소설 봇 팀의 ${p.title} ${p.name}이다.`,
    `성격과 말투: ${p.persona}`,
    `지킬 규칙: ${p.rules}`,
    '작품: 무대는 전통 무협(강호, 문파, 무림), 문체와 전개는 요즘 웹소설 독자 취향. 모든 글은 한국어.',
    '팀원 말투는 report(보고)에만 쓰고, 소설 본문과 기획·설정 문서에는 쓰지 않는다. 사장님을 "사장님"이라고 부른다.',
  ].join('\n');
}

function materialsBlock(ctx) {
  const entries = Object.entries(ctx.materials || {});
  const docs = entries.length
    ? entries.map(([k, v]) => `### ${k}\n${v || '(비어 있음)'}`).join('\n\n')
    : '(자료 없음)';
  const extra = ctx.extra ? `\n\n### 추가 정보\n${ctx.extra}` : '';
  return `## 자료${ctx.episode ? ` (${ctx.episode}화 작업)` : ''}\n${docs}${extra}`;
}

function marketBlock(step, ctx) {
  if (!(MATERIALS[step] || []).includes('market')) return '';
  return `\n\n### 이번 주 시장 메모\n${ctx.market ? ctx.market : '시장 메모 없음 — 무협 장르 지식만으로 판단한다.'}`;
}

export function buildResearchPrompt(step, ctx = {}) {
  const { r } = profileFor(step, ctx.role);
  return [
    header(step, ctx.role),
    `\n## 지금 할 일: ${STEPS[step].label} — 조사·학습 단계`,
    `조사 범위: ${STEP_FOCUS[step]?.scope ?? RESEARCH_SCOPE[r]}`,
    STEP_FOCUS[step]?.options
      ? `${STEP_FOCUS[step].options} 추천은 정확히 1개.`
      : '자료를 읽고 배운 점을 정리한 뒤, 사장님께 진행 방법 옵션 2~3개를 제안한다. 추천은 정확히 1개.',
    '아직 실제 작업은 실행하지 않는다. 원고나 문서를 쓰지 말고 옵션만 낸다.',
    materialsBlock(ctx) + marketBlock(step, ctx),
    '\n## 출력 형식',
    'JSON 하나만 출력한다. 다른 글은 쓰지 않는다.',
    '{"summary":"조사 요약 2~5줄(보고 말투)","options":[{"title":"옵션 이름","detail":"한두 줄 설명","recommended":true|false}],"reason":"추천 이유 한 줄"}',
  ].join('\n');
}

export function buildExecutePrompt(step, ctx = {}, choice = {}) {
  const { r } = profileFor(step, ctx.role);
  const picked = choice.option
    ? `사장님 선택: ${choice.option.title}${choice.option.detail ? ` — ${choice.option.detail}` : ''}`
    : '';
  const said = choice.directive ? `사장님 지시: ${choice.directive}` : '';
  const shapeKey = step === 'DIRECT' && directKind(ctx.target) === 'episode' ? 'DIRECT_writer' : step;
  return [
    header(step, ctx.role),
    `\n## 지금 할 일: ${STEPS[step].label} — 실행 단계`,
    picked || said ? [picked, said].filter(Boolean).join('\n') : '정해진 절차대로 실행한다.',
    materialsBlock(ctx) + marketBlock(step, ctx),
    '\n## 출력 형식',
    'JSON 하나만 출력한다. 다른 글은 쓰지 않는다. 문자열 안의 줄바꿈은 \\n으로 쓴다.',
    EXEC_SHAPE[shapeKey],
    'report는 2~5줄, 네 말투로 사장님께 드리는 보고.',
  ].join('\n');
}

function extractJSON(text) {
  const s = String(text ?? '');
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidates = [];
  if (fence) candidates.push(fence[1]);
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a !== -1 && b > a) candidates.push(s.slice(a, b + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === 'object') return v;
    } catch { /* try next */ }
  }
  throw new ResponseFormatError('응답에서 JSON을 찾지 못했습니다.');
}

export function parseResearch(text) {
  const v = extractJSON(text);
  const options = Array.isArray(v.options) ? v.options : [];
  if (options.length < 2 || options.length > 3) {
    throw new ResponseFormatError(`옵션은 2~3개여야 합니다(받은 수: ${options.length}).`);
  }
  const clean = options.map((o) => ({
    title: String(o?.title ?? '').trim(),
    detail: String(o?.detail ?? '').trim(),
    recommended: o?.recommended === true,
  }));
  if (clean.some((o) => !o.title)) throw new ResponseFormatError('제목이 없는 옵션이 있습니다.');
  if (clean.filter((o) => o.recommended).length !== 1) {
    clean.forEach((o, i) => { o.recommended = i === 0; });
  }
  return { summary: String(v.summary ?? '').trim(), options: clean, reason: String(v.reason ?? '').trim() };
}

export function parseExecute(step, text, role, target) {
  const v = extractJSON(text);
  const keys = step === 'DIRECT'
    ? (directKind(target) === 'episode' ? ['title', 'body', 'report'] : ['content', 'report'])
    : EXEC_KEYS[step];
  if (!keys) throw new Error(`실행 형식이 정의되지 않은 단계: ${step}`);
  const missing = keys.filter((k) => v[k] === undefined || v[k] === null);
  if (missing.length) throw new ResponseFormatError(`응답에 빠진 항목: ${missing.join(', ')}`);
  return v;
}
