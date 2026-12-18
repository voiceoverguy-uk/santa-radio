import { season, saveSchedule } from './contender-schedule.js';
import { resultsPlayable,votingPaused,SEASON_2027 } from '../src/lib/contenderPlayback.js';
import { previewContenderReminder, sendContenderReminder, reminderAvailability } from './contender-reminders.js';
import { contenderShareUrl } from '../src/lib/contenderShare.js';
import { handleUploadPresigned } from '@vercel/blob/client';
import { head, issueSignedToken, presignUrl } from '@vercel/blob';
import { databasePool } from './contenders-database.js';
import { votingStatus } from '../src/lib/contenders.js';
import { normalizeVotingEmail } from './contender-consent.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const live = "competition=$1 AND mode='live' AND approved";
const types = { mp3:'audio/mpeg', jpg:'image/jpeg', png:'image/png', webp:'image/webp' };
const limit = ext => (ext === 'mp3' ? 40 : 10) * 1024 * 1024;
const pathFor = (id, ext) => `christmas-contenders/${id}.${ext}`;
const readText = (value, max, required=false) => {
  if (typeof value !== 'string' || value.trim().length > max || /[\x00-\x1f]/.test(value) || (required && !value.trim())) fail('Check the song and contact details.');
  return value.trim();
};
async function uploadedMedia(key,ext) {
  const blob=await head(pathFor(key,ext));
  if(blob.contentType!==types[ext] || !blob.size || blob.size>limit(ext)) fail('The uploaded file could not be verified.');
  return new URL(blob.url).hostname.endsWith('.private.blob.vercel-storage.com') ? mediaRoute(key,ext) : blob.url;
}
import {setWinner, winnerRecords} from './contender-winners.js';
import {previewWinners, sendWinner} from './contender-winner-email.js';
export async function manageContenders(body, pool=databasePool()) {
  const {competitionId,schedule} = await season(pool);
  if(body?.action==='schedule') return {competitionId,schedule};
  if(body?.action==='save-schedule') return saveSchedule(pool,body.schedule,body.previous);
  if(body?.competition && body.competition!==competitionId && body.action!=='download') fail('Season changed. Refresh the dashboard.',409);
  if (body?.action==='preview-winners') return previewWinners(pool);
  if (body?.action==='email-winner') return sendWinner(body,pool);
  if (body?.action === 'winner-records') return winnerRecords(pool);
  if (body?.action === 'set-winner') return setWinner(pool,body);
  if (body?.action === 'download') {
    if (!['audio','artwork'].includes(body.kind)) fail('Choose a song or artwork.');
    const {rows} = await pool.query(`SELECT audio, artwork FROM christmas_contenders_entries WHERE ${live} AND id=$2`, [body.competition==='christmas-contenders-2026'?'christmas-contenders-2026':competitionId,body.id]);
    const file = rows[0]?.[body.kind];
    if (!file) fail('File unavailable.');
    const match = /^\/api\/christmas-contenders\?media=(song-[a-f0-9-]{36}\.(?:mp3|jpg|png|webp))$/.exec(file);
    if (!match) {
      if (/^\/contenders\/[a-zA-Z0-9._-]+$/.test(file) || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(file)) return {url:file};
      fail('Unsupported media location.');
    }
    const pathname = 'christmas-contenders/' + match[1];
    const signed = await issueSignedToken({pathname,operations:['get'],validUntil:Date.now()+60000,token:process.env.BLOB_READ_WRITE_TOKEN});
    return {url:(await presignUrl(signed,{pathname,operation:'get',access:'private'})).presignedUrl};
  }
  if (!body) {
    const settings=(await pool.query('SELECT settings FROM christmas_contenders_settings WHERE competition=$1',[competitionId])).rows[0]?.settings;
    const rows=(await pool.query(`SELECT id,artist,title,audio,artwork,contact_name AS name,contact_email AS email,
      invitation_state AS state, invitation_sent_at AS "sentAt",reminder_state,reminder_sent_at,reminder_count
      FROM christmas_contenders_entries WHERE ${live} ORDER BY artist,title`,[competitionId])).rows;
    return {entries:rows.map(({reminder_state,reminder_sent_at,reminder_count,...entry})=>({...entry,reminder:{state:reminder_state,sentAt:reminder_sent_at,count:reminder_count,
      ...reminderAvailability({invitation_state:entry.state,contact_email:entry.email,reminder_state,reminder_sent_at},settings || {})}}))};
  }
  const {action,id,ext} = body;
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id || '')) fail('Select a valid song.');
  if(action==='preview-reminder') return previewContenderReminder(body,pool);
  if(action==='remind') return sendContenderReminder(body,pool);
  if(action==='publish' && (!/^song-[a-f0-9-]{36}$/.test(id) || !Object.hasOwn(types,ext))) fail('Choose a supported file.');
  if (action==='contact' || action==='publish') {
    const name=readText(body.name,120), raw=readText(body.email,254);
    const email=raw ? normalizeVotingEmail(raw) : '';
    if(raw && !email) fail('Enter a valid contact email.');
    if(action==='contact') {
      const result=await pool.query(`UPDATE christmas_contenders_entries SET contact_name=$3,contact_email=$4,
      invitation_state=CASE WHEN contact_email<>$4 THEN 'ready' ELSE invitation_state END,
      invitation_sent_at=CASE WHEN contact_email<>$4 THEN NULL ELSE invitation_sent_at END,
      reminder_state=CASE WHEN contact_email<>$4 THEN 'ready' ELSE reminder_state END,
      reminder_sent_at=CASE WHEN contact_email<>$4 THEN NULL ELSE reminder_sent_at END,
      reminder_count=CASE WHEN contact_email<>$4 THEN 0 ELSE reminder_count END,
      reminder_attempt_id=CASE WHEN contact_email<>$4 THEN NULL ELSE reminder_attempt_id END
      WHERE ${live} AND id=$2 AND (invitation_state<>'sending' OR contact_email=$4) AND (reminder_state NOT IN ('sending','unknown') OR contact_email=$4)`,[competitionId,id,name,email]);
      if(!result.rowCount) fail('Refresh the entry and check its email status.',409);
    } else {
      const artist=readText(body.artist,120,true), title=readText(body.title,160,true);
      if(ext==='mp3') fail('Choose artwork.');
      const media=await Promise.all(['mp3',ext].map(suffix=>uploadedMedia(id,suffix)));
      await pool.query(`INSERT INTO christmas_contenders_entries(competition,id,mode,approved,artist,title,audio,artwork,contact_name,contact_email)
        VALUES($1,$2,'live',true,$3,$4,$5,$6,$7,$8) ON CONFLICT(competition,id) DO NOTHING`,[competitionId,id,artist,title,...media,name,email]);
    }
    return {ok:true};
  }
  if (action==='edit-song') {
    const artist=readText(body.artist,120,true), title=readText(body.title,160,true);
    const result=await pool.query(`UPDATE christmas_contenders_entries SET artist=$3,title=$4
      WHERE ${live} AND id=$2 AND ((artist=$5 AND title=$6) OR (artist=$3 AND title=$4))`,
      [competitionId,id,artist,title,body.previousArtist,body.previousTitle]);
    if (!result.rowCount) fail('The song details have changed. Refresh and check them before saving.',409);
    return {ok:true};
  }
  if (action === 'replace-audio' || action === 'replace-artwork') {
    const audio = action === 'replace-audio';
    const column = audio ? 'audio' : 'artwork';
    if (!/^song-[a-f0-9-]{36}$/.test(body.key) || typeof body.previous !== 'string' ||
        (!audio && !['jpg', 'png', 'webp'].includes(ext))) {
      fail(audio ? 'Choose a replacement MP3.' : 'Choose a replacement JPG, PNG or WebP.');
    }
    const url = await uploadedMedia(body.key, audio ? 'mp3' : ext);
    const result = await pool.query(`UPDATE christmas_contenders_entries SET ${column}=$3
      WHERE ${live} AND id=$2 AND ${column} IN ($3,$4)`, [competitionId, id, url, body.previous]);
    if (!result.rowCount) fail(`The ${audio ? 'recording' : 'artwork'} has changed. Refresh the dashboard before replacing it.`, 409);
    return {ok: true, [column]: url};
  }
  if(action!=='invite') fail('Unknown contender action.');
  if(!process.env.BREVO_API_KEY) fail('Brevo is not configured.',503);
  if (!/^poster-[a-f0-9-]{36}$/.test(body.poster || '')) fail('Refresh and try the invitation again.');
  const poster = await head(pathFor(body.poster, 'png'));
  if (poster.contentType !== 'image/png' || !poster.size) fail('The voting picture could not be verified.');
  const result=await pool.query(`UPDATE christmas_contenders_entries SET invitation_state='sending' WHERE ${live} AND id=$2
    AND contact_email<>'' AND contact_email=$3 AND invitation_state='ready' RETURNING artist,title,contact_name,contact_email`,[competitionId,id,body.email]);
  const row=result.rows[0];
  if(!row) fail('Refresh the entry and check its saved contact and invitation status.',409);
  const update=state=>pool.query(`UPDATE christmas_contenders_entries SET invitation_state=$3, invitation_sent_at=CASE WHEN $3='sent' THEN now() END
    WHERE ${live} AND id=$2 AND invitation_state='sending'`,[competitionId,id,state]);
  const url=contenderShareUrl({id});
  const picture='https://www.santaradio.co.uk/contenders/voting-picture.html?song='+encodeURIComponent(id);
  const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const image = 'https://www.santaradio.co.uk/api/christmas-contenders?media=' + body.poster + '.png';
  const htmlContent = `<p>Hi ${escape(row.contact_name || row.artist)},</p>
<p>Thanks for sending us “${escape(row.title)}”. It’s now on Santa Radio’s Christmas Contenders voting page, listed under ${escape(row.artist)}!</p>
<p>Tell your friends, family and fans. They can listen to your song and vote for it here:<br><a href="${url}">${url}</a></p>
<p>Please share it on your social media too.</p>
<a href="${picture}"><img src="${image}" width="480" alt="Up vote ${escape(row.title)} by ${escape(row.artist)}" style="display:block;width:100%;max-width:480px;height:auto;border:0"></a>
<p><a href="${picture}">Download your personalised voting picture</a></p>
<p>Good luck and Merry Christmas!<br>Head Elf<br>Santa Radio</p>`;
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({sender:{name:'Santa Radio',email:'santa@santaradio.co.uk'},to:[{email:row.contact_email}],
      htmlContent, subject:'Your song is in Santa Radio’s Christmas Contenders!',
      textContent:`Hi ${row.contact_name || row.artist},\n\nThanks for sending us “${row.title}”. It’s now on Santa Radio’s Christmas Contenders voting page, listed under ${row.artist}!\n\nTell your friends, family and fans. They can listen to your song and vote for it here:\n${url}\n\nPlease share it on your social media too. Download your personalised voting picture here:\n${picture}\n\nGood luck and Merry Christmas!\nHead Elf\nSanta Radio`})
  }).catch(()=>null);
  if(response?.ok && (await response.json().catch(()=>null))?.messageId) { await update('sent'); return {ok:true}; }
  if(response && response.status>=400 && response.status<500 && response.status!==408) { await update('ready'); fail('Brevo declined the email. Check the address and Brevo settings before retrying.',502); }
  fail('Delivery is unconfirmed. Check the Brevo transactional log before sending again.',502);
}

