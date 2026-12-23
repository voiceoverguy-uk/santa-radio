import { splitCredit } from '../src/lib/musicEntry.js';
import { trackIdentity } from '../src/lib/radio-track-identity.js';
import { parseTrackDetails } from './radio-feed-timing.js';

import { listenerWindow } from './listener-window.js';

const ROOT = 'https://stagcommunications.com/santaradio/';
const MAX_BYTES = 8192;

export function parseEntries(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES || /[<>]/.test(text)) {
    throw new Error('Invalid metadata');
  }
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim()).map(line => {
    const credit = splitCredit(line);
    if (!credit) throw new Error('Invalid track');
    const {artist} = credit;
    const details = parseTrackDetails(credit.song);
    // Automation announcements can have a title but no artist.
    if (!details.title || line.length > 1000) throw new Error('Invalid track');
    return { artist, ...details };
  });
}
// Radiologik can leave the duration blank during a station break. In that
// case the timestamp is still attached to the title after parseTrackDetails.
const isStationBreak = ({ artist, title }) => /^santa$/i.test(artist) &&
  /^radio(?:\s+-\s*-\s*\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})?$/i.test(title);

function parseCurrent(text) {
  const entries = parseEntries(text);
  if (entries.length && isStationBreak(entries[0])) {
    return [{ title: 'Santa Radio', artist: 'Christmas music, all day' }];
  }
  return entries.filter(isRadioSong).slice(0, 1);
}

export const isRadioSong = ({ artist, title }) => Boolean(artist) && !isStationBreak({ artist, title }) && !/^santa radio\b/i.test(artist) && !/^santa radio\b/i.test(title);
export const parseTracks = (text, limit = 3) => parseEntries(text).filter(isRadioSong).slice(0, limit);

async function readFeed(filename, limit, fetcher, parser = parseTracks) {
  const url = new URL(filename, ROOT);
  url.searchParams.set('_', String(Date.now()));
  const response = await fetcher(url, { signal: AbortSignal.timeout(filename === 'Next9-timed.txt' ? 3000 : 6000), cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.headers.get('content-type')?.includes('text/plain')) throw new Error('Unexpected content type');
  const reader = response.body.getReader();
  let bytes = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new Error('Feed too large');
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) throw new Error('Empty feed');
  const tracks = parser(text, limit);
  return tracks;
}

// Uncached, current-only read for the independent history worker. A valid
// announcement is a transition; malformed or failed reads are never transitions.
export async function readCurrentSnapshot(fetcher = fetch) {
  return readFeed('Nowplaying.txt', 1, fetcher, text => {
    const entries = parseEntries(text);
    if (entries.length !== 1) throw new Error('Expected one current entry');
    return isRadioSong(entries[0]) ? entries[0] : null;
  });
}

