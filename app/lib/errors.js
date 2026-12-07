// 화면에 보일 오류 문구. 영어 원문은 보여주지 않는다.
export function errorMessage(e) {
  if (e?.name === 'ResponseFormatError') return '응답 형식이 맞지 않았어요. 다시 시도해 주세요.';
  const code = e?.code;
  const msg = String(e?.message || '');
  if (code === 'rate_limited') return '사용 한도에 걸렸어요. 잠시 뒤 다시 시도해 주세요.';
  if (code === 'not_granted') return 'Claude 사용 동의가 필요해요. 다시 시도하면 동의 창이 떠요.';
  if (/connection|network|lost|offline|fetch|disconnect|abort/i.test(msg) || code === 'unavailable') {
    return '연결이 끊겼어요. 휴대폰 화면이 잠기면 작업이 멈춰요. 화면을 켠 채로 다시 시도해 주세요.';
  }
  if (/[가-힣]/.test(msg) && !/[A-Za-z]{4,}/.test(msg)) return msg;
  return 'Claude 호출이 실패했어요. 잠시 뒤 다시 시도해 주세요.';
}
