import test from 'node:test';
import assert from 'node:assert/strict';
import { directKind, directWrite } from '../../app/lib/direct.js';
import { parseExecute, buildExecutePrompt } from '../../app/lib/prompts.js';
import { pumpActions, needsAutoLengthFix, lengthNote } from '../../app/lib/cards.js';
import { makeOnce, runWithLease } from '../../app/lib/guard.js';
import { newCard, STATUS } from '../../app/lib/cards.js';

const T = 1_000_000;

// 1. DIRECT
test('direct editor on episode saves body', () => {
  assert.equal(directKind('episodes/ep003'), 'episode');
  const out = parseExecute('DIRECT', '{"title":"3화","body":"고친 본문","report":"r"}', 'editor', 'episodes/ep003');
  const w = directWrite('episodes/ep003', out, { title: '3화', status: '검토중', body: '옛 본문' });
  assert.equal(w.path, 'episodes/ep003');
  assert.equal(w.data.body, '고친 본문');
  assert.equal(w.data.status, '검토중');
});
test('direct writer on bible saves content', () => {
  assert.equal(directKind('bible/world'), 'doc');
  const out = parseExecute('DIRECT', '{"target":"world","content":"새 세계","report":"r"}', 'writer', 'bible/world');
  assert.deepEqual(directWrite('bible/world', out, {}), { path: 'bible/world', data: { text: '새 세계' } });
});
test('direct shape follows target not role', () => {
  assert.ok(buildExecutePrompt('DIRECT', { role: 'editor', target: 'episodes/ep003', materials: {} }, { directive: '오타' }).includes('"body"'));
  assert.ok(buildExecutePrompt('DIRECT', { role: 'writer', target: 'bible/world', materials: {} }, { directive: 'x' }).includes('"content"'));
});
test('direct missing body rejected', () => {
  assert.throws(() => parseExecute('DIRECT', '{"report":"r"}', 'editor', 'episodes/ep003'));
});

// 3 + 8. pump
test('pump skips cached snapshots', () => {
  const old = { ...newCard({ step: 'E3', episode: 1 }, T) };
  assert.deepEqual(pumpActions([old], T + 700000, new Set(), { fromCache: true }), []);
  const acts = pumpActions([old], T + 700000, new Set(), { fromCache: false });
  assert.deepEqual(acts.map((a) => a.type), ['stale']);
});
test('pump runs research and auto, skips inflight and chosen', () => {
  const r = newCard({ step: 'E2', episode: 1 }, T);
  const a = newCard({ step: 'E3', episode: 1 }, T);
  const chosen = { ...newCard({ step: 'E4', episode: 1 }, T), status: STATUS.RUN, choice: { option: { title: 'x' } } };
  const busy = newCard({ step: 'E5', episode: 1 }, T);
  const acts = pumpActions([r, a, chosen, busy], T + 1000, new Set([busy.id]), { fromCache: false });
  assert.deepEqual(acts.map((x) => [x.type, x.card.step]), [['research', 'E2'], ['auto', 'E3']]);
});

// 4. once
test('once guard ignores concurrent calls', async () => {
  const once = makeOnce();
  let n = 0;
  let release;
  const gate = new Promise((r) => { release = r; });
  const p1 = once('k', async () => { n += 1; await gate; });
  const p2 = once('k', async () => { n += 1; });
  release();
  await Promise.all([p1, p2]);
  assert.equal(n, 1);
  await once('k', async () => { n += 1; });
  assert.equal(n, 2);
});

// 5. LEN
test('LEN is not auto-rewritten', () => {
  assert.equal(needsAutoLengthFix('LEN'), false);
  for (const s of ['E2', 'E3F', 'E3D', 'E4', 'E5R']) assert.equal(needsAutoLengthFix(s), true, s);
});
test('length note for LEN research', () => {
  const note = lengthNote('가'.repeat(4000));
  assert.ok(note.includes('4,000자'));
  assert.ok(note.includes('500자 부족'));
});

// 2. lease
test('lease not acquired reports expiry and does not run', async () => {
  let ran = false;
  const ref = { acquire: async () => ({ acquired: false, expiresAt: '2026-12-07T12:00:00Z' }) };
  const r = await runWithLease(ref, 'h', async () => { ran = true; }, { ttl: 60000, renewEvery: 30000 });
  assert.equal(ran, false);
  assert.deepEqual(r, { ran: false, expiresAt: '2026-12-07T12:00:00Z' });
});
test('lease renews while running and stops after', async () => {
  const calls = [];
  const timers = [];
  const ref = { acquire: async (o) => { calls.push(o.ttlMs); return { acquired: true }; } };
  const r = await runWithLease(ref, 'h', async () => { timers[0].fn(); timers[0].fn(); }, {
    ttl: 60000, renewEvery: 30000,
    setInterval: (fn) => { timers.push({ fn, on: true }); return 0; },
    clearInterval: () => { timers[0].on = false; },
  });
  assert.equal(r.ran, true);
  assert.equal(calls.length, 3);
  assert.equal(calls[0], 60000);
  assert.equal(timers[0].on, false);
});
