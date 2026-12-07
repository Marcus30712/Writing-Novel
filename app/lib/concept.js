// 사장님이 고른 콘셉트(실행 결과의 첫 번째)에서 공개용 제목과 한 줄 소개를 뽑는다.
export function conceptState(concepts) {
  const c = Array.isArray(concepts) ? concepts[0] : null;
  return { title: String(c?.title ?? '').trim(), pitch: String(c?.pitch ?? '').trim() };
}
