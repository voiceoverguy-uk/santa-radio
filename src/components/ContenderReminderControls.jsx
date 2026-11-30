import { useRef, useState } from 'react';
import './ContenderReminderControls.css';
const dateLabel = value => new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(value)) + ' UK time';
export default function ContenderReminderControls({entry,busy,dirty,request,run}) {
  const dialog=useRef(null);
  const [preview,setPreview]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const reminder=entry.reminder;
  async function open() {
    setLoading(true);setError('');
    try {
      const result=await request({action:'preview-reminder',id:entry.id,email:entry.email});
      if(!result.available)throw new Error(result.reason);
      setPreview(result.preview);dialog.current.showModal();
    } catch(reason){setError(reason.message);}
    finally{setLoading(false);}
  }
  async function send() {
    const ok=await run({action:'remind',id:entry.id,email:entry.email,previewKey:preview.previewKey},'Brevo accepted the reminder. Another reminder can be sent in seven days.');
    dialog.current?.close();
    if(ok)setPreview(null);
  }
  return <section className="contender-reminder" aria-label={`Voting reminder for ${entry.artist}`}>
    <button type="button" disabled={busy || loading || dirty || !reminder?.available} onClick={open}>{loading?'Preparing preview…':'Preview voting reminder'}</button>
    {reminder?.sentAt ? <p>Last reminder: {dateLabel(reminder.sentAt)} · {reminder.count} sent.<br/>Next reminder available: {dateLabel(reminder.nextAvailableAt)}.</p> : <p>No reminder sent yet. You can send another seven days after each reminder.</p>}
    {dirty && <p>Save the song and contact details before previewing.</p>}
    {!reminder?.available && reminder?.reason && <p>{reminder.reason}</p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} className="contender-reminder__dialog" aria-label="Preview voting reminder" onCancel={event=>{if(busy)event.preventDefault();}}>
      {preview && <>
        <h3>Voting reminder preview</h3>
        <p><strong>To:</strong> {preview.to}<br/><strong>Subject:</strong> {preview.subject}</p>
        <iframe title="Voting reminder email" srcDoc={preview.htmlContent} sandbox="" referrerPolicy="no-referrer"/>
        <div className="contender-reminder__actions">
          <button type="button" disabled={busy || dirty || !reminder?.available} onClick={send}>{busy?'Sending…':'Send voting reminder'}</button>
          <button type="button" disabled={busy} onClick={()=>dialog.current.close()}>Cancel</button>
        </div>
      </>}
    </dialog>
  </section>;
}
