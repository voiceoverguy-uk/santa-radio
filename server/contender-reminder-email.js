import { createHash } from 'node:crypto';
import { contenderShareUrl } from '../src/lib/contenderShare.js';
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function contenderReminderEmail(entry, closesAt) {
  const deadline = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(closesAt)) + ' UK time';
  const url = contenderShareUrl(entry);
  const subject = `There’s still time to get behind “${entry.title}” 🎄`;
  const paragraphs = [
    `Hi ${entry.contact_name || entry.artist},`,
    `The Christmas Contenders vote is underway, and there’s still time to build support for “${entry.title}”.`,
    'A quick post, Story or message to your listeners could make all the difference. Share your voting link and encourage them to listen and vote:',
    'Your contender card also has sharing buttons and a downloadable image for Instagram.',
    'We’re looking for artists who are keen to help bring their music to new listeners. Audience response and active participation will help inform our playlist decisions. Entries that attract no votes may be withdrawn and won’t automatically carry forward for future airplay consideration.',
    ...(closesAt ? [`Voting closes ${deadline}.`] : []),
    'Thanks for being part of Christmas Contenders,',
    'Santa Radio',
  ];
  const textContent = [...paragraphs.slice(0,3),url,...paragraphs.slice(3)].join('\n\n');
  const htmlContent = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(subject)}</title></head><body style="margin:0;background:#f2eee4;font-family:Arial,Helvetica,sans-serif;color:#173b2c"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#fff"><tr><td align="center" style="padding:24px;background:#10382a"><img src="https://www.santaradio.co.uk/images/santa-radio-logo.png" width="260" alt="Santa Radio Christmas Contenders" style="display:block;width:260px;max-width:100%;height:auto"></td></tr><tr><td style="padding:28px;font-size:16px;line-height:1.6"><h1 style="font-size:26px;line-height:1.3;margin:0 0 20px">Give your song a Christmas boost</h1>${paragraphs.slice(0,3).map(p=>`<p>${escape(p)}</p>`).join('')}<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#a61d31" style="border-radius:6px"><a href="${escape(url)}" style="display:inline-block;padding:13px 22px;color:#fff;text-decoration:none;font-weight:bold">Support my song</a></td></tr></table><p style="font-size:13px;overflow-wrap:anywhere"><a href="${escape(url)}" style="color:#245540">${escape(url)}</a></p>${paragraphs.slice(3).map(p=>`<p>${escape(p)}</p>`).join('')}</td></tr></table></td></tr></table></body></html>`;
  const email = {subject,textContent,htmlContent,to:entry.contact_email};
  return {...email,previewKey:createHash('sha256').update(JSON.stringify(email)).digest('hex')};
}
