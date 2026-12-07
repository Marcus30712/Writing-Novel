import test from 'node:test';
import assert from 'node:assert/strict';
import { introHTML, episodeListHTML, readerHTML, bibleHTML, teamHTML, markdownHTML } from '../../docs/lib/view.js';

const pub = { title: '몰락 세가의 막내', pitch: '무너진 가문을 다시 세운다', phase: '연재', approved: [1, 2, 3], updated: '2026-12-07' };

test('preparing intro', () => {
  assert.ok(introHTML({ title: '', pitch: '', phase: '기획', approved: [], updated: '' }).includes('작품 준비 중'));
});
test('intro shows title pitch', () => {
  const h = introHTML(pub);
  assert.ok(h.includes('몰락 세가의 막내'));
  assert.ok(h.includes('무너진 가문을 다시 세운다'));
  assert.ok(h.includes('3화 승인'));
});
test('locked cards hide titles', () => {
  const h = episodeListHTML(pub, new Map());
  assert.equal((h.match(/주인만 볼 수 있어요/g) || []).length, 3);
  assert.ok(!h.includes('#ep-'));
});
test('partial open', () => {
  const h = episodeListHTML(pub, new Map([[1, { title: '첫 칼', status: '승인', body: 'b' }], [2, 'bad']]));
  assert.ok(h.includes('첫 칼'));
  assert.ok(h.includes('href="#ep-1"'));
  assert.ok(h.includes('열쇠가 맞지 않아요'));
  assert.ok(h.includes('주인만 볼 수 있어요'));
});
test('reader escapes', () => {
  const h = readerHTML(1, { title: '<b>t</b>', status: '승인', body: '첫 문단 <img src=x onerror=alert(1)>\n\n둘' }, false, true);
  assert.ok(h.includes('&lt;img'));
  assert.ok(!h.includes('<img'));
  assert.ok(!h.includes('<b>t'));
});
test('reader nav', () => {
  assert.equal((readerHTML(2, { title: 't', body: 'b' }, true, true).match(/href="#ep-/g) || []).length, 2);
  assert.equal((readerHTML(1, { title: 't', body: 'b' }, false, true).match(/href="#ep-/g) || []).length, 1);
});
test('bible and team', () => {
  const h = bibleHTML({ world: '# 세계\n<script>x</script>' }, { synopsis: '줄거리' });
  assert.ok(h.includes('&lt;script&gt;'));
  assert.ok(h.includes('줄거리'));
  const t = teamHTML();
  for (const n of ['윤서경', '채다온', '강유진', '백소연']) assert.ok(t.includes(n));
  assert.ok(markdownHTML('| a | b |\n|---|---|\n| 1 | 2 |').includes('<td>1</td>'));
});
