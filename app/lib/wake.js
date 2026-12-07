// 작업(조사·실행) 중에는 화면이 저절로 꺼지지 않게 붙잡는다. 지원하지 않거나 거절되면 조용히 넘어간다.
export function makeWakeKeeper(nav = globalThis.navigator) {
  const api = nav?.wakeLock;
  let lock = null;
  let want = false;
  const keeper = {
    supported: Boolean(api?.request),
    get active() { return Boolean(lock); },
    async sync(busy) {
      want = Boolean(busy);
      if (!keeper.supported) return;
      if (want && !lock) {
        try { lock = await api.request('screen'); } catch { lock = null; }
      } else if (!want && lock) {
        const l = lock;
        lock = null;
        try { await l.release(); } catch { /* 이미 풀림 */ }
      }
    },
    // 화면이 꺼지거나 다른 앱으로 가면 브라우저가 잠금을 풀어 버린다
    async lost() { lock = null; },
    async visible() { if (want) await keeper.sync(true); },
  };
  return keeper;
}
