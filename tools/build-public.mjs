// 앱에서 내려받은 export.json으로 공개 파일(public.json)과 잠긴 파일(sealed/)을 만든다.
// 사용법: node tools/build-public.mjs <export.json(저장소 밖)> [--out docs/data]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { buildPublic } from './lib/publish.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--out');
const out = i >= 0 ? args[i + 1] : 'docs/data';
if (!args[0]) { console.error('사용법: node tools/build-public.mjs <export.json> [--out docs/data]'); process.exit(2); }
const { publicKey } = JSON.parse(readFileSync(join(out, 'key.json'), 'utf8'));
const exp = JSON.parse(readFileSync(args[0], 'utf8'));
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const { publicJson, sealed } = await buildPublic(exp, publicKey, today);
writeFileSync(join(out, 'public.json'), JSON.stringify(publicJson, null, 1) + '\n');
rmSync(join(out, 'sealed'), { recursive: true, force: true });
mkdirSync(join(out, 'sealed'), { recursive: true });
for (const s of sealed) writeFileSync(join(out, 'sealed', s.name), JSON.stringify(s.content) + '\n');
writeFileSync(join(out, 'sealed', 'index.json'), JSON.stringify(sealed.map((s) => s.name)) + '\n');
console.log(`공개 1개, 잠금 ${sealed.length}개를 썼습니다`);
