import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKeyPair, isPrivateKey } from '../../docs/lib/seal.js';
import { pickSecrets, findLeaks, forbiddenFiles } from '../../tools/lib/leaks.mjs';

const exp = {
  episodes: { ep001: { title: '시작', status: '승인', body: '비가 억수같이 내리는 밤, 소운은 낡은 칼을 쥐었다.' } },
  notes: { ep001: { text: '이번 회 목표는 소운이 처음으로 칼을 뽑는 장면이다.' } },
  reviews: { ep001: { editor: '둘째 문단의 반복 표현을 모두 걷어냈습니다.' } },
};

test('C1 plaintext episode files are forbidden', () => {
  const r = forbiddenFiles(['episodes/_template.md', 'episodes/ep001.md', 'planning/notes/ep002.md', 'reviews/ep003.md', 'bible/world.md']);
  assert.deepEqual(r.map((x) => x.split(':')[0]), ['episodes/ep001.md', 'planning/notes/ep002.md', 'reviews/ep003.md']);
});
test('I1 notes and reviews are secrets', () => {
  const s = pickSecrets(exp);
  assert.ok(s.some((x) => x.includes('처음으로 칼을 뽑는')));
  assert.ok(s.some((x) => x.includes('반복 표현을 모두')));
});
test('M3 short titles are not secrets', () => {
  assert.ok(!pickSecrets(exp).includes('시작'));
});
test('M1 wrapped private key detected', async () => {
  const k = await makeKeyPair();
  const wrapped = k.privateKey.match(/.{1,64}/g).join('\n');
  assert.equal(findLeaks([{ path: 'k.txt', text: wrapped }], []).length, 1);
});
test('M2 random base64 starting MIIE is not a key', () => {
  const fake = 'MIIE' + 'A'.repeat(400);
  assert.deepEqual(findLeaks([{ path: 'docs/data/sealed/ep001.json', text: `{"data":"${fake}"}` }], []), []);
});
test('I3 key validation', async () => {
  const k = await makeKeyPair();
  assert.equal(await isPrivateKey(k.privateKey), true);
  assert.equal(await isPrivateKey(`  ${k.privateKey}\n`), true);
  assert.equal(await isPrivateKey(k.publicKey), false);
  assert.equal(await isPrivateKey('아무 글'), false);
});
