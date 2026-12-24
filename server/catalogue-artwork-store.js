import { mobilePortraits } from './mobile-portraits.js';
import { publishedSongs } from './music-library.js';
import { artistGalleryImages } from '../src/data/artistGalleryImages.js';
import { createHash } from 'node:crypto';
import { databasePool } from './name-request-store.js';
import { normalizeArtistName } from '../src/data/artistArtwork.js';
import songs from '../src/data/songs.json' with { type: 'json' };

const recordings = new Map(songs.map(song => [song.id, song]));
const digest = data => createHash('sha256').update(data).digest('hex');
// Explicit alternate credits also used by the native artwork readers. Artists
// sharing a stock picture (e.g. Holly Johnson and Frankie) remain independent.
const creditGroups = [
  ['Beverley Knight','Beverly Knight'],
  ['Tom Jones & Cerys Matthews','Tom Jones & C Matthews','Tom Jones and Cerys Matthews'],
  ['The Pointer Sisters','Pointer Sisters'], ['Waitresses','The Waitresses'],
  ['Tom Petty & Heartbreakers','Tom Petty & The Heartbreakers','Tom Petty and the Heartbreakers'],
  ['Hall & Oates','Hall and Oates'], ['The Beach Boys','Beach Boys'],
  ['Ella Fitzgerald & Louis Armstrong','Ella Fitzgerald and Louis Armstrong'],
  ['Bing Crosby & Rosemary Clooney','Bing Crosby and Rosemary Clooney'],
  ['Elsa and Anna','Elsa & Anna'], ['Lindsey Lohan','Lindsay Lohan'],
  ['Paul Burling & Joseph Bell','Paul Burling and Joseph Bell'],
].map(group => group.map(normalizeArtistName));
const credits = new Map(creditGroups.flatMap(group => group.map(key => [key, group])));
const imagePath = hash => '/artist-artwork/upload-' + hash + '.webp';

export function galleryTarget(id, scope) {
  const song = artworkTarget(id, scope);
  if (song) return song;
  const image = artistGalleryImages.find(image => image.galleryId === id);
  return image && scope === 'song' ? { songId: id, scope } : null;
}

export function artworkTarget(id, scope) {
  const song = recordings.get(id);
  if (!song || !['artist', 'song'].includes(scope)) return null;
  const artistKey = normalizeArtistName(song.artist);
  const key = scope === 'artist' ? credits.get(artistKey)?.[0] ?? artistKey : String(id);
  return { songId: id, scope, key, artist: song.artist, title: scope === 'song' ? song.song : '' };
}

export async function saveArtwork(target, bytes, pool = databasePool(), includeInGallery) {
  const hash = digest(bytes);
  // One statement commits the immutable image and the chosen assignment together.
  await pool.query(`
    WITH stored AS (
      INSERT INTO santa_catalogue_artwork_images(hash, webp) VALUES ($1,$2)
      ON CONFLICT (hash) DO NOTHING
    ), gallery AS (
      INSERT INTO santa_catalogue_gallery(song_id,enabled,scope)
      SELECT $8::integer,$7::boolean,$3 WHERE $7::boolean IS NOT NULL
      ON CONFLICT (song_id) DO UPDATE SET enabled=EXCLUDED.enabled,scope=EXCLUDED.scope
    )
    INSERT INTO santa_catalogue_artwork_assignments(scope,target_key,artist,title,hash)
    VALUES ($3,$4,$5,$6,$1)
    ON CONFLICT (scope,target_key) DO UPDATE SET
      artist=EXCLUDED.artist, title=EXCLUDED.title, hash=EXCLUDED.hash
  `, [hash, bytes, target.scope, target.key, target.artist, target.title, includeInGallery ?? null, target.songId]);
  return imagePath(hash);
}

const recordingsById = id => recordings.has(Number(id)) || artistGalleryImages.some(image => image.galleryId === Number(id));

