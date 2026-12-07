// 저장소에 올라갈 파일에 잠가야 할 글(원고 문장, 회차 제목, 설정 문장)이나 개인 열쇠가 섞였는지 검사한다.
// 사용법: node tools/check-public.mjs <export.json(저장소 밖)>
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pickSecrets, findLeaks, forbiddenFiles } from './lib/leaks.mjs';

if (!process.argv[2]) { console.error('사용법: node tools/check-public.mjs <export.json>'); process.exit(2); }
const exp = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const list = (args) => execFileSync('git', ['ls-files', ...args], { encoding: 'utf8' }).split('\n').filter(Boolean);
const paths = [...new Set([...list([]), ...list(['--others', '--exclude-standard'])])];
const files = [];
for (const path of paths) {
  if (/\.(png|jpe?g|gif|webp|ico|pdf)$/i.test(path)) continue;
  try { files.push({ path, text: readFileSync(path, 'utf8') }); } catch { /* 지워진 파일 */ }
}
// 원래부터 공개인 빈 틀과 문체 기준의 글은 비밀이 아니다. 작업 폴더가 아니라 main에 이미 올라간 틀에서 읽는다.
const TEMPLATES = ['bible/style.md', 'bible/world.md', 'bible/factions.md', 'bible/characters.md', 'bible/timeline.md',
  'planning/concepts.md', 'planning/synopsis.md', 'planning/outline.md', 'episodes/_template.md', 'reviews/_template.md'];
const committed = (path) => { try { return execFileSync('git', ['show', `origin/main:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { try { return execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } } };
const templates = TEMPLATES.map(committed).filter(Boolean);
const problems = [...forbiddenFiles(paths), ...findLeaks(files, pickSecrets(exp, templates))];
if (problems.length) { for (const p of problems) console.log(p); process.exit(1); }
console.log(`새는 곳 없음 (파일 ${files.length}개 검사)`);
