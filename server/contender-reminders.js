import { season } from './contender-schedule.js';
import { randomUUID } from 'node:crypto';
import { votingStatus } from '../src/lib/contenders.js';
import { contenderReminderEmail } from './contender-reminder-email.js';
const fail = (message,status=409) => {throw Object.assign(new Error(message),{status});};
export const REMINDER_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
export function reminderAvailability(row, settings, now=Date.now()) {
  const next = row.reminder_sent_at ? new Date(row.reminder_sent_at).getTime()+REMINDER_INTERVAL_MS : null;
  let reason = '';
  if(row.invitation_state!=='sent') reason='Send the welcome email first.';
  else if(!row.contact_email) reason='Save a contact email first.';
  else if(['sending','unknown'].includes(row.reminder_state)) reason='Reminder delivery is unconfirmed. Check Brevo’s transactional log before sending again.';
  else if(!settings || !Number.isFinite(Date.parse(settings.opensAt)) || (settings.closesAt!==null && !Number.isFinite(Date.parse(settings.closesAt))) || votingStatus(settings,now)!=='open') reason='Reminders are available only while voting is open.';
  else if(next && next>now) reason='Wait seven days between reminders.';
  return {available:!reason,reason,nextAvailableAt:next?new Date(next).toISOString():null};
}
async function readEntry(client,id,lock=false) {
  const {competitionId} = await season(client);
  const settings=(await client.query(`SELECT settings FROM christmas_contenders_settings WHERE competition=$1${lock?' FOR SHARE':''}`,[competitionId])).rows[0]?.settings;
  if(!settings)fail('Competition settings are unavailable.',503);
  const row=(await client.query(`SELECT id,artist,title,contact_name,contact_email,invitation_state,reminder_state,reminder_sent_at,reminder_count
    FROM christmas_contenders_entries WHERE competition=$1 AND id=$2 AND mode='live' AND approved${lock?' FOR UPDATE':''}`,[competitionId,id])).rows[0];
  if(!row)fail('Refresh the dashboard and select an approved contender.');
  return {row,settings};
}
export async function previewContenderReminder(body,pool) {
  const {row,settings}=await readEntry(pool,body.id);
  if(body.email!==row.contact_email)fail('The saved email changed. Refresh the artist details.');
  const availability=reminderAvailability(row,settings);
  return {preview:contenderReminderEmail(row,settings.closesAt),...availability};
}
export async function sendContenderReminder(body,pool,{fetchImpl=fetch,apiKey=process.env.BREVO_API_KEY}={}) {
  const {competitionId} = await season(pool);
  if(!apiKey)fail('Brevo is not configured.',503);
  const client=await pool.connect();let email;const attempt=randomUUID();
  try {
    await client.query('BEGIN');
    const {row,settings}=await readEntry(client,body.id,true);
    const availability=reminderAvailability(row,settings);
    if(!availability.available)fail(availability.reason);
    if(body.email!==row.contact_email)fail('The saved email changed. Preview the reminder again.');
    email=contenderReminderEmail(row,settings.closesAt);
    if(body.previewKey!==email.previewKey)fail('The email details changed. Preview the reminder again before sending.');
    await client.query(`UPDATE christmas_contenders_entries SET reminder_state='sending',reminder_attempt_id=$3 WHERE competition=$1 AND id=$2`,[competitionId,body.id,attempt]);
    await client.query('COMMIT');
  } catch(error) {await client.query('ROLLBACK').catch(()=>{});throw error;}
  finally {client.release();}
  const response=await fetchImpl('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'api-key':apiKey,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'Santa Radio',email:'santa@santaradio.co.uk'},to:[{email:email.to}],subject:email.subject,htmlContent:email.htmlContent,textContent:email.textContent})}).catch(()=>null);
  const accepted=response?.ok && (await response.json().catch(()=>null))?.messageId;
  const declined=response && response.status>=400 && response.status<500 && response.status!==408;
  const state=accepted?'sent':declined?'ready':'unknown';
  await pool.query(`UPDATE christmas_contenders_entries SET reminder_state=$4,
    reminder_sent_at=CASE WHEN $4='sent' THEN now() ELSE reminder_sent_at END,
    reminder_count=reminder_count+CASE WHEN $4='sent' THEN 1 ELSE 0 END
    WHERE competition=$1 AND id=$2 AND reminder_attempt_id=$3 AND reminder_state='sending'`,[competitionId,body.id,attempt,state]);
  if(accepted)return {ok:true};
  if(declined)fail('Brevo declined the reminder. Check the address and Brevo settings before retrying.',502);
  fail('Reminder delivery is unconfirmed. Check Brevo’s transactional log before sending again.',502);
}
