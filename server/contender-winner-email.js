import { season } from './contender-schedule.js';
import {createHash} from 'node:crypto';

const fail = (message,status=409) => { throw Object.assign(new Error(message),{status}); };
const url='https://www.santaradio.co.uk/christmas-contenders';
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const subject="🎉 Congratulations! You're a Santa Radio Christmas Contenders winner!";

function compose(row,competitionId) {
  const year=competitionId.slice(-4);
  const intro="Ho Ho Ho! We have some exciting news!";
  const selection=`has been selected as one of our Christmas Contenders winners for ${year} and will be joining the Santa Radio Christmas playlist!`;
  const thanks='Thank you for taking part, sharing your music and encouraging your fans to get involved.';
  const share='Please feel free to share the good news with your followers!';
  const closing='We look forward to playing your song on Santa Radio this Christmas.';
  const signature='Santa & the Santa Radio Team 🎅';
  const textContent=`Hi ${row.artist},

${intro}

We're delighted to let you know that ${row.title} ${selection}

${thanks}

You'll now find a shiny gold Winner badge next to your song on our Christmas Contenders page. ${share}
${url}

${closing}

Have a wonderful Christmas!

${signature}
https://www.santaradio.co.uk`;
  const htmlContent=`<div style="font:16px/1.55 Arial,sans-serif;color:#12382d;max-width:560px;margin:auto;padding:24px">
    <p>Hi ${escape(row.artist)},</p><p>${intro}</p>
    <p>We're delighted to let you know that <strong>${escape(row.title)}</strong> ${selection}</p>
    <p>${thanks}</p><p>You'll now find a shiny gold Winner badge next to your song on our <a href="${url}">Christmas Contenders page</a>. ${share}</p>
    <p>${closing}</p><p>Have a wonderful Christmas!</p>
    <strong>${escape(signature)}</strong><br><a href="https://www.santaradio.co.uk">www.santaradio.co.uk</a></div>`;
  return {subject,textContent,htmlContent};
}

export async function previewWinners(pool) {
  const {competitionId} = await season(pool);
  const {rows}=await pool.query(`SELECT w.entry_id AS id,w.selected_at::text AS selection,w.email_state,
      w.artist,w.title,e.contact_email AS email
    FROM christmas_contenders_winners w LEFT JOIN christmas_contenders_entries e
    ON e.competition=w.competition AND e.id=w.entry_id AND e.mode='live' AND e.approved
    WHERE w.competition=$1 AND w.withdrawn_at IS NULL ORDER BY w.artist,w.title`,[competitionId]);
  return {recipients:rows.map(row=>{
    const email=row.email?.trim() || '';
    const reason=({sent:'Already sent',sending:'Sending or awaiting confirmation',unknown:'Check Brevo before retrying'})[row.email_state]
      || (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)?'Missing or invalid email':'');
    const {subject,textContent}=compose(row,competitionId);
    const previewKey=createHash('sha256').update(JSON.stringify([competitionId,row.id,row.selection,email,subject,textContent])).digest('hex');
    return {id:row.id,artist:row.artist,title:row.title,email,reason,subject,textContent,previewKey,selection:row.selection};
  })};
}

export async function sendWinner(body,pool,{apiKey=process.env.BREVO_API_KEY,fetchImpl=fetch}={}) {
  const {competitionId} = await season(pool);
  if (!apiKey) fail('Brevo is not configured.',503);
  if (body.confirmed!==true || typeof body.id!=='string') fail('Confirm the winner email first.',400);
  const row=(await previewWinners(pool)).recipients.find(r=>r.id===body.id);
  if (!row || row.reason || row.previewKey!==body.previewKey) fail('Selection or delivery status changed. Preview again.');
  // Commit the claim before contacting Brevo. Concurrent requests cannot both claim it.
  const claim=await pool.query(`UPDATE christmas_contenders_winners w SET email_state='sending'
    FROM christmas_contenders_entries e
    WHERE w.competition=$1 AND w.entry_id=$2 AND w.withdrawn_at IS NULL
    AND w.selected_at=$3::timestamptz AND w.email_state IN ('unsent','failed')
    AND e.competition=w.competition AND e.id=w.entry_id AND e.approved AND e.mode='live'
    AND trim(e.contact_email)=$4 AND w.artist=$5 AND w.title=$6 RETURNING w.entry_id`,
    [competitionId,row.id,row.selection,row.email,row.artist,row.title]);
  if (!claim.rows.length) fail('This winner changed or was already emailed. Preview again.');
  const response=await fetchImpl('https://api.brevo.com/v3/smtp/email',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'api-key':apiKey,'Content-Type':'application/json'},
    body:JSON.stringify({sender:{name:'Santa Radio',email:'santa@santaradio.co.uk'},to:[{email:row.email}],...compose(row,competitionId)})
  }).catch(()=>null);
  const messageId=response?.ok && (await response.json().catch(()=>null))?.messageId;
  const state=messageId?'sent':response?.status>=400 && response.status<500 && response.status!==408?'failed':'unknown';
  const {rows}=await pool.query(`UPDATE christmas_contenders_winners SET email_state=$3,
    email_sent_at=CASE WHEN $3='sent' THEN now() ELSE NULL END,email_message_id=$4
    WHERE competition=$1 AND entry_id=$2 AND email_state='sending' RETURNING email_sent_at AS "sentAt"`,
    [competitionId,row.id,state,messageId||null]);
  return {state,sentAt:rows[0]?.sentAt};
}
