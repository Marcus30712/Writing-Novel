// 원고 열쇠 쌍을 만든다. 공개 열쇠는 docs/data/key.json에, 개인 열쇠는 저장소 밖 폴더에만 쓴다.
// 사용법: node tools/make-keys.mjs <저장소 밖 폴더>
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, relative, isAbsolute, join } from 'node:path';
import { makeKeyPair } from '../docs/lib/seal.js';

const dir = process.argv[2];
if (!dir) { console.error('사용법: node tools/make-keys.mjs <저장소 밖 폴더>'); process.exit(2); }
const rel = relative(process.cwd(), resolve(dir));
if (!rel.startsWith('..') && !isAbsolute(rel)) { console.error('개인 열쇠 폴더는 저장소 밖이어야 합니다.'); process.exit(2); }
if (existsSync('docs/data/key.json') && !process.argv.includes('--force')) {
  console.error('docs/data/key.json이 이미 있습니다. 새 열쇠를 만들면 지금 열쇠로는 앞으로 잠근 원고를 열 수 없습니다. 정말 바꾸려면 --force를 붙이세요.');
  process.exit(2);
}
const { publicKey, privateKey } = await makeKeyPair();
mkdirSync('docs/data', { recursive: true });
writeFileSync('docs/data/key.json', JSON.stringify({ publicKey }, null, 1) + '\n');
mkdirSync(dir, { recursive: true, mode: 0o700 });
writeFileSync(join(dir, 'private-key.txt'), privateKey + '\n', { mode: 0o600 });
console.log(`공개 열쇠를 docs/data/key.json에, 개인 열쇠를 ${join(dir, 'private-key.txt')}에 썼습니다`);
