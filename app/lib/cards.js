import { STEPS } from './flow.js';
import { checkLength } from './length.js';

export const STATUS = { RESEARCH: '조사중', WAIT: '결정대기', RUN: '실행중', DONE: '완료', ERROR: '오류' };
export const STALE_MS = 10 * 60 * 1000;
const ROLES = ['planner', 'writer', 'editor', 'guardian'];

export function newCard({ step, episode = null, fixRounds = 0, role, after, directive, target }, now) {
  const def = STEPS[step];
  if (!def) throw new Error(`알 수 없는 단계: ${step}`);
  const status = step === 'DIRECT' ? STATUS.RESEARCH
    : def.mode === 'options' ? STATUS.RESEARCH
    : def.mode === 'auto' ? STATUS.RUN
    : STATUS.WAIT;
  const card = {
    id: `c${now}${Math.random().toString(36).slice(2, 6)}`,
    step, role: role || def.role, episode, fixRounds, status,
    createdAt: now, updatedAt: now,
  };
  if (after) card.after = after;
  if (directive) card.directive = directive;
  if (target) card.target = target;
  return card;
}

export function isStale(card, now) {
  return (card.status === STATUS.RUN || card.status === STATUS.RESEARCH) && now - card.updatedAt > STALE_MS;
}

const RANK = { [STATUS.WAIT]: 0, [STATUS.ERROR]: 1, [STATUS.RESEARCH]: 2, [STATUS.RUN]: 2 };

export function pickCurrent(cards) {
  const open = cards.filter((c) => c.status !== STATUS.DONE);
  if (!open.length) return null;
  return open.sort((a, b) => (RANK[a.status] - RANK[b.status]) || (a.createdAt - b.createdAt))[0];
}

export function teamStatus(cards) {
  const out = Object.fromEntries(ROLES.map((r) => [r, '대기 중']));
  const word = { [STATUS.WAIT]: '결정대기', [STATUS.ERROR]: '오류', [STATUS.RESEARCH]: '일하는 중', [STATUS.RUN]: '일하는 중' };
  const prio = { 결정대기: 3, 오류: 2, '일하는 중': 1, '대기 중': 0 };
  for (const c of cards) {
    if (!ROLES.includes(c.role) || !word[c.status]) continue;
    if (prio[word[c.status]] > prio[out[c.role]]) out[c.role] = word[c.status];
  }
  return out;
}

export function episodeId(n) {
  return `ep${String(n).padStart(3, '0')}`;
}

const AUTO_LENGTH = new Set(['E2', 'E3F', 'E3D', 'E4', 'E5R']);
export function needsAutoLengthFix(step) {
  return AUTO_LENGTH.has(step);
}

export function lengthNote(body) {
  const { n, diff } = checkLength(body);
  const gap = diff < 0 ? `${(-diff).toLocaleString('ko-KR')}자 부족` : diff > 0 ? `${diff.toLocaleString('ko-KR')}자 초과` : '기준 안';
  return `현재 본문 분량: ${n.toLocaleString('ko-KR')}자(공백 포함), 기준 4,500~6,000자 대비 ${gap}.`;
}

export function pumpActions(cards, now, inFlight, meta = {}) {
  if (meta.fromCache) return [];
  const acts = [];
  for (const c of cards) {
    if (inFlight.has(c.id)) continue;
    if (isStale(c, now)) acts.push({ type: 'stale', card: c });
    else if (c.status === STATUS.RESEARCH) acts.push({ type: 'research', card: c });
    else if (c.status === STATUS.RUN && STEPS[c.step]?.mode === 'auto' && !c.choice) acts.push({ type: 'auto', card: c });
  }
  return acts;
}
