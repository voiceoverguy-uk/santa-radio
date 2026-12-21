import { useSyncExternalStore } from 'react';
import { countdownDay } from '../lib/countdownArtwork.js';

// One clock shared by the player and all mounted gallery images.
const listeners = new Set();
let timer;
function sync() {
  clearTimeout(timer);
  const next = new Date();
  next.setHours(24,0,0,0);
  timer = setTimeout(sync, Math.max(100, next.getTime() - Date.now()));
  listeners.forEach(listener => listener());
}
function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pageshow',sync);
    sync();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('pageshow',sync);
    }
  };
}
export const useCountdownDay = () => useSyncExternalStore(subscribe, countdownDay, () => null);
