import {useEffect,useState} from 'react';
import {layouts,layoutAt,scheduleFields,settingsURL,validSchedule} from '../lib/homeMessage.js';
import './HomeMessageSettings.css';

const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad=value=>String(value).padStart(2,'0');

function AnnualDate({label,value,onChange}){
  const [month,day,time]=value.split(/[-T]/);
  const length=m=>new Date(Date.UTC(2025,Number(m),0)).getUTCDate();
  return <div className="hm-date">
    <strong>{label}</strong>
    <select aria-label={label+' day'} value={day} onChange={e=>onChange(month+'-'+e.target.value+'T'+time)}>
      {Array.from({length:length(month)},(_,i)=><option key={i} value={pad(i+1)}>{i+1}</option>)}
    </select>
    <select aria-label={label+' month'} value={month} onChange={e=>{
      const m=e.target.value;
      onChange(m+'-'+pad(Math.min(+day,length(m)))+'T'+time);
    }}>{months.map((m,i)=><option key={m} value={pad(i+1)}>{m}</option>)}</select>
    <input required aria-label={label+' time'} type="time" value={time} onChange={e=>onChange(month+'-'+day+'T'+e.target.value)}/>
  </div>;
}

function LayoutPreview({mode}){
  const radio=<span className="hm-radio">Santa Radio <small>▶ Listen Live</small></span>;
  const message=<span>{mode==='free'?'Free message from Santa':'Personalised human message'}<small>Start typing a name…</small><b>{mode==='free'?'Create free message':'Only £5 · Free certificate'}</b></span>;
  return <span aria-hidden="true" className={'hm-preview hm-'+mode}>
    {mode==='focus'?<>{message}{radio}</>:<>{radio}{message}</>}
  </span>;
}

export default function HomeMessageSettings({ownerToken}){
  const [saved,setSaved]=useState(null);
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  const [now,setNow]=useState(Date.now);
  async function request(change){
    setBusy(true);
    setNote('');
    try{
      const response=await fetch(settingsURL,{cache:'no-store',...(change?{
        method:'PATCH',headers:{Authorization:'Bearer studio-owner.'+ownerToken,'Content-Type':'application/json'},
        body:JSON.stringify(change)
      }:{})});
      const data=await response.json();
      if(!response.ok || !validSchedule(data))throw Error(data.error||'Settings unavailable.');
      setNow(data.now);
      setSaved({...data,offset:data.now-Date.now()});
      setDraft(data);
      if(change)setNote('Saved. Open website tabs update within a minute.');
    }catch(error){setNote(error.message||'Unable to load the settings.');}
    finally{setBusy(false);}
  }
  useEffect(()=>{request();},[]);
  useEffect(()=>{
    if(!saved)return;
    const timer=setInterval(()=>setNow(Date.now()+saved.offset),1000);
    return ()=>clearInterval(timer);
  },[saved]);
  const change=patch=>{setDraft({...draft,...patch});setNote('');};
  return <section className="hm-settings">
    <h2>Homepage messages</h2>
    {saved && <p className="hm-live">Live now · <strong>{layouts[layoutAt(saved,now)]}</strong> · {saved.mode==='auto'?'Automatic':'Manual override'}</p>}
    <p>Choose what the top navigation and name search promote. The paid cards and free footer link stay available in every layout.</p>
    {draft && <fieldset disabled={busy}>
      <legend>Layout</legend>
      <div className="hm-options">{Object.entries(layouts).map(([mode,label])=>
        <button type="button" key={mode} aria-pressed={mode===draft.mode} onClick={()=>change({mode})}>
          {label}
          {mode==='auto'?<span className="hm-auto">Follow the yearly schedule</span>:<LayoutPreview mode={mode}/>}
        </button>)}</div>
      <h3>Annual schedule · UK time</h3>
      <p>{draft.mode==='auto'?'Dates repeat each year. Set both start times equal to skip the split paid layout.':'Your manual layout stays active until you save Automatic again.'}</p>
      {Object.entries(scheduleFields).map(([key,label])=><AnnualDate key={key} label={label} value={draft[key]} onChange={value=>change({[key]:value})}/>)}
      {validSchedule(draft)?<p>After saving, visitors will see <strong>{layouts[layoutAt(draft,now)]}</strong>.</p>:<p role="alert">Use valid times in order, with the return to free after the search-first start.</p>}
      <button type="button" className="hm-save" disabled={!validSchedule(draft)||busy} onClick={()=>request(draft)}>Save homepage settings</button>
    </fieldset>}
    <button disabled={busy} type="button" onClick={()=>request()}>Reload saved settings</button>
    <p role="status">{busy?'Working…':note}</p>
  </section>;
}
