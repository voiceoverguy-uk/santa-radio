import songs from '../src/data/songs.json' with { type: 'json' };
import { normalizeArtistName } from '../src/data/artistArtwork.js';

const established = new Set(songs.map(song => normalizeArtistName(song.artist)));

// Artist-only app screens cannot use recording IDs. For a new artist with
// just one song, use its cover unless the owner supplied an artist portrait.
export function mobilePortraits(overrides) {
  const portraits = {...overrides.artists};
  const additions = overrides.songs ?? [];
  const counts = new Map();
  for (const song of additions) {
    const key = normalizeArtistName(song.artist);
    counts.set(key,(counts.get(key) || 0) + 1);
  }
  for (const song of additions) {
    const key = normalizeArtistName(song.artist);
    if (song.image && !established.has(key) && counts.get(key) === 1) portraits[key] ??= song.image;
  }
  return portraits;
}
