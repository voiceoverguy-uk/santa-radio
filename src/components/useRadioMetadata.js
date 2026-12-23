import { useEffect, useRef, useState } from 'react';
import { createListenerClock } from '../lib/listener-clock.js';
import { trackIdentity } from '../lib/radio-track-identity.js';
import { observeSong } from '../lib/radio-schedule.js';

const empty = { current: null, upcoming: [], currentStatus: 'loading', upcomingStatus: 'loading' };
const STALE_MS = 45000;
const validTrack = track => track && typeof track.artist === 'string' && typeof track.title === 'string';

export default function useRadioMetadata(listening = false) {
  const [scheduled, setScheduled] = useState(empty);
  const [fallback, setFallback] = useState(false);
  const legacy = useLegacyMetadata(listening, fallback);
  useEffect(() => {
    // The dashboard and playout surfaces own their own live data.
    if (['/overlay-playout','/playout-centre','/santa-dashboard'].includes(location.pathname.replace(/\/+$/, '')) ||
        ['playoutcentre.com','www.playoutcentre.com'].includes(location.hostname)) {
      setFallback(true);
      return;
    }
    const clock = createListenerClock({
      read: async signal => {
        const result = await fetch('/api/radio-metadata?part=listener', {signal, cache:'no-store'});
        if (!result.ok) throw Error('Listener schedule unavailable');
        return result.json();
      },
      publish: setScheduled,
      fallback: () => setFallback(true),
      recover: () => setFallback(false),
    });
    const sync = () => {
      if (document.hidden && !listening) clock.stop();
      else { clock.stop(); clock.start(); }
    };
    const resume = event => { if (event.persisted) sync(); };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', resume);
      clock.stop();
    };
  }, [listening]);
  return fallback ? legacy : scheduled;
}

