import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKeyPair, openJson } from '../../docs/lib/seal.js';
import { buildPublic } from '../../tools/lib/publish.mjs';

const keys = await makeKeyPair();
const exp = (phase = '연재') => ({
  state: { phase, episode: 1, title: '몰락 세가의 막내', pitch: '무너진 가문을 다시 세운다' },
  episodes: { ep001: { title: '첫 칼', status: '승인', body: '비가 내리는 밤이었다. 소운은 칼을 쥐었다.' }, ep002: { title: '둘째 밤', status: '초고', body: '아직 쓰는 중인 원고 본문이다.' } },
  bible: { style: { text: '문체' }, world: { text: '세계 설정 본문' }, factions: { text: 'f' }, characters: { text: 'c' }, timeline: { text: 't' } },
  planning: { concepts: { text: 'co' }, synopsis: { text: '줄거리 본문' }, outline: { text: 'o' } },
  notes: { ep001: { text: '메모1' }, ep002: { text: '메모2' } },
  reviews: { ep001: { editor: '좋아요' }, ep002: { editor: '아직' } },
});
const names = (r) => r.sealed.map((s) => s.name).sort();

test('only approved episodes', async () => {
  const r = await buildPublic(exp(), keys.publicKey, '2026-12-07');
  assert.deepEqual(r.publicJson.approved, [1]);
  assert.ok(names(r).includes('ep001.json'));
  assert.ok(names(r).includes('notes-ep001.json'));
  assert.ok(names(r).includes('reviews-ep001.json'));
  assert.ok(!names(r).some((n) => n.includes('ep002')));
});
test('planning phase seals nothing', async () => {
  const e = exp('기획');
  e.episodes = {};
  const r = await buildPublic(e, keys.publicKey, '2026-12-07');
  assert.deepEqual(names(r), []);
  assert.equal(r.publicJson.title, '');
  assert.equal(r.publicJson.pitch, '');
  assert.equal(r.publicJson.phase, '기획');
});
test('serial phase seals bible and planning', async () => {
  const r = await buildPublic(exp(), keys.publicKey, '2026-12-07');
  const bible = r.sealed.find((s) => s.name === 'bible.json');
  assert.equal(bible.content.kind, 'bible');
  assert.equal((await openJson(bible.content.sealed, keys.privateKey)).world, '세계 설정 본문');
  const plan = r.sealed.find((s) => s.name === 'planning.json');
  assert.equal((await openJson(plan.content.sealed, keys.privateKey)).synopsis, '줄거리 본문');
  assert.equal(r.publicJson.title, '몰락 세가의 막내');
  assert.equal(r.publicJson.updated, '2026-12-07');
});
test('public has no secrets', async () => {
  const r = await buildPublic(exp(), keys.publicKey, '2026-12-07');
  const s = JSON.stringify(r.publicJson);
  for (const bad of ['첫 칼', '비가 내리는', '둘째 밤', '세계 설정']) assert.ok(!s.includes(bad), bad);
  for (const x of r.sealed) assert.ok(!JSON.stringify(x.content).includes('첫 칼'));
});
test('opens back', async () => {
  const r = await buildPublic(exp(), keys.publicKey, '2026-12-07');
  const ep = r.sealed.find((s) => s.name === 'ep001.json');
  assert.equal(ep.content.id, 'ep001');
  assert.equal(ep.content.kind, 'episode');
  assert.deepEqual(await openJson(ep.content.sealed, keys.privateKey), { title: '첫 칼', status: '승인', body: '비가 내리는 밤이었다. 소운은 칼을 쥐었다.' });
});
