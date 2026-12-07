import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, nextSteps } from '../../app/lib/flow.js';

const c = (step, extra = {}) => ({ step, episode: 3, fixRounds: 0, ...extra });
const ids = (arr) => arr.map((x) => x.step);

test('planning chain', () => {
  assert.deepEqual(ids(nextSteps({ step: 'P1', episode: null, fixRounds: 0 }, {})), ['P2']);
  assert.deepEqual(ids(nextSteps({ step: 'P2', episode: null, fixRounds: 0 }, {})), ['P3']);
  assert.deepEqual(ids(nextSteps({ step: 'P3', episode: null, fixRounds: 0 }, {})), ['P4']);
});
test('plan approve ends', () => {
  assert.deepEqual(nextSteps(c('P4'), { decision: 'approve' }), []);
});
test('plan revise', () => {
  assert.deepEqual(ids(nextSteps(c('P4'), { decision: 'revise', area: 'synopsis' })), ['P2']);
  assert.deepEqual(ids(nextSteps(c('P4'), { decision: 'revise', area: 'bible' })), ['P3']);
});
test('episode chain', () => {
  assert.deepEqual(ids(nextSteps(c('E1'), {})), ['E2']);
  const e3 = nextSteps(c('E2'), { lengthOk: true });
  assert.deepEqual(ids(e3), ['E3']);
  assert.equal(e3[0].fixRounds, 0);
  assert.equal(e3[0].episode, 3);
  assert.deepEqual(ids(nextSteps(c('E4'), { lengthOk: true })), ['E5']);
  assert.deepEqual(ids(nextSteps(c('E6'), {})), ['E7']);
});
test('length fail', () => {
  const a = nextSteps(c('E2'), { lengthOk: false });
  assert.deepEqual(ids(a), ['LEN']);
  assert.equal(a[0].role, 'writer');
  assert.equal(a[0].after, 'E3');
  const b = nextSteps(c('E4'), { lengthOk: false });
  assert.equal(b[0].role, 'editor');
  assert.equal(b[0].after, 'E5');
  assert.deepEqual(ids(nextSteps(c('LEN', { after: 'E3' }), {})), ['E3']);
  assert.deepEqual(ids(nextSteps(c('LEN', { after: 'E5' }), {})), ['E5']);
});
test('check clean', () => {
  assert.deepEqual(ids(nextSteps(c('E3'), { mismatches: 0 })), ['E4']);
});
test('fix loop', () => {
  const f = nextSteps(c('E3'), { mismatches: 2 });
  assert.deepEqual(ids(f), ['E3F']);
  assert.equal(f[0].fixRounds, 1);
  const r = nextSteps(c('E3F', { fixRounds: 1 }), {});
  assert.deepEqual(ids(r), ['E3']);
  assert.equal(r[0].fixRounds, 1);
});
test('fix rounds cap', () => {
  assert.deepEqual(ids(nextSteps(c('E3', { fixRounds: 2 }), { mismatches: 1 })), ['E3D']);
  assert.deepEqual(ids(nextSteps(c('E3D', { fixRounds: 2 }), {})), ['E4']);
});
test('recheck', () => {
  assert.deepEqual(ids(nextSteps(c('E5'), { contentChanged: true })), ['E5R']);
  assert.deepEqual(ids(nextSteps(c('E5R'), {})), ['E6']);
  assert.deepEqual(ids(nextSteps(c('E5'), { contentChanged: false })), ['E6']);
});
test('approve', () => {
  assert.deepEqual(ids(nextSteps(c('E7'), { decision: 'approve' })), ['E8']);
  assert.deepEqual(nextSteps(c('E8'), {}), []);
});
test('revise resets rounds', () => {
  const s = nextSteps(c('E7', { fixRounds: 2 }), { decision: 'revise', area: 'setting' });
  assert.deepEqual(ids(s), ['E3']);
  assert.equal(s[0].fixRounds, 0);
  assert.deepEqual(ids(nextSteps(c('E7'), { decision: 'revise', area: 'wording' })), ['E4']);
  assert.deepEqual(ids(nextSteps(c('E7'), { decision: 'revise', area: 'direction' })), ['E1']);
});
test('direct ends', () => {
  assert.deepEqual(nextSteps(c('DIRECT', { role: 'writer' }), {}), []);
});
test('unknown step throws', () => {
  assert.throws(() => nextSteps({ step: 'ZZ' }, {}));
});
test('steps table', () => {
  assert.equal(STEPS.E2.role, 'writer');
  assert.equal(STEPS.E3.mode, 'auto');
  assert.equal(STEPS.E7.mode, 'approve');
  assert.equal(STEPS.P1.mode, 'options');
});
