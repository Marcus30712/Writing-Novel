import { sealJson } from '../../docs/lib/seal.js';

const BIBLE = ['style', 'world', 'factions', 'characters', 'timeline'];
const PLANNING = ['concepts', 'synopsis', 'outline'];
const text = (group, k) => String(group?.[k]?.text ?? '');

export async function buildPublic(exp, publicKey, today) {
  const state = exp.state || {};
  const serial = state.phase === '연재';
  const approvedIds = Object.entries(exp.episodes || {})
    .filter(([, e]) => e?.status === '승인')
    .map(([id]) => id)
    .sort();
  const sealed = [];
  const add = async (name, id, kind, value) => {
    sealed.push({ name, content: { id, kind, sealed: await sealJson(value, publicKey) } });
  };
  for (const id of approvedIds) {
    const e = exp.episodes[id];
    await add(`${id}.json`, id, 'episode', { title: e.title ?? '', status: e.status, body: e.body ?? '' });
    if (exp.notes?.[id]) await add(`notes-${id}.json`, id, 'notes', { text: exp.notes[id].text ?? '' });
    if (exp.reviews?.[id]) await add(`reviews-${id}.json`, id, 'reviews', exp.reviews[id]);
  }
  if (serial) {
    await add('bible.json', 'bible', 'bible', Object.fromEntries(BIBLE.map((k) => [k, text(exp.bible, k)])));
    await add('planning.json', 'planning', 'planning', Object.fromEntries(PLANNING.map((k) => [k, text(exp.planning, k)])));
  }
  const publicJson = {
    title: serial ? String(state.title ?? '') : '',
    pitch: serial ? String(state.pitch ?? '') : '',
    phase: serial ? '연재' : '기획',
    approved: approvedIds.map((id) => Number(id.slice(2))),
    updated: today,
  };
  return { publicJson, sealed };
}
