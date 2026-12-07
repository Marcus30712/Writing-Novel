// 단계별 모델 배정 (사장님 결정, 2026-12-07). effort는 모두 medium.
// 글맛이 갈리는 단계는 Opus, 꼼꼼한 확인·정리는 Sonnet, 짧은 형식 기록은 Haiku.
export const OPUS = 'claude-opus-5-5';
export const SONNET = 'claude-sonnet-5-5';
export const HAIKU = 'claude-haiku-5-5';
export const EFFORT = 'medium';

const RESEARCH = { P1: OPUS };
const EXECUTE = { P1: OPUS, P2: OPUS, E2: OPUS, E4: OPUS, E6: HAIKU, E8: HAIKU };

export function modelFor(step, phase) {
  const table = phase === 'research' ? RESEARCH : EXECUTE;
  return { model: table[step] || SONNET, effort: EFFORT };
}

export function modelLabel(id) {
  const m = /claude-(opus|sonnet|haiku|fable|mythos)-(\d+)-(\d+)/.exec(String(id || ''));
  if (!m) return id ? String(id) : '알 수 없음';
  return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}`;
}
