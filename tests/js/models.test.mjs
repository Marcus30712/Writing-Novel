import test from 'node:test';
import assert from 'node:assert/strict';
import { modelFor, modelLabel, OPUS, SONNET, HAIKU } from '../../app/lib/models.js';
import { cardHTML } from '../../app/lib/render.js';
import { newCard, STATUS } from '../../app/lib/cards.js';

test('research uses sonnet except concepts', () => {
  assert.equal(modelFor('P1', 'research').model, OPUS);
  for (const s of ['P2', 'P3', 'E1', 'E2', 'E3D', 'E4', 'LEN']) assert.equal(modelFor(s, 'research').model, SONNET, s);
});
test('execute mapping', () => {
  for (const s of ['P1', 'P2', 'E2', 'E4']) assert.equal(modelFor(s, 'execute').model, OPUS, s);
  for (const s of ['P3', 'E1', 'E3', 'E5', 'E3F', 'E5R', 'E3D', 'LEN', 'DIRECT']) assert.equal(modelFor(s, 'execute').model, SONNET, s);
  for (const s of ['E6', 'E8']) assert.equal(modelFor(s, 'execute').model, HAIKU, s);
});
test('effort is medium everywhere', () => {
  for (const s of ['P1', 'E2', 'E8', 'DIRECT']) for (const ph of ['research', 'execute']) assert.equal(modelFor(s, ph).effort, 'medium');
});
test('model ids', () => {
  assert.equal(OPUS, 'claude-opus-5-5');
  assert.equal(SONNET, 'claude-sonnet-5-5');
  assert.equal(HAIKU, 'claude-haiku-5-5');
});
test('labels', () => {
  assert.equal(modelLabel('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(modelLabel('claude-haiku-5-5-20261001'), 'Haiku 5.5');
  assert.equal(modelLabel(''), '알 수 없음');
});
test('done card shows models in report', () => {
  const c = { ...newCard({ step: 'E2', episode: 1 }, 1), status: STATUS.DONE, report: 'r', models: { research: 'claude-sonnet-5-5', execute: 'claude-opus-5-5' } };
  const h = cardHTML(c, { isOwner: true });
  assert.ok(h.includes('조사 Sonnet 5.5'));
  assert.ok(h.includes('실행 Opus 5.5'));
});
