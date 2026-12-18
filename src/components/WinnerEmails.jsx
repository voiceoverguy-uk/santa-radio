import { useState } from 'react';
import { Mail } from 'lucide-react';

export function EmailStatus({record}) {
  if (record?.emailSentAt) return <small className="winner-email-sent">✓ Emailed {new Date(record.emailSentAt).toLocaleDateString('en-GB',{timeZone:'Europe/London'})}</small>;
  if (['sending','unknown'].includes(record?.emailState)) return <small>Check Brevo for delivery</small>;
  if (record?.emailState==='failed') return <small>Send failed</small>;
  return null;
}

export default function WinnerEmails({request,disabled,busy,setBusy,refresh}) {
  const [preview,setPreview]=useState(null);
  const [status,setStatus]=useState('');
  const ready=preview?.filter(r=>!r.reason) || [];
  async function review() {
    setBusy(true);
    setStatus('Preparing emails…');
    try {
      const {recipients}=await request({action:'preview-winners'});
      setPreview(recipients);
      setStatus('');
    } catch { setStatus('Could not load the recipients. Please try again.'); }
    finally { setBusy(false); }
  }
  async function send() {
    if (busy || !ready.length || !window.confirm(`Send ${ready.length} congratulations email(s) now? Each song will have its own email.`)) return;
    setBusy(true);
    let sent=0;
    const issues=[];
    try {
      for (const row of ready) {
        setStatus(`Sending ${sent+issues.length+1} of ${ready.length}… Keep this page open.`);
        try {
          const result=await request({action:'email-winner',id:row.id,previewKey:row.previewKey,confirmed:true});
          if (result.state==='sent') sent++;
          else issues.push(`${row.artist} — ${row.title}: ${result.state==='failed'?'declined':'check Brevo'}`);
        } catch (error) { issues.push(`${row.artist} — ${row.title}: ${error.message}`); }
      }
      setStatus([`${sent} of ${ready.length} emails accepted by Brevo.`,...issues].join('\n'));
    } finally {
      setPreview(null);
      setBusy(false);
      refresh();
    }
  }
  return <div className="winner-emails">
    {!preview && <button className="winner-email-open" type="button" disabled={busy||disabled} onClick={review}><Mail size={17} aria-hidden="true"/> Email Winners</button>}
    <p role="status">{status}</p>
    {preview && <section aria-label="Winner email preview">
      <h3>Review winner emails</h3>
      <p>From Santa Radio · santa@santaradio.co.uk</p>
      <p>{ready.length} ready to send · {preview.length-ready.length} skipped</p>
      {preview.map((row,i)=><details key={row.id} open={i===preview.findIndex(r=>!r.reason)}>
        <summary>{row.artist} — {row.title} · {row.email} {row.reason && <strong>({row.reason})</strong>}</summary>
        <p><strong>{row.subject}</strong></p><p>{row.textContent}</p>
      </details>)}
      <button type="button" disabled={busy||!ready.length} onClick={send}>Send {ready.length} {ready.length===1?'email':'emails'}</button>
      <button type="button" disabled={busy} onClick={()=>setPreview(null)}>Cancel</button>
    </section>}
  </div>;
}
