import {useEffect,useRef,useState} from 'react';
export default function YouTubeChoices({ownerToken}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [automatic,setAutomatic]=useState(false),[minutes,setMinutes]=useState(15),[enabled,setEnabled]=useState([]);
 const running=useRef(false),initialized=useRef(false);
 useEffect(()=>{let alive=true;
 const tick=async()=>{if(running.current)return;running.current=true;try{const response=await fetch('/api/message-statistics?view=youtube-choices',{method:'PATCH',headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},body:JSON.stringify({action:'tick'}),signal:AbortSignal.timeout(12000)});const result=await response.json();if(!response.ok)throw Error(result.error);if(alive){setData(result);if(!initialized.current){setAutomatic(result.settings.automatic);setMinutes(result.settings.intervalMinutes);setEnabled(result.settings.enabledIds);initialized.current=true;}}}catch(e){if(alive)setError(e.message);}finally{running.current=false;}};
 tick();const timer=setInterval(tick,15000);return()=>{alive=false;clearInterval(timer);};},[ownerToken]);
 async function action(body){setBusy(true);try{const response=await fetch('/api/message-statistics?view=youtube-choices',{method:'PATCH',headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok)throw Error(result.error);setData(result);setAutomatic(result.settings.automatic);setMinutes(result.settings.intervalMinutes);setEnabled(result.settings.enabledIds);setError('');}catch(e){setError(e.message);}finally{setBusy(false);}}
 const round=data?.round;const clock=Date.parse(data?.serverTime||new Date().toISOString());
 const active=round&&!round.cancelled&&(!round.result||clock<Date.parse(round.revealAt)+15000);
 const phase=!active?'Ready':round.result?'Showing result':clock<Date.parse(round.closesAt)?'Voting open':'Collecting final votes';
 return <details className="youtube-ad-library youtube-choices"><summary>Stream activities · {data?.settings.automatic?'Automatic ON':'Manual'} · {phase}</summary>
 <p>Three minutes to vote, then 75 seconds for chat collection and a 15-second result. One vote per YouTube account; the first matching answer counts. Keep this dashboard open with chat collection enabled.</p>
 {!data?.collecting&&<p role="status">Waiting for fresh live chat. Use Refresh YouTube below before starting a round.</p>}
 <form onSubmit={e=>{e.preventDefault();action({action:'settings',automatic,intervalMinutes:minutes,enabledIds:enabled});}}>
 <label><input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/> Automatic votes & quizzes</label>
 <label> Start a round every <select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[10,15,20,30,60].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
 <p>Questions included in rotation:</p>{data?.questions.map(q=><label key={q.id} style={{display:'block'}}><input type="checkbox" checked={enabled.includes(q.id)} onChange={e=>setEnabled(ids=>e.target.checked?[...ids,q.id]:ids.filter(id=>id!==q.id))}/>{q.kind==='quiz'?'Quiz: ':'Vote: '}{q.question} — {q.options.join(' / ')}</label>)}
 <button disabled={busy||!enabled.length}>Save settings</button></form>
 <p className="youtube-note">Saving automatic OFF also stops the current round. Manual Start works with automatic mode off. Questions appear in the centre on the transparent overlay; the wish ticker keeps running underneath. Results use collected chat messages, not a native YouTube poll.</p>
 {round&&<div className="youtube-user-group"><strong>{round.question} · {round.cancelled?'Stopped':phase}</strong><p>{round.options.map((option,i)=>`${option}: ${(round.result?.votes||round.votes||[0,0])[i]}`).join(' · ')}</p>{active&&<button disabled={busy} onClick={()=>action({action:'cancel'})}>Stop this round</button>}</div>}
 <div className="youtube-actions">{data?.questions.map(q=><button key={q.id} disabled={busy||active||!data.collecting} onClick={()=>action({action:'start',id:q.id})}>Start: {q.options.join(' / ')}</button>)}</div>
 <a href="/santa-radio-youtube-overlay-transparent?previewActivity=quiz" target="_blank" rel="noreferrer">Preview quiz</a> · <a href="/santa-radio-youtube-overlay-transparent?previewActivity=quiz&previewChoice=result" target="_blank" rel="noreferrer">Preview result</a>
 {error&&<p role="alert">{error}</p>}</details>;
}
