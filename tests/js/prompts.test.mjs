import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILES, RESEARCH_SCOPE, MATERIALS, buildResearchPrompt, buildExecutePrompt,
  parseResearch, parseExecute, ResponseFormatError,
} from '../../app/lib/prompts.js';

const ctx = { episode: 3, materials: { '기획 메모': '3화 목표: 첫 대결', '설정집·인물': '주인공 한소운' } };
const opt = (t, r = false) => ({ title: t, detail: '설명', recommended: r });

test('parses fenced json', () => {
  const text = '조사 끝났어요.\n```json\n' + JSON.stringify({ summary: '요약', options: [opt('가', true), opt('나')], reason: '이유' }) + '\n```\n이상입니다';
  const r = parseResearch(text);
  assert.equal(r.summary, '요약');
  assert.equal(r.options.length, 2);
});
test('rejects one option', () => {
  assert.throws(() => parseResearch(JSON.stringify({ summary: 's', options: [opt('가', true)], reason: 'r' })), ResponseFormatError);
});
test('rejects four options', () => {
  assert.throws(() => parseResearch(JSON.stringify({ summary: 's', options: [opt('1'), opt('2'), opt('3'), opt('4')], reason: 'r' })), ResponseFormatError);
});
test('rejects non json', () => {
  assert.throws(() => parseResearch('안녕하세요'), ResponseFormatError);
});
test('fixes recommend count', () => {
  const none = parseResearch(JSON.stringify({ summary: 's', options: [opt('가'), opt('나')], reason: 'r' }));
  assert.equal(none.options.filter((o) => o.recommended).length, 1);
  assert.equal(none.options[0].recommended, true);
  const two = parseResearch(JSON.stringify({ summary: 's', options: [opt('가'), opt('나', true), opt('다', true)], reason: 'r' }));
  assert.equal(two.options.filter((o) => o.recommended).length, 1);
  assert.equal(two.options[0].recommended, true);
});
test('execute requires keys', () => {
  assert.throws(() => parseExecute('E2', '{"title":"t","report":"r"}'), (e) => e instanceof ResponseFormatError && /body/.test(e.message));
  assert.equal(parseExecute('E2', '{"title":"t","body":"b","report":"r"}').body, 'b');
});
test('research prompt has persona and scope', () => {
  const p = buildResearchPrompt('E2', ctx);
  assert.ok(p.includes('채다온'));
  assert.ok(p.includes(RESEARCH_SCOPE.writer));
  assert.ok(p.includes('옵션'));
  assert.ok(p.includes('JSON'));
});
test('research prompt forbids execution', () => {
  assert.ok(buildResearchPrompt('E2', ctx).includes('실행하지'));
});
test('execute prompt carries choice', () => {
  assert.ok(buildExecutePrompt('E2', ctx, { option: { title: '대결로 시작', detail: '' } }).includes('대결로 시작'));
  assert.ok(buildExecutePrompt('E2', ctx, { directive: '시점은 1인칭' }).includes('시점은 1인칭'));
});
test('materials included', () => {
  const p = buildExecutePrompt('E2', ctx, {});
  assert.ok(p.includes('3화 목표: 첫 대결'));
  assert.ok(p.includes('주인공 한소운'));
});
test('guardian rule', () => {
  const p = buildExecutePrompt('E3', ctx, {});
  assert.ok(p.includes('애매하면'));
  assert.ok(p.includes('새 큰 요소'));
});
test('editor rule', () => {
  assert.ok(buildExecutePrompt('E4', ctx, {}).includes('표현만'));
});
test('market note', () => {
  assert.ok(buildResearchPrompt('P1', { ...ctx, market: '회귀물 강세' }).includes('회귀물 강세'));
  assert.ok(buildResearchPrompt('P1', { ...ctx, market: '' }).includes('시장 메모 없음'));
});
test('profiles and materials tables', () => {
  for (const r of ['planner', 'writer', 'editor', 'guardian']) assert.ok(PROFILES[r].name && PROFILES[r].persona);
  for (const s of ['P1', 'P2', 'P3', 'E1', 'E2', 'E3', 'E3F', 'E3D', 'E4', 'E5', 'E5R', 'E6', 'E8', 'LEN', 'DIRECT']) assert.ok(Array.isArray(MATERIALS[s]), s);
});

test('P1 research asks for three distinct concepts, not existing story', () => {
  const p = buildResearchPrompt('P1', { materials: {}, market: '회귀물 강세' });
  assert.ok(p.includes('콘셉트 후보 3개'));
  assert.ok(p.includes('아직 줄거리'));
  assert.ok(!p.includes('지금까지 승인된 회차 요약'));
});
test('E1 research keeps story scope', () => {
  assert.ok(buildResearchPrompt('E1', { materials: {}, market: '' }).includes('승인된 회차'));
});
