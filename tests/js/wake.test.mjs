import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWakeKeeper } from '../../app/lib/wake.js';
import { errorMessage } from '../../app/lib/errors.js';

function fakeNav() {
  const log = [];
  let n = 0;
  return {
    log,
    wakeLock: {
      request: async (type) => {
        n += 1;
        const id = n;
        log.push(`req:${type}`);
        return { released: false, release: async () => { log.push(`rel:${id}`); } };
      },
    },
  };
}

test('locks while busy and releases when idle', async () => {
  const nav = fakeNav();
  const k = makeWakeKeeper(nav);
  await k.sync(true);
  await k.sync(true);
  assert.deepEqual(nav.log, ['req:screen']);
  await k.sync(false);
  assert.deepEqual(nav.log, ['req:screen', 'rel:1']);
});
test('re-locks after the page comes back if still busy', async () => {
  const nav = fakeNav();
  const k = makeWakeKeeper(nav);
  await k.sync(true);
  await k.lost();
  await k.visible();
  assert.deepEqual(nav.log, ['req:screen', 'req:screen']);
});
test('no wake lock support is silent', async () => {
  const k = makeWakeKeeper({});
  await k.sync(true);
  await k.sync(false);
  assert.equal(k.supported, false);
});
test('refused request is silent', async () => {
  const k = makeWakeKeeper({ wakeLock: { request: async () => { throw new Error('NotAllowedError'); } } });
  await k.sync(true);
  assert.equal(k.active, false);
});

test('connection lost is Korean', () => {
  const m = errorMessage({ message: 'the connection was lost — try again' });
  assert.ok(m.includes('연결이 끊겼어요'));
  assert.ok(!/[A-Za-z]{4,}/.test(m));
});
test('known codes are Korean and unknown text is hidden', () => {
  assert.ok(errorMessage({ code: 'rate_limited' }).includes('사용 한도'));
  assert.ok(errorMessage({ code: 'not_granted' }).includes('동의'));
  const m = errorMessage(new Error('Internal weird failure XYZ'));
  assert.ok(m.includes('Claude 호출이 실패했어요'));
  assert.ok(!m.includes('weird'));
});
test('format error stays Korean', () => {
  const e = new Error('응답에서 JSON을 찾지 못했습니다.');
  e.name = 'ResponseFormatError';
  assert.ok(errorMessage(e).includes('응답 형식이 맞지 않았어요'));
});
