import test from 'node:test';
import assert from 'node:assert/strict';
import { countBodyChars, checkLength, LO, HI } from '../../app/lib/length.js';

test('counts spaces not newlines', () => {
  assert.equal(countBodyChars('가 나\n다'), 4);
});
test('crlf and bom ignored', () => {
  assert.equal(countBodyChars('﻿가 나\r\n다'), 4);
});
test('boundaries', () => {
  assert.equal(checkLength('가'.repeat(4500)).ok, true);
  assert.equal(checkLength('가'.repeat(6000)).ok, true);
  assert.deepEqual(checkLength('가'.repeat(4499)), { ok: false, n: 4499, diff: -1 });
  assert.deepEqual(checkLength('가'.repeat(6001)), { ok: false, n: 6001, diff: 1 });
  assert.equal(LO, 4500); assert.equal(HI, 6000);
});
test('empty body', () => {
  assert.deepEqual(checkLength(''), { ok: false, n: 0, diff: -4500 });
});
