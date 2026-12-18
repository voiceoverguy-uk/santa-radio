import WinnerEmails, {EmailStatus} from './WinnerEmails.jsx';
import { Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { COMPETITION } from '../lib/contenders.js';
import './ContenderWinner.css';

export function WinnerBadge() {
  return <span className="contender-winner-badge"><Trophy size={14} aria-hidden="true"/> Winner</span>;
}

export function useWinners(request, votes) {
  const [emailBusy,setEmailBusy] = useState(false);
  const [records,setRecords] = useState(null);
  const [saving,setSaving] = useState(null);
  const [message,setMessage] = useState('');
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    if (saving) return;
    request({action:'winner-records'}).then(result => {
      if (!cancelled) setRecords(result.winners);
    }).catch(() => {
      if (!cancelled) {
        setRecords(null);
        setMessage('Could not load winners. Please retry.');
      }
    });
    return () => { cancelled = true; };
  }, [votes, retry, request, saving]);

  async function change(row,winner) {
    setSaving(row.id);
    setMessage('Saving…');
    try {
      const result = await request({action:'set-winner',competition:COMPETITION,id:row.id,winner});
      setRecords(result.winners);
      setMessage(winner ? `Winner badge published for ${row.title}.` : `Winner badge removed from ${row.title}.`);
    } catch {
      setMessage('Save could not be confirmed. Check the selection and retry.');
    } finally { setSaving(null); }
  }
  const ids = new Set(records?.filter(r=>r.competition===COMPETITION).map(r=>r.id));
  const summary = <section className="winner-records" aria-label="Winner records">
    <p>Tick a winner to publish their badge on Christmas Contenders. Untick to remove it.</p>
    <p role="status">{message}</p>
    <WinnerEmails key={[...ids].join(',')} request={request} disabled={!!saving || !ids.size}
      busy={emailBusy} setBusy={setEmailBusy} refresh={()=>setRetry(n=>n+1)}/>
    {records ? <details><summary>Winner records · {ids.size} selected for {COMPETITION.slice(-4)}</summary>
      {records.length ? <ul>{records.map(r=><li key={r.competition+':'+r.id}>
        <strong>{r.competition.slice(-4)} · {r.artist}</strong> — {r.title} · {r.votes} votes when selected <EmailStatus record={r}/>
      </li>)}</ul> : <p>No winners selected yet.</p>}
    </details> : message ? <button type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button> : 'Loading winners…'}
  </section>;
  const emailStatus=id=><EmailStatus record={records?.find(r=>r.competition===COMPETITION && r.id===id)}/>;
  return {summary, ids, change, emailStatus, disabled: emailBusy || !records || !!saving};
}
