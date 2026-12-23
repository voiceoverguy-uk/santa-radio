// Listener only. The broadcast overlay and history worker never use this clock.
export function listenerWindow(entries, live, now) {
  if (!entries.length || entries.length > 31 || entries.some((song, i) =>
    !Number.isSafeInteger(song.startedAt) || !song.durationSeconds ||
    song.durationSeconds > 1800 || (i && song.startedAt <= entries[i-1].startedAt))) return null;
  const next = entries.findIndex(t => t.startedAt > now);
  if (next < 0 || entries[next].startedAt - now > 1800000) return null;
  const planned = entries[next - 1];
  const valid = song => song && song.startedAt <= now &&
    song.startedAt + song.durationSeconds * 1000 > now;
  // A fresh actual song wins over a prediction. A station ID can linger
  // in Nowplaying after the next scheduled song has already started.
  const current = valid(live) ? live : valid(planned) ? planned : live?.title === 'Santa Radio' ? live : null;
  if (!current) return null;
  const upcoming = entries.slice(next, next + 9);
  if (current.artist === upcoming[0].artist && current.title === upcoming[0].title &&
      Math.abs(current.startedAt - upcoming[0].startedAt) < 30000) upcoming.shift();
  if (!upcoming.length) return null;
  return { current, upcoming, currentStatus:'ready', upcomingStatus:'ready',
    upcomingUpdatedAt:now, serverTime:now };
}
