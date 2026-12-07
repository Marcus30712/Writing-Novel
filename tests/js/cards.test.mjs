import test from 'node:test';
import assert from 'node:assert/strict';
import { STATUS, newCard, isStale, pickCurrent, teamStatus, episodeId } from '../../app/lib/cards.js';

const T = 1_000_000;

test('stale after 10 min', () => {
  const c = { ...newCard({ step: 'E3', episode: 1 }, T) };
  assert.equal(c.status, STATUS.RUN);
  assert.equal(isStale(c, T + 600001), true);
  assert.equal(isStale(c, T + 599999), false);
  assert.equal(isStale({ ...c, status: STATUS.DONE }, T + 9e9), false);
  assert.equal(isStale({ ...newCard({ step: 'E2', episode: 1 }, T) }, T + 600001), true);
});
test('initial status by mode', () => {
  assert.equal(newCard({ step: 'E2' }, T).status, STATUS.RESEARCH);
  assert.equal(newCard({ step: 'E3' }, T).status, STATUS.RUN);
  assert.equal(newCard({ step: 'E7' }, T).status, STATUS.WAIT);
  assert.equal(newCard({ step: 'DIRECT', role: 'writer' }, T).status, STATUS.RESEARCH);
});
test('role from steps or override', () => {
  assert.equal(newCard({ step: 'E2' }, T).role, 'writer');
  assert.equal(newCard({ step: 'LEN', role: 'editor', after: 'E5' }, T).role, 'editor');
  assert.equal(newCard({ step: 'LEN', role: 'editor', after: 'E5' }, T).after, 'E5');
});
test('pick wait first', () => {
  const run = { ...newCard({ step: 'E3' }, T), id: 'a' };
  const wait = { ...newCard({ step: 'E7' }, T + 5), id: 'b' };
  assert.equal(pickCurrent([run, wait]).id, 'b');
});
test('pick null when all done', () => {
  assert.equal(pickCurrent([{ ...newCard({ step: 'E3' }, T), status: STATUS.DONE }]), null);
});
test('team status', () => {
  const s = teamStatus([newCard({ step: 'E2' }, T), { ...newCard({ step: 'E4' }, T), status: STATUS.WAIT }]);
  assert.equal(s.editor, '결정대기');
  assert.equal(s.writer, '일하는 중');
  assert.equal(s.planner, '대기 중');
  assert.equal(s.guardian, '대기 중');
});
test('episode id', () => {
  assert.equal(episodeId(3), 'ep003');
  assert.equal(episodeId(120), 'ep120');
});
