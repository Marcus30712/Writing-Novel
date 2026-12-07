export function directKind(target) {
  return String(target || '').startsWith('episodes/') ? 'episode' : 'doc';
}

export function directWrite(target, out, current = {}) {
  if (directKind(target) === 'episode') {
    return { path: target, data: { ...current, title: out.title || current.title || '', body: out.body } };
  }
  return { path: target, data: { text: out.content } };
}
