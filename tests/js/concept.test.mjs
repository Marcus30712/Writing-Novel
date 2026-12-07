import test from 'node:test';
import assert from 'node:assert/strict';
import { conceptState } from '../../app/lib/concept.js';

test('picks first', () => {
  assert.deepEqual(conceptState([{ title: '가', pitch: '나' }, { title: 'x' }]), { title: '가', pitch: '나' });
});
test('empty safe', () => {
  assert.deepEqual(conceptState([]), { title: '', pitch: '' });
  assert.deepEqual(conceptState(undefined), { title: '', pitch: '' });
});
