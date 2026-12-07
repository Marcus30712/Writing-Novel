import { openJson, isPrivateKey } from './lib/seal.js';
import { introHTML, episodeListHTML, readerHTML, bibleHTML, teamHTML } from './lib/view.js';

{
  const $ = (s) => document.querySelector(s);
  const KEY = 'wnovel.key';
  const THEME = 'wnovel.theme';
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
    set: (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* 저장 불가 */ } },
  };
  let pub = null;
  const opened = new Map();
  let bible = null;
  let planning = null;
  let badExtra = false;

  function applyTheme() {
    const t = store.get(THEME);
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }

  async function fetchJson(path) {
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${path} ${r.status}`);
    return r.json();
  }

  async function unlock() {
    opened.clear();
    badExtra = false;
    bible = null;
    planning = null;
    const key = store.get(KEY);
    if (!key || !pub) return;
    const open = async (name) => openJson((await fetchJson(`data/sealed/${name}`)).sealed, key);
    await Promise.all((pub.approved || []).map(async (n) => {
      try { opened.set(n, await open(`ep${String(n).padStart(3, '0')}.json`)); } catch { opened.set(n, 'bad'); }
    }));
    if (pub.phase === '연재') {
      try { bible = await open('bible.json'); } catch { bible = null; badExtra = true; }
      try { planning = await open('planning.json'); } catch { planning = null; badExtra = true; }
    }
  }

  function route() {
    const h = location.hash.replace('#', '') || 'home';
    const ep = /^ep-(\d+)$/.exec(h);
    const tab = ep ? 'episodes' : (['home', 'episodes', 'team', 'settings'].includes(h) ? h : 'home');
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const view = $('#view');
    if (!pub) { view.innerHTML = '<p class="meta">작품 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; return; }
    if (ep) {
      const n = Number(ep[1]);
      const o = opened.get(n);
      const list = pub.approved || [];
      if (!o || o === 'bad') { view.innerHTML = `${episodeListHTML(pub, opened)}`; return; }
      view.innerHTML = readerHTML(n, o, list.includes(n - 1), list.includes(n + 1));
      window.scrollTo(0, 0);
      return;
    }
    if (tab === 'team') { view.innerHTML = teamHTML(); return; }
    if (tab === 'settings') { view.innerHTML = settingsHTML(); return; }
    const eps = `<h2 class="section">원고</h2>${episodeListHTML(pub, opened)}`;
    const extra = bible || planning ? bibleHTML(bible || {}, planning || {}) : '';
    view.innerHTML = tab === 'episodes' ? eps + extra : `${introHTML(pub)}${eps}${extra}${teamHTML()}`;
  }

  function settingsHTML() {
    const has = Boolean(store.get(KEY));
    const t = store.get(THEME) || 'system';
    return `<section class="settings"><h2 class="section">설정</h2>
      <label for="theme">화면 밝기</label>
      <select id="theme"><option value="system"${t === 'system' ? ' selected' : ''}>시스템 설정 따르기</option><option value="light"${t === 'light' ? ' selected' : ''}>밝게</option><option value="dark"${t === 'dark' ? ' selected' : ''}>어둡게</option></select>
      <label for="key">원고 열쇠</label>
      <textarea id="key" rows="4" autocomplete="off" spellcheck="false" placeholder="${has ? '열쇠가 저장돼 있어요' : '받은 열쇠를 붙여 넣으세요'}"></textarea>
      <p class="meta">이 브라우저에만 저장돼요. 어디로도 보내지 않아요.</p>
      <div class="row"><button class="primary" id="key-save">저장</button><button id="key-clear">지우기</button></div>
      <p class="note" id="key-msg" role="status"${has ? '' : ' hidden'}>${has ? '열쇠가 이 브라우저에 저장돼 있어요.' : ''}</p></section>`;
  }

  document.addEventListener('click', async (e) => {
    if (e.target.closest('#key-save')) {
      const v = $('#key').value.trim();
      const msg = $('#key-msg');
      if (!v) { $('#key').focus(); return; }
      msg.hidden = false;
      if (!(await isPrivateKey(v))) { msg.textContent = '원고 열쇠 모양이 아니에요. 받은 열쇠 전체를 그대로 붙여 넣어 주세요.'; return; }
      store.set(KEY, v);
      await unlock();
      const vals = [...opened.values()];
      const ok = vals.some((o) => o !== 'bad') || Boolean(bible || planning);
      const bad = vals.some((o) => o === 'bad') || badExtra;
      msg.textContent = bad && !ok ? '열쇠가 맞지 않아요. 다시 확인해 주세요.'
        : ok ? '열쇠를 저장했어요. 원고를 열 수 있어요.'
        : '열쇠를 저장했어요. 아직 공개된 원고가 없어서 맞는지는 첫 원고가 올라오면 확인돼요.';
      $('#key').value = '';
    } else if (e.target.closest('#key-clear')) {
      store.set(KEY, '');
      await unlock();
      route();
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'theme') { store.set(THEME, e.target.value === 'system' ? '' : e.target.value); applyTheme(); }
  });
  window.addEventListener('hashchange', route);

  (async () => {
    applyTheme();
    try { pub = await fetchJson('data/public.json'); } catch { pub = null; }
    await unlock();
    route();
  })();
}
