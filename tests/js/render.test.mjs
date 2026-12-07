import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, cardHTML, readerHTML } from '../../app/lib/render.js';
import { newCard, STATUS } from '../../app/lib/cards.js';

const T = 1_000_000;
const research = { summary: '조사 요약', options: [{ title: '가', detail: 'd', recommended: true }, { title: '나', detail: 'd', recommended: false }], reason: 'r' };
const wait = (step, extra = {}) => ({ ...newCard({ step, episode: 1 }, T), status: STATUS.WAIT, research, ...extra });

test('esc', () => {
  assert.equal(esc(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  assert.equal(esc(null), '');
});
test('render escapes', () => {
  const html = readerHTML({ title: '<b>제목</b>', status: '승인', body: '첫 문단 <img src=x onerror=alert(1)>' });
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<b>제목'));
  const card = cardHTML(wait('E2', { research: { ...research, summary: '<script>x</script>' } }), { isOwner: true });
  assert.ok(!card.includes('<script>'));
});
test('options only for owner', () => {
  assert.ok(!cardHTML(wait('E2'), { isOwner: false }).includes('data-act="go"'));
  assert.ok(cardHTML(wait('E2'), { isOwner: true }).includes('data-act="go"'));
});
test('approve card buttons', () => {
  const html = cardHTML({ ...newCard({ step: 'E7', episode: 1 }, T) }, { isOwner: true, context: { episode: { title: 't', body: '본문', status: '검토중' }, review: {}, length: { ok: true, n: 5000, diff: 0 }, newBigElements: [], gaps: [] } });
  assert.ok(html.includes('승인'));
  assert.ok(html.includes('수정 요청'));
});
test('concept card has refresh', () => {
  assert.ok(cardHTML(wait('P1'), { isOwner: true }).includes('새 후보 3개 다시 받기'));
  assert.ok(!cardHTML(wait('E2'), { isOwner: true }).includes('새 후보 3개 다시 받기'));
});
test('error card retry', () => {
  const html = cardHTML({ ...newCard({ step: 'E2', episode: 1 }, T), status: STATUS.ERROR, error: '사용 한도' }, { isOwner: true });
  assert.ok(html.includes('다시 시도'));
  assert.ok(html.includes('사용 한도'));
});
test('reader paragraphs', () => {
  const html = readerHTML({ title: 't', status: '승인', body: '하나\n\n둘\n\n셋' });
  assert.equal((html.match(/<p>/g) || []).length, 3);
});

import { markdownHTML } from '../../app/lib/render.js';
test('markdown table and escape', () => {
  const html = markdownHTML('# 인물표\n| 이름 | 소속 |\n|---|---|\n| <b>한소운</b> | 화산파 |\n- 메모');
  assert.ok(html.includes('<h3>인물표</h3>'));
  assert.ok(html.includes('<th>이름</th>'));
  assert.ok(html.includes('&lt;b&gt;한소운'));
  assert.equal((html.match(/<tr>/g) || []).length, 2);
});
