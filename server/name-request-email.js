import { databasePool } from './name-request-store.js';
import { openContact } from './name-request-contact.js';
const escape = value => value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function nameEmailLayout(body) {
  return `<!doctype html><html lang="en"><body style="margin:0;background:#f2eee4;font-family:Arial,Helvetica,sans-serif;color:#173b2c"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:white;border:1px solid #ddcfaa"><tr><td align="center" style="padding:28px;background:#10382a"><img src="https://www.santaradio.co.uk/images/santa-radio-logo.png" width="220" alt="Santa Radio" style="display:block;max-width:100%;height:auto"></td></tr><tr><td style="padding:28px">${body}</td></tr><tr><td style="padding:20px 28px;border-top:1px solid #ddcfaa;font-size:12px;line-height:1.6;color:#617167">A one-off update about your name request. This does not subscribe you to marketing.<br>Santa Radio · Christmas music, all year.</td></tr></table></td></tr></table></body></html>`;
}

export function nameAvailableEmail(name,source) {
  const url=`https://www.santaradio.co.uk/${source==='paid'?'bespoke-personalised-message-from-santa':'free-santa-message'}`;
  const paidUrl = 'https://www.santaradio.co.uk/bespoke-personalised-message-from-santa';
  const dadUrl = 'https://www.santaradio.co.uk/dad-message-maker';
  const promotionText = source === 'paid' ? '' : `\n\nA little extra Christmas magic\nMake it even more personal with a paid personalised video from Santa, including FREE gifts: a Nice List certificate, a personalised letter and a Santa picture.\nExplore personalised videos and FREE gifts: ${paidUrl}\n\nSomething for Dad, too! Take a look at our new gift message to Dad — a funny, personalised Christmas surprise from Santa.\nExplore Dad’s message: ${dadUrl}`;
  const promotionHtml = source === 'paid' ? '' : `<div style="margin-top:24px;padding:20px;background:#f8f3e6;border:1px solid #ddcfaa;border-radius:8px"><h2 style="font-size:20px;line-height:1.4;margin:0 0 12px">A little extra Christmas magic</h2><p style="font-size:15px;line-height:1.6">Make it even more personal with a paid personalised video from Santa, including <strong>FREE gifts</strong>: a Nice List certificate, a personalised letter and a Santa picture.</p><p style="font-size:15px;line-height:1.6"><a href="${paidUrl}" style="color:#a10c1c;font-weight:bold">Explore personalised videos and FREE gifts →</a></p><p style="font-size:15px;line-height:1.6"><strong>Something for Dad, too!</strong> Take a look at our new gift message to Dad — a funny, personalised Christmas surprise from Santa.</p><p style="font-size:15px;line-height:1.6;margin-bottom:0"><a href="${dadUrl}" style="color:#a10c1c;font-weight:bold">Explore Dad’s message →</a></p></div>`;
  const text=`Good news — ${name} is now available in Santa’s name library!\n\nYou asked us to add this name. Its recording has now been added, ready for you to create your message.\n\n${url}${promotionText}\n\nThis is a one-off update about your name request, not a marketing subscription.\nSanta Radio`;
  return {text,html:nameEmailLayout(`<h1 style="font-size:26px;line-height:1.3;margin:0 0 20px">${escape(name)} is now available!</h1><p style="font-size:16px;line-height:1.6">You asked Santa to add this name. Its recording is now in the library, ready for you to create your message.</p><p style="margin:28px 0"><a href="${url}" style="display:inline-block;background:#a10c1c;color:white;padding:16px 22px;text-decoration:none;border-radius:8px;font-weight:bold">Open Santa’s message maker</a></p><p style="font-size:13px;line-height:1.6">${source==='paid'?'Use your existing Studio access or request a fresh access link using your purchase email. Your remaining message allowance is unchanged.':'Enter your details to return to the free message maker.'}</p>${promotionHtml}`)};
}
export function nameRejectedEmail(name,source) {
  const url=`https://www.santaradio.co.uk/${source==='paid'?'bespoke-personalised-message-from-santa':'free-santa-message'}`;
  const contactUrl = 'https://www.santaradio.co.uk/submit-a-song';
  const subject = 'A little help for Santa 🎅';
  const text = `Thanks for asking Santa to record ${name}. We’re sorry we couldn’t add the name to his list this time.

There are a few reasons this can happen. Here are two things worth checking.

Did you include a surname?
Santa can only record first names. Double-barrelled first names like Amelia Rose or Lily-Mae are welcome.

Does Santa know how to say it?
If you didn’t include a pronunciation, Santa may need a little help to get it right. Just write it as it sounds, like “ZAH-ruh” for Zara.

If you entered a full name, please search again using just the first name. If the name was already right, get in touch and tell us how to say it so we can take another look.
${contactUrl}

Return to Santa’s message maker
${url}

Your existing messages and any remaining credits are unchanged.

A one-off update about your name request. This does not subscribe you to marketing.
Santa Radio · Christmas music, all year.`;
  return {subject, text, html: nameEmailLayout(`
<h1 style="font-size:26px;line-height:1.3;margin:0 0 20px">A little help for Santa</h1>
<p style="font-size:16px;line-height:1.55">Thanks for asking Santa to record <strong>${escape(name)}</strong>. We’re sorry we couldn’t add the name to his list this time.</p>
<p style="font-size:16px;line-height:1.55">There are a few reasons this can happen. Here are two things worth checking.</p>
<div style="padding:18px 20px;background:#f8f3e6;border:1px solid #ddcfaa;border-radius:8px;font-size:15px;line-height:1.55">
<strong>Did you include a surname?</strong><br>
Santa can only record first names. Double-barrelled first names like Amelia Rose or Lily-Mae are welcome.
<p style="margin:14px 0 0"><strong>Does Santa know how to say it?</strong><br>
If you didn’t include a pronunciation, Santa may need a little help to get it right. Just write it as it sounds, like “ZAH-ruh” for Zara.</p>
</div>
<p style="font-size:16px;line-height:1.55;margin:20px 0">If you entered a full name, please search again using just the first name. If the name was already right, <a href="${contactUrl}" style="color:#a10c1c;font-weight:bold">get in touch</a> and tell us how to say it so we can take another look.</p>
<a href="${url}" style="display:inline-block;background:#a10c1c;color:white;padding:16px 22px;text-decoration:none;border-radius:8px;font-weight:bold">Return to Santa’s message maker</a>
<p style="font-size:13px;line-height:1.6;margin:20px 0 0">Your existing messages and any remaining credits are unchanged.</p>
`)};
}
export async function sendNameNotifications({pool=databasePool(),fetcher=fetch}={}) {
  if(!process.env.BREVO_API_KEY)return {pending:true};
  // Expire saved addresses after 90 days; completed addresses are erased immediately.
  await pool.query("DELETE FROM santa_name_request_notifications WHERE created_at < now()-interval '90 days'");
  const result=await pool.query(`WITH selected AS (
    SELECT n.request_key,n.recipient_key FROM santa_name_request_notifications n
    JOIN santa_name_requests r USING(request_key)
    WHERE n.state='pending' AND n.next_attempt_at<=now() AND ((n.notification_kind='available' AND r.recorded_at IS NOT NULL AND r.dismissed_at IS NULL) OR (n.notification_kind='rejected' AND r.dismissed_at IS NOT NULL))
    ORDER BY n.created_at LIMIT 10 FOR UPDATE OF n SKIP LOCKED
  ) UPDATE santa_name_request_notifications n SET state='sending',attempts=attempts+1
    FROM selected s WHERE n.request_key=s.request_key AND n.recipient_key=s.recipient_key
    RETURNING n.*,(SELECT name FROM santa_name_requests r WHERE r.request_key=n.request_key) AS name`);
  await Promise.all(result.rows.map(async row => {
    let state='review';
    try {
      const contact=openContact(row.contact);
      if(!contact?.email)throw new Error('CONTACT_UNAVAILABLE');
      const content=row.notification_kind==='rejected'?nameRejectedEmail(row.name,row.source):nameAvailableEmail(row.name,row.source);
      const response=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({sender:{name:'Santa Radio',email:'santa@santaradio.co.uk'},to:[{email:contact.email}],subject:content.subject || `${row.name} is now in Santa’s name library`,htmlContent:content.html,textContent:content.text}),signal:AbortSignal.timeout(10000)});
      state=response.ok?'sent':[401,403,429].includes(response.status)?'pending':'review';
    }catch { /* Ambiguous delivery is held for review rather than sending duplicates. */ }
    await pool.query(`UPDATE santa_name_request_notifications SET state=$3,
      contact=CASE WHEN $3='sent' THEN NULL ELSE contact END,
      sent_at=CASE WHEN $3='sent' THEN now() ELSE sent_at END,next_attempt_at=now()+interval '5 minutes'
      WHERE request_key=$1 AND recipient_key=$2`,[row.request_key,row.recipient_key,state]);
  }));
  return {processed:result.rowCount};
}