export async function saveGallerySelection(target, enabled, pool = databasePool()) {
  const alternates = artistGalleryImages.filter(image => image.galleryId && image.songId === target.songId).map(image => image.galleryId);
  if (alternates.length) {
    // Freeze each alternate's previous effective choice before changing its song.
    await pool.query(`WITH preserved AS (
      INSERT INTO santa_catalogue_gallery(song_id,enabled,scope)
      SELECT alternate_id, NOT EXISTS(SELECT 1 FROM santa_catalogue_gallery WHERE song_id=$1), 'song'
      FROM unnest($4::integer[]) AS alternate_id
      ON CONFLICT (song_id) DO NOTHING
    ) INSERT INTO santa_catalogue_gallery(song_id,enabled,scope) VALUES ($1,$2,$3)
      ON CONFLICT (song_id) DO UPDATE SET enabled=EXCLUDED.enabled,scope=EXCLUDED.scope`,
      [target.songId, enabled, target.scope, alternates]);
    return;
  }
  await pool.query(`INSERT INTO santa_catalogue_gallery(song_id,enabled,scope) VALUES ($1,$2,$3)
    ON CONFLICT (song_id) DO UPDATE SET enabled=EXCLUDED.enabled,scope=EXCLUDED.scope`, [target.songId, enabled, target.scope]);
}

export async function saveCountdown(day, bytes, pool = databasePool()) {
  if (!bytes) {
    await pool.query('DELETE FROM santa_countdown_artwork WHERE day=$1',[day]);
    return null;
  }
  const hash = digest(bytes);
  await pool.query(`WITH stored AS (
    INSERT INTO santa_catalogue_artwork_images(hash,webp) VALUES ($1,$2) ON CONFLICT DO NOTHING
  ) INSERT INTO santa_countdown_artwork(day,hash) VALUES ($3,$1)
    ON CONFLICT (day) DO UPDATE SET hash=EXCLUDED.hash`,[hash,bytes,day]);
  return imagePath(hash);
}

export async function readArtworkOverrides(pool, loadSongs = process.env.DATABASE_URL && !pool ? publishedSongs : null) {
  const artists = {}, recordings = {}, gallery = {};
  if (pool || process.env.DATABASE_URL) {
    const { rows } = await (pool || databasePool()).query(
      'SELECT scope,target_key,artist,title,hash FROM santa_catalogue_artwork_assignments ORDER BY scope,target_key'
    );
    for (const row of rows) {
      const path = imagePath(row.hash);
      if (row.scope === 'artist') {
        for (const key of credits.get(row.target_key) ?? [row.target_key]) artists[key] = path;
      } else {
        const target = artworkTarget(Number(row.target_key), 'song');
        // Preserve artwork saved before this catalogue spelling correction.
        const legacyBeverley = Number(row.target_key) === 493 &&
          target?.artist === 'Beverley Knight' && row.artist === 'Beverly Knight';
        if (target && (target.artist === row.artist || legacyBeverley) && target.title === row.title) {
          recordings[row.target_key] = { artist: target.artist, title: target.title, path };
        }
      }
    }
  }
  if (pool || process.env.DATABASE_URL) {
    const { rows } = await (pool || databasePool()).query('SELECT song_id,enabled,scope FROM santa_catalogue_gallery ORDER BY song_id');
    for (const row of rows) {
      if (recordingsById(row.song_id) && typeof row.enabled === 'boolean' && ['song','artist'].includes(row.scope)) {
        gallery[row.song_id] = { enabled: row.enabled, scope: row.scope };
      }
    }
  }
  const overrides = { artists, recordings, gallery };
  if (pool || process.env.DATABASE_URL) {
    const {rows} = await (pool || databasePool()).query('SELECT day,hash FROM santa_countdown_artwork');
    for (const {day,hash} of rows) {
      if (day >= 18 && day <= 25) (overrides.countdown ??= {})[day] = imagePath(hash);
    }
  }
  if (loadSongs) {
    // Keep existing artwork available even during a library migration.
    const additions = await loadSongs().catch(error => {
      if (error.code !== '42P01') throw error;
      console.error('Song library migration is missing.');
      return [];
    });
    if (additions.length) overrides.songs = additions;
    for (const entry of additions) {
      if (!entry.image) continue;
      recordings[entry.id] = { artist: entry.artist, title: entry.song, path: entry.image };
      const key = normalizeArtistName(entry.artist);
      if (entry.artistArtwork && !Object.hasOwn(artists,key)) artists[key] = entry.image;
    }
  }
  return overrides;
}

