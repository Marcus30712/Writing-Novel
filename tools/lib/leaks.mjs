// RSA 개인 열쇠(PKCS#8)의 고정된 앞부분. 줄바꿈으로 접혀 있어도 찾도록 공백을 지운 글에서 찾는다.
const PRIVATE_KEY = /MII[A-Za-z0-9+/]{3}IBADANBgkqhkiG9w0BAQEFAAS/;
const PLAINTEXT_FILE = /^(episodes\/ep\d+\.md|planning\/notes\/ep\d+\.md|reviews\/ep\d+\.md)$/;
const MIN_TITLE = 4;

export function forbiddenFiles(paths) {
  return paths.filter((p) => PLAINTEXT_FILE.test(p)).map((p) => `${p}: 원고·기획 메모·팀 보고를 평문 파일로 두면 안 됨(잠금 파일만 올림)`);
}

function sentences(text) {
  return String(text ?? '')
    .split(/(?<=[.!?。？！])\s+|\n+/)
    .map((s) => s.replace(/^[#>\-*|\s]+/, '').replace(/[.!?。？！]+$/, '').trim())
    .filter((s) => s.length >= 15);
}

function spread(list, n) {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
}

export function pickSecrets(exp, publicTexts = []) {
  const out = [];
  for (const e of Object.values(exp.episodes || {})) {
    if (e?.title && String(e.title).trim().length >= MIN_TITLE) out.push(String(e.title).trim());
    out.push(...spread(sentences(e?.body), 5));
  }
  for (const group of [exp.notes, exp.reviews]) {
    for (const d of Object.values(group || {})) {
      const texts = typeof d === 'string' ? [d] : Object.values(d || {}).filter((v) => typeof v === 'string');
      for (const x of texts) out.push(...spread(sentences(x), 5));
    }
  }
  const { style, ...bible } = exp.bible || {};
  for (const group of [bible, exp.planning]) {
    for (const d of Object.values(group || {})) out.push(...spread(sentences(d?.text), 5));
  }
  return [...new Set(out)].filter((s) => !publicTexts.some((p) => p.includes(s)));
}

export function findLeaks(files, secrets) {
  const problems = [];
  for (const { path, text } of files) {
    if (PRIVATE_KEY.test(text.replace(/\s+/g, ''))) problems.push(`${path}: 개인 열쇠로 보이는 글이 들어 있음`);
    const hit = secrets.find((s) => text.includes(s));
    if (hit) problems.push(`${path}: 잠가야 할 글이 들어 있음 ("${hit.slice(0, 12)}…")`);
  }
  return problems;
}
