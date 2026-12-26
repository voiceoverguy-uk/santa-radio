import { useCallback, useEffect, useState } from 'react';
import { requestModes } from '../lib/nameRequestSeason.js';

const labels = { auto: 'Automatic', on: 'On', paid: 'Paid only', off: 'Off' };

export default function NameRequestControl({ ownerToken }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async (mode, signal) => {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch('/api/name-requests?view=availability', {
        cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
        ...(mode && {
          method: 'PATCH',
          headers: { Authorization: `Bearer studio-owner.${ownerToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'set-mode', mode }),
        }),
      });
      const data = await response.json();
      if (!response.ok || !requestModes.includes(data.mode) || typeof data.open !== 'boolean' ||
          (mode && mode !== data.mode)) throw new Error();
      setStatus(data);
    } catch {
      if (!signal?.aborted) {
        setStatus(null);
        setError(true);
      }
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }, [ownerToken]);

  useEffect(() => {
    const controller = new AbortController();
    refresh(null, controller.signal);
    return () => controller.abort();
  }, [refresh]);

  return <section aria-label="Name requests">
    <h2>Name requests</h2>
    <p>Automatic accepts new names and spelling suggestions from 1 November through 31 December, UK time. Paid only accepts requests year-round from Kids’ and Dad’s customers with a verified purchase. All manual settings stay in effect until you change them.</p>
    <div className="santa-dashboard__actions" role="group" aria-label="Request availability" style={{ flexWrap: 'wrap' }}>
      {requestModes.map(mode => <button key={mode} type="button" disabled={busy || !status}
        aria-pressed={status?.mode === mode} onClick={() => refresh(mode)}
        style={status?.mode === mode ? { background: '#efcf79', color: '#143c2d' } : undefined}>
        {labels[mode]}
      </button>)}
    </div>
    <p role="status">{busy ? (status ? 'Saving…' : 'Checking availability…') :
      error ? 'Could not confirm the setting. ' : status.mode === 'paid' ? 'Only paying customers can request names. Existing recordings are still free to use.' : `Requests are ${status.open ? 'open' : 'closed'} for both free and paid messages.`}
      {error && <button type="button" onClick={() => refresh()}>Check again</button>}
    </p>
  </section>;
}
