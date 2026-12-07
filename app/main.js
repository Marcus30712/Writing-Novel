import { STEPS, nextSteps } from './lib/flow.js';
import { STATUS, newCard, pickCurrent, teamStatus, episodeId, pumpActions, needsAutoLengthFix, lengthNote } from './lib/cards.js';
import { directWrite } from './lib/direct.js';
import { conceptState } from './lib/concept.js';
import { modelFor } from './lib/models.js';
import { makeWakeKeeper } from './lib/wake.js';
import { errorMessage } from './lib/errors.js';
import { makeOnce, runWithLease } from './lib/guard.js';
import { PROFILES, MATERIALS, buildResearchPrompt, buildExecutePrompt, parseResearch, parseExecute, ResponseFormatError } from './lib/prompts.js';
import { checkLength } from './lib/length.js';
import { esc, face, cardHTML, readerHTML, markdownHTML } from './lib/render.js';

{
  const $ = (s) => document.querySelector(s);
  const ROLES = ['planner', 'writer', 'editor', 'guardian'];
  const once = makeOnce();
  let cardsMeta = { fromCache: true };
  const BIBLE = [['style', '문체 기준'], ['world', '세계·무공 경지'], ['factions', '문파·세력'], ['characters', '인물표'], ['timeline', '사건 연표']];
  const TAB = { home: renderHome, episodes: renderEpisodes, bible: renderBible, team: renderTeam };
  const tabId = `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`;

  let db = null, sample = null, isOwner = false, ready = false;
  const data = { cards: [], episodes: {}, bible: {}, planning: {}, notes: {}, reviews: {}, market: null, state: null };
  const inFlight = new Set();
  const wake = makeWakeKeeper();
  const syncWake = () => { wake.sync(inFlight.size > 0); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) wake.lost(); else wake.visible(); });

  // ---------- 화면 ----------
  let route = location.hash.replace('#', '') || 'home';
  function tab() {
    const t = route.split('-')[0];
    return TAB[t] ? t : 'home';
  }
  function go(r) {
    route = r;
    try { if (location.hash !== `#${r}`) location.hash = r; } catch { /* 해시를 못 바꾸는 화면 */ }
    render();
  }
  function render() {
    const t = tab();
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.dataset.tab === t) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    renderTeamRow();
    const st = data.state;
    $('#where').textContent = !st ? '' : st.phase === '연재' ? `${st.title || '연재'} · ${st.episode || 0}화 승인` : '작품 기획 중';
    if (!ready && t !== 'team') return;
    TAB[t]();
  }
  function notice(msg) {
    $('#view').innerHTML = `<div class="empty"><p>${esc(msg)}</p></div>`;
  }
  function renderTeamRow() {
    const s = teamStatus(data.cards);
    $('#team').innerHTML = ROLES.map((r) => `<div class="member${s[r] === '결정대기' ? ' wait' : ''}">${face(r, 60)}<b>${esc(PROFILES[r].name)}</b><span>${esc(s[r])}</span></div>`).join('');
  }
  function approveContext(card) {
    if (card.step === 'P4') {
      return { summary: data.planning.synopsis?.text?.slice(0, 600) || '' };
    }
    const id = episodeId(card.episode);
    const ep = data.episodes[id] || {};
    return {
      episode: ep,
      review: data.reviews[id] || {},
      length: ep.body ? checkLength(ep.body) : null,
      newBigElements: data.notes[id]?.newBigElements || [],
      gaps: data.reviews[id]?.gaps || [],
    };
  }
  function renderHome() {
    const open = data.cards.filter((c) => c.status !== STATUS.DONE);
    const cur = pickCurrent(data.cards);
    const done = data.cards.filter((c) => c.status === STATUS.DONE).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);
    let main = '';
    if (cur) {
      main = cardHTML(cur, { isOwner, context: STEPS[cur.step]?.mode === 'approve' ? approveContext(cur) : undefined });
      const others = open.filter((c) => c.id !== cur.id);
      if (others.length) main += others.map((c) => cardHTML(c, { isOwner })).join('');
    } else {
      const st = data.state || {};
      const startLabel = st.phase === '연재' ? `${(st.episode || 0) + 1}화 시작` : '작품 기획 시작';
      main = `<div class="empty"><p>지금 사장님을 기다리는 결정이 없어요.</p>${isOwner ? `<div class="row" style="justify-content:center"><button class="primary" data-act="start">${esc(startLabel)}</button><button data-act="direct">팀원에게 지시</button></div>` : ''}</div>`;
    }
    if (cur && isOwner) main += `<div class="row"><button data-act="direct">팀원에게 지시</button></div>`;
    const hist = done.length ? `<h2 class="section-title">최근 완료</h2>${done.map((c) => cardHTML(c, { isOwner })).join('')}` : '';
    $('#view').innerHTML = main + hist;
  }
  function renderEpisodes() {
    const id = route.split('-')[1];
    if (id && data.episodes[id]) {
      $('#view').innerHTML = `<p><a href="#episodes">← 회차 목록</a></p>${readerHTML(data.episodes[id])}`;
      return;
    }
    const list = Object.entries(data.episodes).sort(([a], [b]) => a.localeCompare(b));
    const plan = ['concepts', 'synopsis', 'outline'].filter((k) => data.planning[k]?.text);
    $('#view').innerHTML = `<h2 class="section-title">회차</h2>${list.length
      ? `<div class="list">${list.map(([k, e]) => `<a href="#episodes-${esc(k)}"><b>${esc(e.title || k)}</b><span>${esc(e.status)}${e.status === '승인' ? '' : ' · 작업 중'}</span></a>`).join('')}</div>`
      : '<p class="meta">아직 쓴 회차가 없어요.</p>'}
      ${plan.length ? `<h2 class="section-title">기획 문서</h2><div class="bible">${plan.map((k) => `<details><summary>${{ concepts: '콘셉트', synopsis: '전체 줄거리', outline: '권·회차 구성표' }[k]}</summary>${markdownHTML(data.planning[k].text)}</details>`).join('')}</div>` : ''}`;
  }
  function renderBible() {
    const m = data.market;
    $('#view').innerHTML = `<div class="bible">${BIBLE.map(([k, t]) => `<details${k === 'world' ? ' open' : ''}><summary>${t}</summary>${markdownHTML(data.bible[k]?.text || '아직 비어 있어요.')}</details>`).join('')}
      <details><summary>이번 주 시장 메모</summary>${m ? `${markdownHTML(m.text)}${(m.sources || []).filter((u) => /^https:\/\//.test(u)).map((u) => `<p class="meta"><a href="${esc(u)}">${esc(u)}</a></p>`).join('')}` : '<p class="meta">아직 시장 메모가 없어요. 매주 월요일 오전에 들어와요.</p>'}</details></div>`;
  }
  function renderTeam() {
    const team = [['planner', '콘셉트, 줄거리, 회차 구성, 기획 메모'], ['writer', '회차 초고'], ['editor', '문체·템포·끊기 다듬기와 교정'], ['guardian', '설정집 관리, 설정 확인, 연표 기록']];
    $('#view').innerHTML = team.map(([r, job]) => `<section class="member-card card"><img src="img/team-${r}.jpg" alt="${esc(PROFILES[r].name)}" loading="lazy"><h2 style="font-size:20px">${esc(PROFILES[r].name)} <span class="meta">${esc(PROFILES[r].title)}</span></h2><p class="meta">${esc(job)}</p><p>${esc(PROFILES[r].persona)}</p></section>`).join('');
  }

  // ---------- 자료 모으기 ----------
  function approvedSorted() {
    return Object.entries(data.episodes).filter(([, e]) => e.status === '승인').sort(([a], [b]) => a.localeCompare(b));
  }
  function gather(card) {
    const keys = MATERIALS[card.step] || [];
    const id = card.episode ? episodeId(card.episode) : null;
    const m = {};
    const prevApproved = approvedSorted().filter(([k]) => !id || k < id);
    for (const key of keys) {
      const [kind, which] = key.split(':');
      if (kind === 'market') continue;
      if (kind === 'bible') {
        for (const [k, t] of BIBLE) if (which === '*' || which === k) m[`설정집·${t}`] = data.bible[k]?.text || '';
      } else if (kind === 'planning') {
        m[{ concepts: '콘셉트', synopsis: '전체 줄거리', outline: '권·회차 구성표' }[which]] = data.planning[which]?.text || '';
      } else if (kind === 'notes') {
        m[`${card.episode}화 기획 메모`] = data.notes[id]?.text || '';
      } else if (kind === 'reviews') {
        if (which === 'cur') m[`${card.episode}화 팀 보고`] = JSON.stringify(data.reviews[id] || {});
        else m['지난 회차 편집 보고'] = prevApproved.slice(-3).map(([k]) => data.reviews[k]?.editor || '').join('\n');
      } else if (kind === 'episodes') {
        const ep = data.episodes[id] || {};
        if (which === 'cur') m[`${card.episode}화 원고`] = ep.body ? `# ${ep.title}\n${ep.body}` : '(아직 없음)';
        if (which === 'beforeEdit') m[`${card.episode}화 편집 전 원고`] = ep.beforeEdit || '';
        if (which === 'prev1' || which === 'prev3') {
          for (const [k, e] of prevApproved.slice(which === 'prev1' ? -1 : -3)) m[`${k} 원고`] = `# ${e.title}\n${e.body}`;
        }
        if (which === 'approvedSummary') m['승인된 회차'] = approvedSorted().map(([k, e]) => `${k} ${e.title}: ${String(e.body || '').slice(0, 160)}`).join('\n') || '(없음)';
      } else if (kind === 'target') {
        m['지시 대상'] = targetText(card.target);
      }
    }
    const role = card.step === 'E3D' ? 'writer' : card.role;
    const notes = [];
    if (card.directive && card.step !== 'DIRECT') notes.push(`사장님 수정 요청: ${card.directive}`);
    if (card.step === 'LEN' && data.episodes[id]?.body) notes.push(lengthNote(data.episodes[id].body));
    return { episode: card.episode, materials: m, market: data.market?.text || '', role, target: card.target, extra: notes.join('\n') };
  }
  function targetText(t) {
    if (!t) return '';
    const [kind, k] = t.split('/');
    if (kind === 'episodes') return data.episodes[k] ? `# ${data.episodes[k].title}\n${data.episodes[k].body}` : '';
    if (kind === 'bible') return data.bible[k]?.text || '';
    if (kind === 'planning') return data.planning[k]?.text || '';
    if (kind === 'notes') return data.notes[k]?.text || '';
    return '';
  }

  // ---------- Claude 호출 ----------
  const sampleError = errorMessage;
  const usedModel = (res, requested) => {
    const m = res?.modelApplied;
    if (typeof m === 'string' && m) return m;
    if (m && typeof m === 'object') return m.model || m.id || requested;
    return requested;
  };
  async function ask(prompt, card, phase, used) {
    const { model, effort } = modelFor(card.step, phase);
    if (!sample) throw new Error('이 화면에서는 Claude를 부를 수 없어요');
    const prog = () => document.getElementById(`prog-${card.id}`);
    const res = await sample(prompt, { model, modelTier: 'complex', effort, cache: false, onText: ({ text }) => { const p = prog(); if (p) p.textContent = `${text.length.toLocaleString('ko-KR')}자`; } });
    if (used) used[phase] = usedModel(res, model);
    if (res.truncated) throw new ResponseFormatError('응답이 중간에 끊겼어요');
    return res.text;
  }
  async function askParsed(prompt, card, parse, phase, used) {
    try {
      return parse(await ask(prompt, card, phase, used));
    } catch (e) {
      if (!(e instanceof ResponseFormatError)) throw e;
      return parse(await ask(`${prompt}\n\n주의: 직전 응답이 형식에 맞지 않았다(${e.message}). 반드시 JSON 하나만 출력한다.`, card, phase, used));
    }
  }

  // ---------- 저장 ----------
  const save = (path, body) => db.doc(path).set(body);
  const merge = async (path, body) => {
    const ref = db.doc(path);
    const snap = await ref.get();
    return snap.exists ? ref.update(body) : ref.set(body);
  };
  async function putCard(card) {
    card.updatedAt = Date.now();
    await save(`cards/${card.id}`, card);
  }
  async function addReport(card, report) {
    if (!card.episode || !report) return;
    const id = episodeId(card.episode);
    const prev = data.reviews[id]?.[card.role];
    await merge(`reviews/${id}`, { [card.role]: prev ? `${prev}\n${report}` : report });
  }

  async function applyResult(card, out, choice) {
    const id = card.episode ? episodeId(card.episode) : null;
    const ep = id ? data.episodes[id] || {} : {};
    const result = {};
    switch (card.step) {
      case 'P1': {
        const rows = out.concepts.map((c, i) => `| ${i + 1} | ${c.title} | ${c.pitch} | ${c.hero} | ${c.fun} | ${c.pros} | ${c.cons} |`).join('\n');
        const picked = choice.option?.title || choice.directive || '';
        await save('planning/concepts', { text: `# 콘셉트 후보\n\n| 후보 | 제목 후보 | 한 줄 소개 | 주인공 | 핵심 재미 | 장점 | 단점 |\n|---|---|---|---|---|---|---|\n${rows}\n\n## 사장님 선택\n${picked}` });
        await merge('project/state', conceptState(out.concepts));
        break;
      }
      case 'P2':
        await save('planning/synopsis', { text: out.synopsis });
        await save('planning/outline', { text: out.outline });
        break;
      case 'P3':
        await save('bible/world', { text: out.world });
        await save('bible/factions', { text: out.factions });
        await save('bible/characters', { text: out.characters });
        break;
      case 'E1':
        await save(`notes/${id}`, { text: `${out.memo}\n\n## 새 큰 요소\n${(out.newBigElements || []).join(', ') || '없음'}`, newBigElements: out.newBigElements || [] });
        break;
      case 'E2': case 'E3F': case 'E3D': case 'E4': case 'E5R': case 'LEN': {
        const status = card.step === 'E4' || card.step === 'E5R' || (card.step === 'LEN' && card.role === 'editor') ? '검토중' : '초고';
        const body = { title: out.title || ep.title || `${card.episode}화`, status, body: out.body };
        if (card.step === 'E4') body.beforeEdit = ep.body || '';
        else if (ep.beforeEdit) body.beforeEdit = ep.beforeEdit;
        await save(`episodes/${id}`, body);
        result.lengthOk = checkLength(out.body).ok;
        break;
      }
      case 'E3': case 'E5':
        result.mismatches = (out.mismatches || []).length;
        if (card.step === 'E5') result.contentChanged = out.contentChanged === true;
        if (result.mismatches) await merge(`reviews/${id}`, { mismatches: out.mismatches });
        break;
      case 'E6':
        await merge(`reviews/${id}`, { gaps: out.gaps || [] });
        break;
      case 'E8': {
        const tl = data.bible.timeline?.text || '# 사건 연표\n\n| 회차 | 사건 | 새로 생긴 설정 | 기록자 |\n|---|---|---|---|';
        await save('bible/timeline', { text: `${tl.trimEnd()}\n${out.timelineRow}` });
        if (out.characterAdds) await save('bible/characters', { text: `${(data.bible.characters?.text || '').trimEnd()}\n${out.characterAdds}` });
        await merge('project/state', { episode: card.episode });
        break;
      }
      case 'DIRECT': {
        const [kind, k] = String(card.target || '').split('/');
        const w = directWrite(card.target, out, kind === 'episodes' ? data.episodes[k] || {} : {});
        if (kind === 'episodes') await save(w.path, w.data);
        else await merge(w.path, w.data);
        break;
      }
    }
    await addReport(card, out.report);
    return result;
  }

  // ---------- 카드 실행 ----------
  function flash(msg) {
    const el = document.getElementById('flash');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(flash.t);
    flash.t = setTimeout(() => { el.hidden = true; }, 6000);
  }
  async function withLease(card, fn) {
    if (inFlight.has(card.id)) return;
    inFlight.add(card.id);
    syncWake();
    try {
      const r = await runWithLease(db.doc(`cards/${card.id}`), tabId, fn, { ttl: 60000, renewEvery: 30000 });
      if (!r.ran) {
        const at = r.expiresAt ? new Date(r.expiresAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '';
        flash(`다른 화면에서 이 카드를 처리하고 있어요.${at ? ` ${at} 이후에 다시 눌러 주세요.` : ''}`);
      }
    } catch (e) {
      await putCard({ ...card, status: STATUS.ERROR, error: sampleError(e) }).catch(() => {});
    } finally {
      inFlight.delete(card.id);
      syncWake();
    }
  }

  async function research(card) {
    await withLease(card, async () => {
      if (card.step === 'DIRECT') {
        await execute({ ...card }, { directive: card.directive });
        return;
      }
      const used = {};
      const r = await askParsed(buildResearchPrompt(card.step, gather(card)), card, parseResearch, 'research', used);
      await putCard({ ...card, status: STATUS.WAIT, research: r, error: null, models: { ...(card.models || {}), ...(used.research ? { research: used.research } : {}) } });
    });
  }

  async function execute(card, choice) {
    const run = { ...card, status: STATUS.RUN, choice, error: null };
    await putCard(run);
    const ctx = gather(run);
    if (run.step === 'E3D') ctx.role = 'writer';
    const parse = (t) => parseExecute(run.step, t, run.role, run.target);
    const used = {};
    let out = await askParsed(buildExecutePrompt(run.step, ctx, choice), run, parse, 'execute', used);
    if (needsAutoLengthFix(run.step) && out.body) {
      const len = checkLength(out.body);
      if (!len.ok) {
        const fix = `${len.diff < 0 ? `${-len.diff}자 부족` : `${len.diff}자 초과`}. 공백 포함 4,500~6,000자에 맞춰 다시 쓴다. 사건과 설정은 바꾸지 않는다.`;
        out = await askParsed(buildExecutePrompt(run.step, { ...ctx, extra: fix }, choice), run, parse, 'execute', used);
      }
    }
    const result = await applyResult(run, out, choice);
    await putCard({ ...run, status: STATUS.DONE, report: out.report || '', result, models: { ...(run.models || {}), ...(used.execute ? { execute: used.execute } : {}) } });
    await spawn(run, result);
  }

  async function spawn(card, result) {
    for (const n of nextSteps(card, result)) {
      await putCard(newCard({ ...n, role: n.role || (n.step === 'LEN' ? card.role : undefined) }, Date.now()));
    }
  }

  async function onGo(id) {
    const card = data.cards.find((c) => c.id === id);
    if (!card || card.status !== STATUS.WAIT) return;
    const picked = document.querySelector(`input[name="opt-${CSS.escape(id)}"]:checked`)?.value;
    const directive = document.querySelector(`textarea[data-for="${CSS.escape(id)}"]`)?.value.trim() || '';
    if (picked === 'refresh') {
      await putCard({ ...card, status: STATUS.RESEARCH, research: null });
      return;
    }
    if (picked === 'direct' && !directive) {
      document.querySelector(`textarea[data-for="${CSS.escape(id)}"]`)?.focus();
      return;
    }
    const option = picked !== 'direct' && picked != null ? card.research?.options?.[Number(picked)] : null;
    const choice = option ? { option, ...(directive ? { directive } : {}) } : { directive };
    await withLease(card, () => execute(card, choice));
  }

  async function onDecide(id, decision) {
    const card = data.cards.find((c) => c.id === id);
    if (!card || card.status !== STATUS.WAIT) return;
    const area = document.querySelector(`input[name="area-${CSS.escape(id)}"]:checked`)?.value;
    const memo = document.querySelector(`textarea[data-for="${CSS.escape(id)}"]`)?.value.trim() || '';
    const result = decision === 'approve' ? { decision } : { decision, area };
    if (card.step === 'E7') {
      const epId = episodeId(card.episode);
      if (decision === 'approve') await merge(`episodes/${epId}`, { status: '승인' });
      await merge(`reviews/${epId}`, { owner: decision === 'approve' ? '승인' : `수정 요청(${area}): ${memo}` });
    }
    if (card.step === 'P4' && decision === 'approve') await merge('project/state', { phase: '연재', episode: 0 });
    await putCard({ ...card, status: STATUS.DONE, choice: { directive: memo, decision, area }, result });
    for (const n of nextSteps(card, result)) {
      const c = newCard(n, Date.now());
      if (memo && decision === 'revise') c.directive = memo;
      await putCard(c);
    }
  }

  async function onRetry(id) {
    const c = data.cards.find((x) => x.id === id);
    if (!c || c.status !== STATUS.ERROR) return;
    const mode = STEPS[c.step]?.mode;
    if (mode === 'auto' || c.step === 'DIRECT') {
      await putCard({ ...c, status: c.step === 'DIRECT' ? STATUS.RESEARCH : STATUS.RUN, choice: null, error: null });
    } else if (c.choice && c.research) {
      const ready = { ...c, status: STATUS.WAIT, error: null };
      await putCard(ready);
      await withLease(ready, () => execute(ready, c.choice));
    } else {
      await putCard({ ...c, status: STATUS.RESEARCH, research: null, error: null });
    }
  }

  async function onStart() {
    if (pickCurrent(data.cards)) return;
    const st = data.state || {};
    const c = st.phase === '연재' ? newCard({ step: 'E1', episode: (st.episode || 0) + 1 }, Date.now()) : newCard({ step: 'P1' }, Date.now());
    await putCard(c);
  }

  function openDirect() {
    const opts = [
      ...Object.entries(data.episodes).map(([k, e]) => [`episodes/${k}`, `원고 · ${e.title || k}`]),
      ...BIBLE.map(([k, t]) => [`bible/${k}`, `설정집 · ${t}`]),
      ['planning/synopsis', '기획 · 전체 줄거리'], ['planning/outline', '기획 · 구성표'],
    ];
    $('#d-target').innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    $('#d-text').value = '';
    $('#d-err').hidden = true;
    $('#direct').showModal();
  }
  async function sendDirect(ev) {
    if (ev.submitter?.value !== 'send') return;
    const text = $('#d-text').value.trim();
    if (!text) { ev.preventDefault(); $('#d-err').hidden = false; return; }
    const target = $('#d-target').value;
    const ep = target.startsWith('episodes/') ? Number(target.slice(-3)) : null;
    await putCard(newCard({ step: 'DIRECT', role: $('#d-role').value, target, directive: text, episode: ep }, Date.now()));
  }

  // ---------- 자동 진행 ----------
  const staleSent = new Set();
  function pump() {
    if (!isOwner || !sample) return;
    for (const { type, card: c } of pumpActions(data.cards, Date.now(), inFlight, cardsMeta)) {
      if (type === 'stale') {
        if (staleSent.has(`${c.id}:${c.updatedAt}`)) continue;
        staleSent.add(`${c.id}:${c.updatedAt}`);
        db.doc(`cards/${c.id}`).update({ status: STATUS.ERROR, error: '작업이 중단됐어요(앱이 닫혔거나 너무 오래 걸렸어요).', updatedAt: Date.now() }).catch(() => {});
      } else if (type === 'research') {
        research(c);
      } else {
        withLease(c, () => execute(c, {}));
      }
    }
  }

  // ---------- 시작 ----------
  function listen(path, onDocs, isDoc = false) {
    const ref = isDoc ? db.doc(path) : db.collection(path);
    return ref.onSnapshot((snap) => { onDocs(snap); render(); }, () => notice('저장 공간에 연결하지 못했어요. 잠시 뒤 다시 열어 주세요.'));
  }
  const toMap = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));

  document.addEventListener('click', (ev) => {
    const link = ev.target.closest('a[href^="#"]');
    if (link) {
      ev.preventDefault();
      go(link.getAttribute('href').slice(1));
      return;
    }
    const b = ev.target.closest('button[data-act]');
    if (!b || !isOwner) return;
    const id = b.dataset.id;
    ({
      go: () => once(`go:${id}`, () => onGo(id)),
      approve: () => once(`decide:${id}`, () => onDecide(id, 'approve')),
      revise: () => once(`decide:${id}`, () => onDecide(id, 'revise')),
      retry: () => once(`retry:${id}`, () => onRetry(id)),
      start: () => once('start', onStart),
      direct: openDirect,
    })[b.dataset.act]?.();
  });
  $('#direct-form').addEventListener('submit', sendDirect);
  window.addEventListener('hashchange', () => { route = location.hash.replace('#', '') || 'home'; render(); });

  (async () => {
    render();
    const timer = setTimeout(() => { if (!ready) notice('작업실 데이터를 아직 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'); }, 10000);
    const claude = window.claude;
    if (!claude?.use) { clearTimeout(timer); notice('claude.ai에서 열어야 쓸 수 있어요.'); return; }
    const [d, u, s] = await Promise.all([claude.use('db'), claude.use('user'), claude.use('sample')]);
    db = d; sample = s;
    if (!db) { clearTimeout(timer); notice('claude.ai에 로그인해야 볼 수 있어요.'); return; }
    isOwner = (await u?.isOwner?.()) ?? false;
    if (!isOwner) { clearTimeout(timer); notice('이 작업실은 사장님 전용이에요. 완성된 원고는 GitHub 저장소에서 볼 수 있어요.'); return; }
    listen('project/state', (snap) => { data.state = snap.exists ? snap.data() : { phase: '기획', episode: 0, title: '' }; ready = true; clearTimeout(timer); }, true);
    listen('cards', (snap) => { data.cards = snap.docs.map((x) => x.data()); cardsMeta = snap.metadata || { fromCache: false }; queueMicrotask(pump); });
    setInterval(pump, 60000);
    listen('episodes', (snap) => { data.episodes = toMap(snap); });
    listen('bible', (snap) => { data.bible = toMap(snap); });
    listen('planning', (snap) => { data.planning = toMap(snap); });
    listen('notes', (snap) => { data.notes = toMap(snap); });
    listen('reviews', (snap) => { data.reviews = toMap(snap); });
    db.collection('market').orderBy('createdAt', 'desc').limit(1).onSnapshot((snap) => { data.market = snap.docs[0]?.data() || null; render(); }, () => {});
  })();
}
