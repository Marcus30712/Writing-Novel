import { STEPS } from './flow.js';
import { STATUS } from './cards.js';
import { PROFILES } from './prompts.js';
import { modelLabel } from './models.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function face(role, size = 40) {
  if (!PROFILES[role]) {
    return `<span class="face face-owner" style="width:${size}px;height:${size}px" aria-hidden="true">사</span>`;
  }
  return `<img class="face" src="img/face-${role}.jpg" width="${size}" height="${size}" alt="${esc(PROFILES[role].name)}">`;
}

function who(role) {
  return PROFILES[role] ? PROFILES[role].name : '사장님';
}

function paras(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function head(card) {
  const ep = card.episode ? `${card.episode}화 · ` : '';
  const label = STEPS[card.step]?.label ?? card.step;
  return `<header class="card-head">${face(card.role)}<div><b>${esc(who(card.role))}</b><span class="sub">${esc(ep + label)}</span></div><span class="chip chip-${esc(card.status)}">${esc(card.status)}</span></header>`;
}

function optionsForm(card, isOwner) {
  const r = card.research || { summary: '', options: [], reason: '' };
  const name = `opt-${card.id}`;
  const opts = r.options.map((o, i) => `
    <label class="opt${o.recommended ? ' rec' : ''}">
      <input type="radio" name="${name}" value="${i}"${o.recommended ? ' checked' : ''}${isOwner ? '' : ' disabled'}>
      <span><b>${esc(o.title)}</b>${o.recommended ? ' <em class="tag">추천</em>' : ''}<small>${esc(o.detail)}</small></span>
    </label>`).join('');
  const refresh = card.step === 'P1'
    ? `<label class="opt"><input type="radio" name="${name}" value="refresh"${isOwner ? '' : ' disabled'}><span><b>새 후보 3개 다시 받기</b></span></label>`
    : '';
  const direct = `<label class="opt"><input type="radio" name="${name}" value="direct"${isOwner ? '' : ' disabled'}><span><b>직접 지시하기</b></span></label>
    <textarea class="directive" data-for="${esc(card.id)}" rows="2" placeholder="예: 시점은 주인공 1인칭으로"${isOwner ? '' : ' disabled'}></textarea>`;
  const go = isOwner ? `<button class="primary" data-act="go" data-id="${esc(card.id)}">이대로 진행</button>` : '';
  return `<div class="research"><p>${esc(r.summary)}</p>${r.reason ? `<p class="reason">추천 이유: ${esc(r.reason)}</p>` : ''}</div>
    <fieldset class="opts"><legend class="sr">옵션</legend>${opts}${refresh}${direct}</fieldset>${go}`;
}

function approveBlock(card, isOwner, ctx = {}) {
  let body = '';
  let areas;
  if (card.step === 'E7') {
    const ep = ctx.episode || {};
    const rv = ctx.review || {};
    const len = ctx.length;
    const big = ctx.newBigElements || [];
    const gaps = ctx.gaps || [];
    body = `
      <p class="meta">분량: ${len ? `${len.n.toLocaleString('ko-KR')}자 ${len.ok ? '(기준 통과)' : '(기준 벗어남)'}` : '확인 전'}</p>
      <p class="meta">새 큰 요소: ${big.length ? esc(big.join(', ')) : '없음'}</p>
      ${gaps.length ? `<div class="note"><b>윤서경의 기획 대비 메모</b><ul>${gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul></div>` : ''}
      <details><summary>원고 전문 — ${esc(ep.title)}</summary><div class="prose">${paras(ep.body)}</div></details>
      <details><summary>팀 보고</summary>${['planner', 'writer', 'guardian', 'editor'].map((r) => rv[r] ? `<p><b>${esc(who(r))}</b><br>${esc(rv[r])}</p>` : '').join('')}</details>`;
    areas = [['setting', '설정'], ['wording', '표현'], ['direction', '방향']];
  } else {
    body = `<p class="meta">줄거리, 1권 구성표, 설정집 초안이 준비됐습니다. 원고 탭과 설정집 탭에서 확인할 수 있어요.</p>
      ${ctx.summary ? `<div class="prose">${paras(ctx.summary)}</div>` : ''}`;
    areas = [['synopsis', '줄거리·구성표'], ['bible', '설정집']];
  }
  if (!isOwner) return body;
  const name = `area-${card.id}`;
  return `${body}
    <div class="revise">
      <span class="sub">수정을 요청한다면 어디를 고칠까요?</span>
      <div class="areas">${areas.map(([v, l], i) => `<label><input type="radio" name="${name}" value="${v}"${i === 0 ? ' checked' : ''}> ${l}</label>`).join('')}</div>
      <textarea class="directive" data-for="${esc(card.id)}" rows="2" placeholder="고칠 내용을 적어 주세요"></textarea>
    </div>
    <div class="row"><button class="primary" data-act="approve" data-id="${esc(card.id)}">승인</button><button data-act="revise" data-id="${esc(card.id)}">수정 요청</button></div>`;
}

export function cardHTML(card, { isOwner = false, context } = {}) {
  let inner = '';
  if (card.status === STATUS.RESEARCH || card.status === STATUS.RUN) {
    const word = card.status === STATUS.RESEARCH ? '자료를 살펴보는 중' : '작업하는 중';
    inner = `<p class="working"><span class="dot" aria-hidden="true"></span>${word}… <span class="prog" id="prog-${esc(card.id)}"></span></p>`;
  } else if (card.status === STATUS.ERROR) {
    inner = `<p class="err">${esc(card.error || '알 수 없는 오류')}</p>${isOwner ? `<button data-act="retry" data-id="${esc(card.id)}">다시 시도</button>` : ''}`;
  } else if (card.status === STATUS.WAIT) {
    inner = STEPS[card.step]?.mode === 'approve' ? approveBlock(card, isOwner, context) : optionsForm(card, isOwner);
  } else {
    const choice = card.choice?.option?.title || card.choice?.directive || '';
    const used = [card.models?.research && `조사 ${modelLabel(card.models.research)}`, card.models?.execute && `실행 ${modelLabel(card.models.execute)}`].filter(Boolean).join(' · ');
    inner = `${choice ? `<p class="meta">선택: ${esc(choice)}</p>` : ''}<details><summary>보고 보기</summary><p>${esc(card.report || '')}</p>${card.research?.summary ? `<p class="meta">조사: ${esc(card.research.summary)}</p>` : ''}${used ? `<p class="meta">모델: ${esc(used)}</p>` : ''}</details>`;
  }
  return `<article class="card card-${card.status === STATUS.DONE ? 'done' : 'open'}" data-id="${esc(card.id)}">${head(card)}${inner}</article>`;
}

export function readerHTML(ep) {
  return `<article class="reader"><h2>${esc(ep.title)}</h2><p class="meta">${esc(ep.status)}${ep.status !== '승인' ? ' · 작업 중' : ''}</p><div class="prose">${paras(ep.body)}</div></article>`;
}

export function markdownHTML(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let table = [];
  const flush = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\|\s*-/.test(r)).map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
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
