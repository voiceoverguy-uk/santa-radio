// Display reads only. Never suspend programme output, timed actions or writes.
// Start a fresh read on return without replaying missed intervals.
export function pollWhileVisible(read, interval, backgroundInterval = 0) {
  let timer, disposed = false, running = false, resume = false;
  const schedule = () => {
    clearTimeout(timer);
    const delay = document.hidden ? backgroundInterval : interval;
    if (!disposed && delay) timer = setTimeout(tick, delay);
  };
  async function tick() {
    if (disposed || running || (document.hidden && !backgroundInterval)) return;
    running = true;
    try { await read(); }
    finally {
      running = false;
      if (resume && !disposed && !document.hidden) {
        resume = false;
        tick();
      } else schedule();
    }
  }
  function visibility() {
    clearTimeout(timer);
    resume = !document.hidden && running;
    if (running) return;
    if (document.hidden) schedule();
    else tick();
  }
  document.addEventListener('visibilitychange', visibility);
  tick();
  return () => {
    disposed = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', visibility);
  };
}