const mediaRoute=(id,ext)=>`/api/christmas-contenders?media=${id}.${ext}`;
export async function contenderMedia(file) {
  const {competitionId,schedule} = await season(databasePool());
  if (typeof file === 'string' && /^poster-[a-f0-9-]{36}\.png$/.test(file)) {
    const pathname = 'christmas-contenders/' + file;
    const signed = await issueSignedToken({pathname,operations:['get'],validUntil:Date.now()+3600000,token:process.env.BLOB_READ_WRITE_TOKEN});
    return (await presignUrl(signed,{pathname,operation:'get',access:'private'})).presignedUrl;
  }
  const match=typeof file==='string' && /^(song-[a-f0-9-]{36})\.(mp3|jpg|png|webp)$/.exec(file);
  if(!match) fail('Unknown media.',404);
  const [,id,ext]=match;
  const published=await databasePool().query(`SELECT s.settings,
      (SELECT count(*)::integer FROM christmas_contenders_ballots b WHERE b.competition=e.competition AND b.mode=e.mode AND b.entry_id=e.id AND b.state='confirmed') AS total,
      EXISTS (SELECT 1 FROM christmas_contenders_winners w WHERE w.competition=e.competition
        AND w.entry_id=e.id AND w.withdrawn_at IS NULL) AS winner
    FROM christmas_contenders_entries e JOIN christmas_contenders_settings s USING (competition)
    WHERE e.competition=$1 AND e.mode='live' AND e.approved
      AND $2=CASE WHEN $3='mp3' THEN e.audio ELSE e.artwork END`,[competitionId,mediaRoute(id,ext),ext]);
  if(!published.rows.some(row=>ext!=='mp3' || (competitionId===SEASON_2027 && votingPaused(schedule)) || votingStatus(row.settings)!=='closed' || resultsPlayable(row, Date.now(), competitionId,schedule))) fail('Unknown media.',404);
  const pathname=pathFor(id,ext);
  const signed=await issueSignedToken({pathname,operations:['get'],validUntil:Date.now()+3600000,token:process.env.BLOB_READ_WRITE_TOKEN});
  return (await presignUrl(signed,{pathname,operation:'get',access:'private'})).presignedUrl;
}

export function signContenderUpload(req) {
  if(req.body?.type!=='blob.generate-presigned-url') fail('Invalid upload request.');
  return handleUploadPresigned({request:req,body:req.body,getSignedToken:async pathname=>{
    const match=/^christmas-contenders\/song-[a-f0-9-]{36}\.(mp3|jpg|png|webp)$/.exec(pathname);
    const poster=/^christmas-contenders\/poster-[a-f0-9-]{36}\.png$/.test(pathname);
    if(!match && !poster) fail('Choose a supported contender file.');
    const ext=poster ? 'png' : match[1];
    const constraints={pathname,operations:['put'],allowedContentTypes:[types[ext]],maximumSizeInBytes:limit(ext),validUntil:Date.now()+900000};
    return {token:await issueSignedToken(constraints),urlOptions:{allowOverwrite:false,addRandomSuffix:false}};
  }});
}
