// One network refresh per five minutes. Local timers own only the display.
export function createListenerClock({read, publish, fallback, recover}) {
  let active = false, request, refreshTimer, tickTimer, expires = 0;
  const clear = () => { clearTimeout(refreshTimer); clearTimeout(tickTimer); };
  const valid = t => t && typeof t.artist === 'string' && t.artist.trim() &&
    typeof t.title === 'string' && t.title.trim();
  async function refresh() {
    if (!active || request) return;
    clearTimeout(refreshTimer);
    const controller = request = new AbortController();
    let deadline;
    const timeout = new Promise((_, reject) => {
      deadline = setTimeout(() => {
        controller.abort();
        reject(Error('Schedule timed out'));
      }, 9000);
      controller.signal.addEventListener('abort', () => {
        clearTimeout(deadline);
        reject(Error('Cancelled'));
      }, {once:true});
    });
    try {
      const data = await Promise.race([read(controller.signal), timeout]);
      if (controller !== request || !active) return;
      const {current, upcoming, serverTime} = data;
      if (!valid(current) || !Number.isSafeInteger(serverTime) || !Array.isArray(upcoming) ||
          !upcoming.length || upcoming.length > 9 || upcoming.some((t, i) =>
            !valid(t) || !Number.isSafeInteger(t.startedAt) ||
            t.startedAt <= (i ? upcoming[i-1].startedAt : serverTime))) throw Error('Invalid listener schedule');
      const received = Date.now();
      // Prefer the device clock for small CDN delays, compensate gross clock skew.
      const offset = Math.abs(serverTime - received) > 30000 ? serverTime - received : 0;
      expires = received + 300000;
      clear();
      recover();
      function tick() {
        if (!active) return;
        const now = Date.now() + offset;
        let song = current;
        const future = [];
        for (const track of upcoming) {
          if (track.startedAt <= now) song = track;
          else future.push(track);
        }
        const end = song.startedAt + song.durationSeconds * 1000;
        if (Number.isFinite(end) && end <= now) {
          song = {artist:'Christmas music, all day', title:'Santa Radio'};
        }
        publish({...data, current:song, upcoming:future});
        const next = Math.min(end > now ? end : Infinity, future[0]?.startedAt ?? Infinity);
        if (Number.isFinite(next)) tickTimer = setTimeout(tick, next - now);
      }
      tick();
      refreshTimer = setTimeout(refresh, Math.max(0, expires - Date.now()));
    } catch {
      if (!active || controller !== request) return;
      clear();
      fallback();
      refreshTimer = setTimeout(refresh, 60000);
    } finally {
      clearTimeout(deadline);
      if (controller === request) request = null;
    }
  }
  return {
    start() { if (!active) { active = true; return refresh(); } },
    refresh,
    stop() {
      active = false; clear(); request?.abort(); request = null; recover();
    },
  };
}