export async function readArtworkImage(hash, pool = databasePool()) {
  const { rows } = await pool.query('SELECT webp FROM santa_catalogue_artwork_images WHERE hash=$1', [hash]);
  return rows[0]?.webp;
}

export function mergeArtworkFeed(base, overrides) {
  if (!overrides.countdown && !Object.keys(overrides.artists).length && !Object.keys(overrides.recordings).length) return base;
  function image(path) {
    const version = path.slice('/artist-artwork/upload-'.length, -'.webp'.length);
    return { path, version, url: path + '?v=' + version };
  }
  const { version: oldVersion, ...content } = base;
  const artists = { ...base.artists }, recordings = { ...base.recordings };
  for (const [key, path] of Object.entries(mobilePortraits(overrides))) {
    if (Object.hasOwn(overrides.artists,key) || !artists[key]) artists[key] = image(path);
  }
  for (const [id, { artist, title, path }] of Object.entries(overrides.recordings)) {
    recordings[id] = { artist, title, image: image(path) };
  }
  // Installed apps compare punctuation literally. Keep the website ID and
  // straight title intact for cached catalogues and match the broadcast spelling too.
  const choir = 'the hawkstone farmers choir';
  const tracks = Object.values(recordings).filter(r => normalizeArtistName(r.artist) === choir);
  const glass = tracks.find(r => r.title === "Let's Raise a Glass");
  if (glass && !tracks.some(r => r.title === 'Let’s Raise a Glass')) {
    recordings['hawkstone-glass-radio'] = { ...glass, title:'Let’s Raise a Glass' };
  }
  const merged = { ...content, artists, recordings };
  if (overrides.countdown) {
    merged.countdown = {...base.countdown};
    for (const [day,path] of Object.entries(overrides.countdown)) merged.countdown[day] = image(path);
  }
  return { ...merged, version: digest(JSON.stringify(merged)) };
}

// Installed players predate countdown support. Santa Radio reads fallback,
// Christmas Radio looks up artist entries even for station breaks.
export function seasonalArtworkFeed(feed, now, zone) {
  if (!feed.countdown || !feed.fallback) return feed;
  const localDate = timeZone => new Intl.DateTimeFormat('en-GB', {
    timeZone, month: '2-digit', day: '2-digit',
  }).format(now);
  let date;
  try { date = localDate(zone || 'Europe/London'); }
  catch { date = localDate('Europe/London'); }
  const daily = date.endsWith('/12') && feed.countdown[Number(date.slice(0,2))];
  if (!daily) return feed;

  const { version, fallback, ...content } = feed;
  const artists = { ...feed.artists }, recordings = { ...feed.recordings };
  for (const [key, image] of Object.entries(artists)) {
    if (image.path === fallback.path) artists[key] = daily;
  }
  for (const [id, entry] of Object.entries(recordings)) {
    if (entry.image.path === fallback.path) recordings[id] = { ...entry, image: daily };
  }
  for (const name of ['Christmas music, all day', 'Santa Radio', 'Santa', 'Santa’s Little Helpers', 'Santas Little Helpers']) {
    artists[name] ??= daily;
  }
  const result = { ...content, artists, recordings, standardFallback: fallback, fallback: daily };
  return { ...result, version: digest(JSON.stringify(result)) };
}
