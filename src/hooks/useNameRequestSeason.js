import { useEffect, useState } from 'react';

// Share lookups across forms and remounts as the visitor types a name.
export function requestStudio() {
  return /^\/dad-message-maker(?:\/|$)/.test(window.location.pathname) ? 'dad' : 'kids';
}

const lookups = new Map();
function availability(studio) {
  const cached = lookups.get(studio);
  if (cached && Date.now() - cached.started < 15000) return cached.pending;
  const url = '/api/name-requests?view=availability' + (studio ? '&studio=' + studio : '');
  const pending = fetch(url, {
    cache: 'no-store', signal: AbortSignal.timeout(10000),
  }).then(async response => response.ok ? response.json() : null)
    .catch(() => null);
  lookups.set(studio, { started: Date.now(), pending });
  return pending;
}

export function useNameRequestAvailability(enabled = true, workshop = false) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = async () => {
      if (document.hidden) return;
      const value = await availability(workshop ? requestStudio() : '');
      if (active) setStatus(value);
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, workshop]);
  return enabled ? status : null;
}

export default function useNameRequestSeason() {
  return useNameRequestAvailability(true, true)?.open === true;
}
