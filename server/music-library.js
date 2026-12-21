import { createHash } from 'node:crypto';
import { databasePool } from './name-request-store.js';
import { matchLiveSong, normalizeTrackText } from '../src/data/matchLiveSong.js';
import { youtubeId, songSlug } from '../src/lib/musicEntry.js';

function invalid(message, status = 400) {
  throw Object.assign(new Error(message), { status, libraryMessage: message });
}
function field(body, key, max) {
  const value = body[key] ?? '';
  if (typeof value !== 'string' || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)) {
    invalid('Check the ' + key + ' field. Maximum length is ' + max + ' characters.');
  }
  return value.trim();
}
const ukDay = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/London' });
function expired(details, today) {
  return !!details.expiresOn && details.expiresOn < today;
}

export function validateSong(body) {
  const expiresOn = field(body,'expiresOn',10);
  if (expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(expiresOn) || expiresOn.startsWith('0000') ||
      !Number.isFinite(Date.parse(expiresOn)) || new Date(expiresOn).toISOString().slice(0,10) !== expiresOn)) {
    invalid('Choose a valid expiry date.');
  }
  const artist = field(body,'artist',160), song = field(body,'song',200);
  const link = field(body,'link',120) || songSlug(artist + ' ' + song);
  const video = field(body,'youtube',2048);
  if (/[\r\n]/.test(artist + song) || /\s+[-–—]\s+/.test(artist)) invalid('Keep the artist and title separate. Use the feed preview to check the split.');
  if (!normalizeTrackText(artist) || !normalizeTrackText(song)) invalid('Enter an artist and song title.');
  if (!link || link !== songSlug(link)) invalid('Use lowercase letters, numbers and hyphens in the URL.');
  if (video && !youtubeId(video)) invalid('Enter a valid YouTube link or video ID.');
  if (matchLiveSong({artist,title:song}).status !== 'unmatched') invalid('This recording is already in the Music catalogue.',409);
  return { artist, song, link, expiresOn, artistArtwork: body.artistArtwork !== false, youtube: youtubeId(video), info: field(body,'info',8000) };
}
const fields = 'id,details,artwork_hash';
function publicSong(row) {
  const { lyrics, ...details } = row.details;
  return { id: row.id, ...details, image: row.artwork_hash ? '/artist-artwork/upload-' + row.artwork_hash + '.webp' : '' };
}
function editorSong(row, today = ukDay.format(new Date())) {
  const hidden = row.published && expired(row.details, today);
  return { ...publicSong(row), published:row.published && !hidden, expired:hidden, revision:row.revision };
}
export async function publishedSongs(pool = databasePool(), now = new Date()) {
  const result = await pool.query('SELECT '+fields+' FROM santa_music_songs WHERE published ORDER BY id DESC');
  const today = ukDay.format(now);
  return result.rows.filter(row => !expired(row.details, today)).map(publicSong);
}
export async function libraryList(pool = databasePool(), now = new Date()) {
  const result = await pool.query('SELECT * FROM santa_music_songs ORDER BY updated_at DESC');
  const today = ukDay.format(now);
  return result.rows.map(row => editorSong(row, today));
}
// Delete only the selected library row. Artwork can be referenced by other profiles.
export async function deleteSong({id, revision}, pool = databasePool()) {
  if (!Number.isSafeInteger(id) || id < 10000 || !Number.isSafeInteger(revision) || revision < 1) {
    invalid('Choose a saved song to delete.');
  }
  const result = await pool.query('DELETE FROM santa_music_songs WHERE id=$1 AND revision=$2 RETURNING id', [id, revision]);
  if (!result.rowCount) invalid('This song changed or was already deleted. Reload before trying again.',409);
  return result.rows[0].id;
}

export async function saveSong(body, image, pool = databasePool()) {
  const details = validateSong(body);
  const key = JSON.stringify([normalizeTrackText(details.artist), normalizeTrackText(details.song)]);
  if (typeof body.published !== 'boolean') invalid('Select a publication status.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let old;
    if (body.id != null) {
      if (!Number.isSafeInteger(body.id)) invalid('Invalid song ID.');
      old = (await client.query('SELECT * FROM santa_music_songs WHERE id=$1 FOR UPDATE',[body.id])).rows[0];
      if (!old || old.revision !== body.revision) invalid('This song changed elsewhere. Reload before editing.',409);
      // An older, cached editor may omit the new field. Only an explicit blank clears it.
      if (!Object.hasOwn(body,'expiresOn')) details.expiresOn = old.details.expiresOn || '';
      if (old.published && !expired(old.details, ukDay.format(new Date())) && old.details.link !== details.link) invalid('Unpublish before changing the URL.');
      // Preserve legacy lyrics when editing other fields.
      if ('lyrics' in old.details) details.lyrics = old.details.lyrics;
    }
    if (body.published && expired(details, ukDay.format(new Date()))) {
      invalid('Choose today or a later expiry date, or clear it to publish without an end date.');
    }
    let hash = body.removeImage ? null : old?.artwork_hash;
    if (image) {
      hash = createHash('sha256').update(image).digest('hex');
      await client.query('INSERT INTO santa_catalogue_artwork_images(hash,webp) VALUES ($1,$2) ON CONFLICT DO NOTHING',[hash,image]);
    }
    const values = [details,key,hash,body.published];
    const result = old
      ? await client.query('UPDATE santa_music_songs SET details=$1, recording_key=$2, artwork_hash=$3, published=$4, revision=revision+1, updated_at=now() WHERE id=$5 RETURNING *',[...values,old.id])
      : await client.query('INSERT INTO santa_music_songs(details,recording_key,artwork_hash,published) VALUES($1,$2,$3,$4) RETURNING *',values);
    await client.query('COMMIT');
    return editorSong(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') invalid('That artist and title already exist. Select the saved song to edit it.',409);
    throw error;
  } finally { client.release(); }
}

export async function getMusicPage(path) {
  if (!/^\/christmas-artist\/\d{5,10}-[a-z0-9-]+$/.test(path) || !process.env.DATABASE_URL) return null;
  const songs = await publishedSongs();
  return songs.some(s => path === '/christmas-artist/' + s.id + '-' + s.link) ? songs : null;
}