export function createMetadataService(fetcher = fetch, ttl = 1000, { clock = Date.now, retryDelay = 500, staleMs = 45000 } = {}) {
  const current = { cached: null, expires: 0, pending: null };
  const upcoming = { cached: null, expires: 0, pending: null };
  let combined, combinedCurrent, combinedUpcoming;
  let reconciled, reconciledRaw, reconciledIdentity;
  let lastUpcoming = [], upcomingUpdatedAt = 0;
  const readUpcoming = async () => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try { return await readFeed('Next9-timed.txt', 9, fetcher); }
      catch (error) {
        console.warn('[radio-metadata]', 'Next9-timed.txt', `attempt=${attempt}`, error.name, error.message);
        if (attempt === 2) throw error;
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    }
  };
  const getCurrent = async () => {
    if (current.cached && clock() < current.expires) return current.cached;
    if (current.pending) return current.pending;
    current.pending = (async () => {
      try {
        const tracks = await readFeed('Nowplaying-timed.txt', 1, fetcher, parseCurrent);
        current.cached = { current: tracks[0] ?? null, currentStatus: tracks.length ? 'ready' : 'unavailable' };
      } catch (error) {
        console.warn('[radio-metadata]', 'Nowplaying-timed.txt', error.message);
        current.cached = { current: null, currentStatus: 'unavailable' };
      }
      current.expires = clock() + (current.cached.currentStatus === 'ready' ? ttl : Math.min(ttl, 2000));
      return current.cached;
    })();
    try { return await current.pending; } finally { current.pending = null; }
  };
  const getUpcoming = async () => {
    if (upcoming.cached && clock() < upcoming.expires &&
        !(upcoming.cached.upcomingStatus === 'stale' && clock() - upcomingUpdatedAt >= staleMs)) return upcoming.cached;
    if (upcoming.pending) return upcoming.pending;
    upcoming.pending = (async () => {
      let ready = false;
      try {
        lastUpcoming = await readUpcoming();
        upcomingUpdatedAt = clock();
        ready = true;
      } catch { /* Keep only the bounded last successful queue, never current-song data. */ }
      const retain = lastUpcoming.length > 0 && clock() - upcomingUpdatedAt < staleMs;
      upcoming.cached = {
        upcoming: ready || retain ? lastUpcoming : [],
        upcomingStatus: ready ? 'ready' : retain ? 'stale' : 'unavailable',
        upcomingUpdatedAt,
      };
      upcoming.expires = clock() + (ready ? ttl : Math.min(ttl, 2000));
      return upcoming.cached;
    })();
    try { return await upcoming.pending; } finally { upcoming.pending = null; }
  };
  return async (part = 'all') => {
    if (part === 'current') return getCurrent();
    if (!['all', 'upcoming'].includes(part)) throw new Error('Invalid metadata part');
    // Upcoming-only consumers also need a current identity on a cold service.
    // Current-only requests never wait for the queue. Use the latest completed
    // current read, not an earlier snapshot captured before a slow queue read.
    await Promise.all([getCurrent(), getUpcoming()]);
    const now = current.cached;
    // A slow current read must not extend a stale queue's original deadline.
    if (upcoming.cached.upcomingStatus === 'stale' && clock() - upcomingUpdatedAt >= staleMs) {
      upcoming.cached = { ...upcoming.cached, upcoming: [], upcomingStatus: 'unavailable' };
    }
    const raw = upcoming.cached;
    const identity = trackIdentity(now.current);
    if (reconciledRaw !== raw || reconciledIdentity !== identity) {
      reconciled = identity && identity === trackIdentity(raw.upcoming[0])
        ? { ...raw, upcoming: raw.upcoming.slice(1) } : raw;
      reconciledRaw = raw;
      reconciledIdentity = identity;
    }
    const next = reconciled;
    if (part === 'upcoming') return next;
    if (combinedCurrent !== now || combinedUpcoming !== next) {
      combined = { ...now, ...next };
      combinedCurrent = now;
      combinedUpcoming = next;
    }
    return combined;
  };
}

const getMetadata = createMetadataService();
export function createListenerService(fetcher = fetch, clock = Date.now, metadata = getMetadata) {
  let saved, pending;
  async function load() {
    try {
      const [live, songs] = await Promise.all([
        metadata('current'),
        readFeed('Next9-timed.txt', 10, fetcher),
      ]);
      return listenerWindow(songs, live.current, clock());
    } catch {
      // Clients revert to the independent live feeds during an export outage.
      return null;
    }
  }
  return async () => {
    if (saved && clock() - saved.serverTime < 5000) return saved;
    if (!pending) pending = load().then(value => (saved = value)).finally(() => { pending = null; });
    return pending;
  };
}
const getListener = createListenerService();

// Existing mobile builds use the combined endpoint. Never extend either
// of the partial endpoints used by the live overlay, or cache past a cue.
export function publicMetadataTTL(part, data, now = Date.now()) {
  if (part !== 'all') return 1;
  const song = data.current;
  const end = song?.startedAt + song?.durationSeconds * 1000;
  const boundary = Math.min(end, data.upcoming?.[0]?.startedAt);
  if (!Number.isFinite(boundary) || song.startedAt > now) return 1;
  return Math.min(15, Math.max(1, Math.floor((boundary - now) / 1000) - 1));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    return res.end();
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const part = new URL(req.url, 'http://server').searchParams.get('part') ?? 'all';
  if (part === 'listener') {
    const window = await getListener();
    if (!window) {
      res.statusCode = 503;
      return res.end(JSON.stringify({ error: 'Timed schedule unavailable' }));
    }
    if (!req.headers?.authorization) res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=5, must-revalidate');
    return res.end(JSON.stringify(window));
  }
  if (!['all', 'current', 'upcoming'].includes(part)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'Invalid metadata part' }));
  }
  const data = await getMetadata(part);
  // Only successful public metadata can be shared at the edge. Browsers still
  // receive no-store. Never extend the feed's own stale fallback on a failure.
  const ready = (part === 'upcoming' || data.currentStatus === 'ready') &&
    (part === 'current' || data.upcomingStatus === 'ready');
  if (ready && !req.headers?.authorization) {
    res.setHeader('Vercel-CDN-Cache-Control', `public, s-maxage=${publicMetadataTTL(part, data)}, must-revalidate`);
  }
  res.end(JSON.stringify(data));
}
