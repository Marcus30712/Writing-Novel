import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKeyPair, sealJson, openJson } from '../../docs/lib/seal.js';

test('round trip', async () => {
  const { publicKey, privateKey } = await makeKeyPair();
  assert.deepEqual(await openJson(await sealJson({ a: '한글' }, publicKey), privateKey), { a: '한글' });
});
test('wrong key throws', async () => {
  const a = await makeKeyPair();
  const b = await makeKeyPair();
  await assert.rejects(openJson(await sealJson({ a: 1 }, a.publicKey), b.privateKey));
});
test('sealed hides text', async () => {
  const { publicKey } = await makeKeyPair();
  assert.ok(!JSON.stringify(await sealJson({ a: '한글' }, publicKey)).includes('한글'));
});
