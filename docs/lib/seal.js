// 원고 잠금: RSA-OAEP(2048)로 감싼 AES-GCM(256). 브라우저와 Node의 WebCrypto가 같은 방식으로 연다.
// 공개 열쇠(docs/data/key.json)는 잠글 수만 있다. 개인 열쇠는 사장님 브라우저에만 둔다. (CX 트렌드 오피스 lib/seal.js와 같은 방식)
const subtle = () => globalThis.crypto.subtle;
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };

const toB64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (b64) => Uint8Array.from(atob(String(b64).replace(/\s+/g, '')), (c) => c.charCodeAt(0));

export async function makeKeyPair() {
  const pair = await subtle().generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  return {
    publicKey: toB64(await subtle().exportKey('spki', pair.publicKey)),
    privateKey: toB64(await subtle().exportKey('pkcs8', pair.privateKey)),
  };
}

export async function sealJson(value, publicKeyB64) {
  const pub = await subtle().importKey('spki', fromB64(publicKeyB64), RSA, false, ['encrypt']);
  const aes = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = await subtle().encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(JSON.stringify(value)));
  const key = await subtle().encrypt(RSA, pub, await subtle().exportKey('raw', aes));
  return { key: toB64(key), iv: toB64(iv), data: toB64(data) };
}

export async function openJson(sealed, privateKeyB64) {
  const priv = await subtle().importKey('pkcs8', fromB64(privateKeyB64), RSA, false, ['decrypt']);
  const raw = await subtle().decrypt(RSA, priv, fromB64(sealed.key));
  const aes = await subtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(sealed.iv) }, aes, fromB64(sealed.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

// 붙여 넣은 글이 원고를 열 수 있는 개인 열쇠 모양인지 확인한다(내용을 열어 보지는 않는다).
export async function isPrivateKey(b64) {
  try {
    await subtle().importKey('pkcs8', fromB64(String(b64).trim()), RSA, false, ['decrypt']);
    return true;
  } catch {
    return false;
  }
}
