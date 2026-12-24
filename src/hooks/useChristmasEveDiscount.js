import { useEffect, useState } from 'react';

const eveStart = Date.parse('2026-12-24T00:00:00Z');
const eveEnd = Date.parse('2026-12-25T00:00:00Z');

export default function useChristmasEveDiscount(enabled = true) {
  const [discounted, setDiscounted] = useState(false);
  useEffect(() => {
    if (!enabled) { setDiscounted(false); return; }
    let timer, version = 0;
    async function checkOffer() {
      const id = ++version;
      clearTimeout(timer);
      setDiscounted(false);
      if (Date.now() < eveStart || Date.now() >= eveEnd || document.hidden) return;
      const offer = await fetch('/api/studio-eve', { cache: 'no-store' })
        .then(response => response.ok ? response.json() : null).catch(() => null);
      if (id !== version || !offer?.active || offer.code !== 'NICELIST10' || offer.percent !== 10) return;
      const remaining = Math.min(eveEnd, offer.end) - Date.now();
      if (remaining > 0) {
        setDiscounted(true);
        timer = setTimeout(() => setDiscounted(false), remaining);
      }
    }
    checkOffer();
    document.addEventListener('visibilitychange', checkOffer);
    window.addEventListener('pageshow', checkOffer);
    return () => {
      version++;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkOffer);
      window.removeEventListener('pageshow', checkOffer);
    };
  }, [enabled]);
  return enabled && discounted;
}