function useLegacyMetadata(listening, enabled) {
  const [metadata, setMetadata] = useState(empty);
  const listeningRef = useRef(listening);
  const previousListening = useRef(listening);
  const controls = useRef(null);
  listeningRef.current = listening;

  useEffect(() => {
    if (!enabled) return;
    let stopped = false, expiryTimer, lastUpcoming = [], lastUpdated = 0, currentUpdated = 0;
    let lastCurrentIdentity = null, transitionRefresh = false;
    let observation = null;
    // Establish the station clock quickly after opening or resuming the page.
    // Keep idle checks inside observeSong's 15 second continuity window.
    let warmUntil = Date.now() + 10000;
    const channels = {
      current: { timer: null, request: null },
      upcoming: { timer: null, request: null },
    };
    const allowed = part => !document.hidden || (part === 'current' && listeningRef.current);
    const stopChannel = part => {
      if (part === 'upcoming') transitionRefresh = false;
      const channel = channels[part];
      clearTimeout(channel.timer);
      channel.timer = null;
      if (channel.request) {
        clearTimeout(channel.request.timeout);
        channel.request.controller.abort();
        channel.request = null;
      }
    };
    const clearUpcoming = () => {
      lastUpcoming = [];
      setMetadata(previous => ({ ...previous, upcoming: [], upcomingStatus: 'unavailable' }));
    };
    const commitUpcoming = data => {
      clearTimeout(expiryTimer);
      if (data.upcomingStatus === 'ready' || data.upcomingStatus === 'stale') {
        lastUpcoming = data.upcoming;
        lastUpdated = Math.min(Date.now(), Number.isFinite(data.upcomingUpdatedAt)
          ? data.upcomingUpdatedAt : data.upcomingStatus === 'ready' ? Date.now() : lastUpdated);
      }
      const remaining = Math.max(0, Math.min(STALE_MS, lastUpdated + STALE_MS - Date.now()));
      if (data.upcomingStatus !== 'ready' && lastUpcoming.length && remaining > 0) {
        setMetadata(previous => ({ ...previous, upcoming: lastUpcoming, upcomingStatus: 'stale', upcomingUpdatedAt: lastUpdated }));
        expiryTimer = setTimeout(() => { if (!stopped) clearUpcoming(); }, remaining);
      } else {
        const ready = data.upcomingStatus === 'ready';
        if (!ready) lastUpcoming = [];
        setMetadata(previous => ({
          ...previous, upcoming: ready ? data.upcoming : [],
          upcomingStatus: ready ? 'ready' : 'unavailable', upcomingUpdatedAt: lastUpdated,
        }));
      }
    };
    const refresh = async part => {
      stopChannel(part);
      if (stopped || !allowed(part)) return;
      const channel = channels[part];
      const request = { controller: new AbortController(), timeout: null };
      channel.request = request;
      request.timeout = setTimeout(() => request.controller.abort(), 9000);
      let retry = false;
      try {
        const response = await fetch(`/api/radio-metadata?part=${part}`, {
          signal: request.controller.signal,
        });
        if (!response.ok) throw new Error('Metadata unavailable');
        const data = await response.json();
        if (part === 'current') {
          if (!['ready', 'unavailable'].includes(data.currentStatus) ||
              (data.currentStatus === 'ready' && !validTrack(data.current))) throw new Error('Invalid current metadata');
        } else if (!['ready', 'stale', 'unavailable'].includes(data.upcomingStatus) ||
            !Array.isArray(data.upcoming) || !data.upcoming.every(validTrack)) throw new Error('Invalid upcoming metadata');
        if (stopped || channel.request !== request) return;
        if (part === 'current') {
          retry = data.currentStatus !== 'ready';
          currentUpdated = Date.now();
          const identity = data.currentStatus === 'ready' ? trackIdentity(data.current) : null;
          const changed = identity && lastCurrentIdentity && identity !== lastCurrentIdentity;
          observation = observeSong(observation, data.currentStatus === 'ready' ? data.current : null, currentUpdated);
          if (identity) lastCurrentIdentity = identity;
          setMetadata(previous => ({
            ...previous, current: data.currentStatus === 'ready' ? data.current : null,
            currentStatus: data.currentStatus,
            currentStartedAt: data.currentStatus === 'ready' ? observation?.startedAt ?? null : null,
          }));
          if (changed && allowed('upcoming')) {
            // Keep the active queue read; coalesce any number of transitions
            // into one follow-up, since its response may predate the new song.
            if (channels.upcoming.request) transitionRefresh = true;
            else refresh('upcoming');
          }
        } else {
          retry = data.upcomingStatus !== 'ready';
          commitUpcoming(data);
        }
      } catch {
        retry = true;
        if (!stopped && channel.request === request) {
          if (part === 'current') {
            currentUpdated = 0;
            setMetadata(previous => ({ ...previous, current: null, currentStatus: 'unavailable' }));
          } else commitUpcoming({ upcoming: [], upcomingStatus: 'unavailable' });
        }
      } finally {
        clearTimeout(request.timeout);
        if (!stopped && channel.request === request) {
          channel.request = null;
          if (allowed(part)) {
            if (part === 'upcoming' && transitionRefresh) {
              transitionRefresh = false;
              refresh(part);
            } else {
              const normal = part === 'upcoming' ? 30000 : listeningRef.current ? 5000 : 10000;
              const delay = retry ? (part === 'current' ? 3000 : 5000)
                : Date.now() < warmUntil ? 5000 : normal;
              channel.timer = setTimeout(() => refresh(part), delay);
            }
          }
        }
      }
    };
    const sync = (playbackChanged = false) => {
      if (!document.hidden && !playbackChanged) warmUntil = Date.now() + 10000;
      // Suspended phone timers cannot guarantee background freshness. Clear old
      // values on return before reading again; identical titles are not expiry signals.
      if (currentUpdated && Date.now() - currentUpdated > 15000) {
        observation = null;
        setMetadata(previous => ({ ...previous, current: null, currentStatus: 'loading' }));
      }
      if (lastUpcoming.length && Date.now() - lastUpdated >= STALE_MS) {
        clearTimeout(expiryTimer);
        clearUpcoming();
      }
      if (allowed('current')) refresh('current'); else stopChannel('current');
      if (!playbackChanged) {
        if (allowed('upcoming')) refresh('upcoming'); else stopChannel('upcoming');
      }
    };
    const visibility = () => sync();
    const pageshow = event => { if (event.persisted) sync(); };
    controls.current = { playbackChanged: () => sync(true) };
    refresh('current');
    refresh('upcoming');
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pageshow', pageshow);
    return () => {
      stopped = true;
      stopChannel('current');
      stopChannel('upcoming');
      clearTimeout(expiryTimer);
      controls.current = null;
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', pageshow);
    };
  }, [enabled]);

  useEffect(() => {
    if (previousListening.current !== listening) {
      previousListening.current = listening;
      controls.current?.playbackChanged();
    }
  }, [listening]);
  return metadata;
}
