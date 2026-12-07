import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKeyPair } from '../../docs/lib/seal.js';
import { pickSecrets, findLeaks } from '../../tools/lib/leaks.mjs';

const exp = {
  state: { phase: '연재', title: '공개 제목', pitch: '공개 소개' },
  episodes: { ep001: { title: '첫 칼의 밤', status: '승인', body: '비가 억수같이 내리는 밤, 소운은 낡은 칼을 쥐었다.\n\n짧다.\n\n문 밖에서 누군가 그의 이름을 세 번 불렀다.' } },
  bible: { world: { text: '# 세계\n화산파는 천년 동안 검의 길을 지켜 왔다.' } },
  planning: { synopsis: { text: '몰락한 가문의 막내가 강호에 나서는 이야기다.' } },
};

test('finds body sentence', () => {
  const s = pickSecrets(exp);
  const r = findLeaks([{ path: 'a.md', text: 'xx 문 밖에서 누군가 그의 이름을 세 번 불렀다 yy' }], s);
  assert.equal(r.length, 1);
  assert.ok(r[0].startsWith('a.md'));
});
test('finds title', () => {
  assert.equal(findLeaks([{ path: 'b.json', text: '{"t":"첫 칼의 밤"}' }], pickSecrets(exp)).length, 1);
});
test('detects private key', async () => {
  const k = await makeKeyPair();
  assert.equal(findLeaks([{ path: 'k.txt', text: k.privateKey }], []).length, 1);
  assert.deepEqual(findLeaks([{ path: 'p.json', text: JSON.stringify({ publicKey: k.publicKey }) }], []), []);
});
test('clean passes', () => {
  assert.deepEqual(findLeaks([{ path: 'docs/data/public.json', text: '{"title":"공개 제목","pitch":"공개 소개","approved":[1]}' }], pickSecrets(exp)), []);
});
test('short lines ignored', () => {
  assert.ok(!pickSecrets(exp).includes('짧다.'));
  assert.ok(pickSecrets(exp).every((x) => x.length >= 4));
});

test('already public text is not a secret', () => {
  const e = { ...exp, bible: { ...exp.bible, timeline: { text: '> 승인된 회차만 기록합니다. 기록은 백소연이 합니다.\n| ep001 | 소운이 칼을 쥐고 처음으로 문을 나섰다 | 없음 | 백소연 |' } } };
  const s = pickSecrets(e, ['# 사건 연표\n\n> 승인된 회차만 기록합니다. 기록은 백소연이 합니다.']);
  assert.ok(!s.some((x) => x.includes('승인된 회차만 기록합니다')));
  assert.ok(s.some((x) => x.includes('소운이 칼을 쥐고')));
});
test('style guide is never secret', () => {
  const e = { ...exp, bible: { style: { text: '1. 문단은 짧게. 한 문단은 1~3문장이다. 모바일 화면 한 번에 다 보이게 쓴다.' } } };
  assert.ok(!pickSecrets(e).some((x) => x.includes('모바일 화면')));
});
