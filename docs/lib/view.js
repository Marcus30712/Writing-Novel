export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function paras(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
}

export function markdownHTML(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let table = [];
  const flush = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\|\s*:?-/.test(r)).map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
    const [h, ...b] = rows;
    out.push(`<div class="scroll"><table><thead><tr>${h.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    table = [];
  };
  for (const l of lines) {
    if (l.trim().startsWith('|')) { table.push(l.trim()); continue; }
    flush();
    if (/^#{1,3}\s/.test(l)) out.push(`<h3>${esc(l.replace(/^#+\s*/, ''))}</h3>`);
    else if (/^>\s?/.test(l)) out.push(`<p class="meta">${esc(l.replace(/^>\s?/, ''))}</p>`);
    else if (/^\s*[-*]\s/.test(l)) out.push(`<p class="li">• ${esc(l.replace(/^\s*[-*]\s/, ''))}</p>`);
    else if (l.trim()) out.push(`<p>${esc(l)}</p>`);
  }
  flush();
  return out.join('');
}

export function introHTML(pub) {
  if (!pub || pub.phase !== '연재' || !pub.title) {
    return `<section class="intro"><p class="eyebrow">작품</p><h2>작품 준비 중</h2><p class="meta">AI 작가 팀이 콘셉트를 고르고 있어요. 전통 무협을 요즘 웹소설 문체로 씁니다.</p></section>`;
  }
  const n = (pub.approved || []).length;
  return `<section class="intro"><p class="eyebrow">작품</p><h2>${esc(pub.title)}</h2><p class="pitch">${esc(pub.pitch)}</p><p class="meta">${n}화 승인${pub.updated ? ` · ${esc(pub.updated)} 갱신` : ''}</p></section>`;
}

export function episodeListHTML(pub, opened) {
  const nums = pub?.approved || [];
  if (!nums.length) return '<p class="meta empty">아직 공개된 회차가 없어요.</p>';
  return `<ul class="eps">${nums.map((n) => {
    const o = opened.get(n);
    if (o && o !== 'bad') {
      return `<li class="ep open"><a href="#ep-${n}"><b>${n}화</b><span>${esc(o.title)}</span></a></li>`;
    }
    const msg = o === 'bad' ? '열쇠가 맞지 않아요. 설정에서 다시 넣어 주세요.' : '이 원고는 작가실 주인만 볼 수 있어요';
    return `<li class="ep locked"><span class="lock" aria-hidden="true">🔒</span><b>${n}화</b><small>${msg}</small></li>`;
  }).join('')}</ul>`;
}

export function readerHTML(n, ep, hasPrev, hasNext) {
  const nav = `<nav class="epnav">${hasPrev ? `<a href="#ep-${n - 1}">← ${n - 1}화</a>` : '<span></span>'}<a href="#home">목록</a>${hasNext ? `<a href="#ep-${n + 1}">${n + 1}화 →</a>` : '<span></span>'}</nav>`;
  return `<article class="reader"><p class="eyebrow">${n}화</p><h2>${esc(ep.title)}</h2><div class="prose">${paras(ep.body)}</div>${nav}</article>`;
}

const BIBLE = [['world', '세계·무공 경지'], ['factions', '문파·세력'], ['characters', '인물표'], ['timeline', '사건 연표'], ['style', '문체 기준']];
const PLAN = [['synopsis', '전체 줄거리'], ['outline', '권·회차 구성표']];
export function bibleHTML(bible = {}, planning = {}) {
  const part = (list, src) => list.filter(([k]) => src[k]).map(([k, t]) => `<details><summary>${t}</summary>${markdownHTML(src[k])}</details>`).join('');
  return `<section class="bible"><h2 class="section">설정집</h2>${part(BIBLE, bible)}${part(PLAN, planning)}</section>`;
}

const TEAM = [
  ['planner', '윤서경', '기획팀 · 플래너', '콘셉트, 줄거리, 회차 구성', '노련하고 차분해요. 큰 그림과 시장성을 따지고, 제안에는 늘 추천을 붙여요.'],
  ['writer', '채다온', '제작팀 · 작가', '회차 초고', '밝고 상상력이 넘쳐요. 쓰는 속도가 빠르고 싸움 장면에 신이 나요.'],
  ['editor', '강유진', '제작팀 · 에디터', '문체, 템포, 교정', '침착하고 정확해요. 군더더기는 가차 없이 잘라내요.'],
  ['guardian', '백소연', '보조팀 · 가디언', '설정집 관리, 설정 확인', '꼼꼼하고 신중해요. 설정이 어긋나면 근거를 붙여 알려 줘요.'],
];
export function teamHTML() {
  return `<section class="team"><h2 class="section">팀</h2>${TEAM.map(([r, name, title, job, persona]) => `<article class="member"><img src="img/face-${r}.jpg" alt="${name}" width="72" height="72"><div><h3>${name}</h3><p class="meta">${title} — ${job}</p><p>${persona}</p></div></article>`).join('')}<p class="meta">사장님이 방향을 정하고 승인하면, 네 사람이 조사하고 옵션을 내고, 고른 대로 씁니다.</p></section>`;
}
