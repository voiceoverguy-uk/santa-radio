import {useEffect,useMemo,useState} from 'react';
import {defaultSchedule,acceptingSongs,SEASON_2026} from '../lib/contenderPlayback.js';
import {votingStatus} from '../lib/contenders.js';
import {formatUkDateTime} from '../lib/ukDates.js';
import Manager from './ContenderManager.jsx';

const fields={winnersAt:'2026 winners only from',launchAt:'End 2026 playback and open 2027 submissions',opensAt:'Open voting',submissionCutoff:'Close submissions (optional)',closesAt:'Close voting (optional)'};
function local(v){
  if(!v)return '';
  const [date,time]=formatUkDateTime(v).split(', ');
  return date.split('/').reverse().join('-')+'T'+time;
}
function instant(value){
  if(!value)return null;
  const matches=['+01:00','+00:00'].map(z=>new Date(value+z).toISOString()).filter(v=>local(v)===value);
  if(matches.length!==1)throw Error('Choose a time outside the UK clock change.');
  return matches[0];
}
function describe(s){
  if(Date.now()<Date.parse(s.launchAt))return '2026 results · '+(Date.now()<Date.parse(s.winnersAt)?'Songs with at least two votes can play':'Only winners can play');
  return '2027 · Submissions '+(acceptingSongs(s)?'open':'closed')+' · Voting '+votingStatus(s);
}
export default function ContenderSchedule({votes,ownerToken,onPublish}){
  const [saved,setSaved]=useState(),[draft,setDraft]=useState(),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  async function sync(schedule){
    setBusy(true);setNotice('');
    try{
      const res=await fetch('/api/message-statistics?view=contenders',{method:'PATCH',headers:{Authorization:'Bearer studio-owner.'+ownerToken,'Content-Type':'application/json'},
        body:JSON.stringify(schedule?{action:'save-schedule',schedule,previous:saved.schedule}:{action:'schedule'})});
      const data=await res.json();
      if(!res.ok || !data.schedule)throw Error(data.error||'Schedule unavailable. Refresh and try again.');
      setSaved(data);setDraft(data.schedule);
      if(schedule){setNotice('Schedule saved.');onPublish();}
    }catch(e){setNotice(e.message);}finally{setBusy(false);}
  }
  useEffect(()=>{sync();},[ownerToken]);
  useEffect(()=>{
    const delay=Date.parse(saved?.schedule.launchAt)-Date.now();
    if(saved?.competitionId!==SEASON_2026||!Number.isFinite(delay)||delay>2147480000)return;
    const timer=setTimeout(()=>{sync();onPublish();},Math.max(3000,delay+1000));
    return ()=>clearTimeout(timer);
  },[saved]);
  const competition=saved?.competitionId;
  const current=useMemo(()=>votes.filter(v=>v.competition===competition),[votes,competition]);
  if(!saved)return <p>{notice||'Loading season…'} {notice&&<button onClick={()=>sync()}>Retry</button>}</p>;
  const update=changes=>{setDraft({...draft,...changes});setNotice('Unsaved changes');};
  const now=()=>new Date(Math.floor(Date.now()/60000)*60000).toISOString();
  return <>
    <details style={{marginBlock:'1rem',padding:'1rem',border:'1px solid #a78d44',borderRadius:12}}>
      <summary style={{cursor:'pointer'}}><strong>Season schedule · UK time</strong> — {describe(saved.schedule)}</summary>
      <p>Launching 2027 archives the 2026 scores and winners and ends all public playback of their songs. Only approved new songs appear. Leave closing dates blank to keep each stage open.</p>
      <fieldset disabled={busy} style={{border:0,padding:0}}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:16,marginBlock:16}}>
          {Object.entries(fields).map(([k,label])=><label key={k}>{label}
            <input style={{width:'100%',display:'block'}} type="datetime-local" value={local(draft[k])} onChange={e=>{
              try{const v=instant(e.target.value);update({[k]:v,...(k==='launchAt'&&draft.opensAt===draft.launchAt?{opensAt:v}:{})});}
              catch(err){setNotice(err.message);}
            }}/></label>)}
        </div>
        <label><input type="checkbox" checked={draft.submissionsPaused} onChange={e=>update({submissionsPaused:e.target.checked})}/> Pause 2027 submissions</label>{' '}
        <label><input type="checkbox" checked={draft.availability==='closed'} onChange={e=>update({availability:e.target.checked?'closed':'scheduled'})}/> Pause 2027 voting</label>
        <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBlock:16}}>
          <button type="button" onClick={()=>update({winnersAt:now()})}>Winners only now</button>
          <button type="button" onClick={()=>update({launchAt:now(),submissionsPaused:false})}>Start submissions now</button>
          <button type="button" onClick={()=>update({launchAt:now(),opensAt:now(),submissionsPaused:false,availability:'scheduled'})}>Start both now</button>
          <button type="button" onClick={()=>update(defaultSchedule)}>Restore default dates</button>
          <button type="button" onClick={()=>{setDraft(saved.schedule);setNotice('');}}>Discard edits</button>
        </div>
        <p>Preview if saved now — {describe(draft)}</p>
        <button type="button" disabled={!draft.launchAt||!draft.winnersAt||!draft.opensAt||draft===saved.schedule} onClick={()=>{if(window.confirm('Apply this schedule to the live site? '+describe(draft)))sync(draft);}}>Save schedule</button>
      </fieldset>
    </details>
    <p role="status">{notice}</p>
    <p><strong>{current.reduce((n,r)=>n+r.votes,0).toLocaleString('en-GB')}</strong> confirmed votes · {competition.slice(-4)}</p>
    <Manager key={competition} competition={competition} votes={current} archive={votes.filter(v=>v.competition===SEASON_2026)} ownerToken={ownerToken} onPublish={onPublish}/>
  </>;
}
