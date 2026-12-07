export function makeOnce() {
  const busy = new Set();
  return async function once(key, fn) {
    if (busy.has(key)) return undefined;
    busy.add(key);
    try {
      return await fn();
    } finally {
      busy.delete(key);
    }
  };
}

export async function runWithLease(ref, holder, fn, {
  ttl = 60000, renewEvery = 30000,
  setInterval: si = globalThis.setInterval, clearInterval: ci = globalThis.clearInterval,
} = {}) {
  const first = await ref.acquire({ holder, ttlMs: ttl });
  if (!first.acquired) return { ran: false, expiresAt: first.expiresAt };
  const timer = si(() => { ref.acquire({ holder, ttlMs: ttl }).catch(() => {}); }, renewEvery);
  try {
    await fn();
  } finally {
    ci(timer);
  }
  return { ran: true };
}
