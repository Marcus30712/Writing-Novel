export const STEPS = {
  P1: { role: 'planner', mode: 'options', label: '콘셉트 제안' },
  P2: { role: 'planner', mode: 'options', label: '줄거리·1권 구성표' },
  P3: { role: 'guardian', mode: 'options', label: '설정집 초안' },
  P4: { role: 'owner', mode: 'approve', label: '작품 기획 승인' },
  E1: { role: 'planner', mode: 'options', label: '기획 메모' },
  E2: { role: 'writer', mode: 'options', label: '초고' },
  E3: { role: 'guardian', mode: 'auto', label: '설정 확인' },
  E3F: { role: 'writer', mode: 'auto', label: '설정 수정' },
  E3D: { role: 'guardian', mode: 'options', label: '남은 어긋남 결정' },
  E4: { role: 'editor', mode: 'options', label: '편집·교정' },
  E5: { role: 'guardian', mode: 'auto', label: '편집 후 재확인' },
  E5R: { role: 'editor', mode: 'auto', label: '내용 변경 되돌리기' },
  E6: { role: 'planner', mode: 'auto', label: '기획 대비 확인' },
  E7: { role: 'owner', mode: 'approve', label: '회차 승인' },
  E8: { role: 'guardian', mode: 'auto', label: '연표 기록' },
  LEN: { role: null, mode: 'options', label: '분량 결정' },
  DIRECT: { role: null, mode: 'auto', label: '사장님 지시' },
};

export const MAX_FIX_ROUNDS = 2;

export function nextSteps(card, result = {}) {
  const { step, episode = null } = card;
  const rounds = card.fixRounds ?? 0;
  if (!STEPS[step]) throw new Error(`알 수 없는 단계: ${step}`);
  const go = (s, extra = {}) => [{ step: s, episode, fixRounds: rounds, ...extra }];
  const lengthGate = (role, after) =>
    result.lengthOk === false ? go('LEN', { role, after }) : go(after);

  switch (step) {
    case 'P1': return go('P2');
    case 'P2': return go('P3');
    case 'P3': return go('P4');
    case 'P4':
      if (result.decision === 'approve') return [];
      return go(result.area === 'bible' ? 'P3' : 'P2');
    case 'E1': return go('E2');
    case 'E2': return lengthGate('writer', 'E3');
    case 'E3':
      if (!result.mismatches) return go('E4');
      return rounds >= MAX_FIX_ROUNDS ? go('E3D') : go('E3F', { fixRounds: rounds + 1 });
    case 'E3F': return go('E3');
    case 'E3D': return go('E4');
    case 'E4': return lengthGate('editor', 'E5');
    case 'E5': return go(result.contentChanged ? 'E5R' : 'E6');
    case 'E5R': return go('E6');
    case 'E6': return go('E7');
    case 'E7':
      if (result.decision === 'approve') return go('E8');
      if (result.area === 'setting') return go('E3', { fixRounds: 0 });
      if (result.area === 'wording') return go('E4');
      return go('E1');
    case 'E8': return [];
    case 'LEN':
      if (!card.after) throw new Error('LEN 카드에 after가 없습니다');
      return go(card.after);
    case 'DIRECT': return [];
  }
  throw new Error(`처리되지 않은 단계: ${step}`);
}
