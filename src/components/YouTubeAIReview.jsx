import {useEffect,useRef,useState} from 'react';
export default function YouTubeAIReview({ownerToken,onReviewed}) {
 const [state,setState]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const callback=useRef(onReviewed);callback.current=onReviewed;
 const running=useRef(false);
 async function call(body){const response=await fetch('/api/message-statistics?view=youtube-ai',{method:body?'PATCH':'GET',headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(40000)});const result=await response.json();if(!response.ok)throw Error(result.error||'AI is unavailable. Manual approval still works.');return result;}
 useEffect(()=>{let alive=true;
 const check=async()=>{if(running.current)return;running.current=true;try{const status=await call();if(!alive)return;setState(status);if(!status.enabled)setError('');if(status.enabled&&status.season&&status.configured){setBusy(true);const result=await call({action:'review'});if(alive){setError('');if(result.reviewed){setNotice(`Last batch: ${result.published||0} published; ${result.reviewed-(result.published||0)} left for review.`);callback.current();}}}}catch(e){if(alive)setError(e.message);}finally{running.current=false;if(alive)setBusy(false);}};
 check();const timer=setInterval(check,60000);return()=>{alive=false;clearInterval(timer);};},[ownerToken]);
 async function toggle(enabled){try{const result=await call({action:'toggle',enabled});setState(result);setError('');}catch(e){setError(e.message);}}
 return <div className="youtube-user-group"><h3>AI auto-approval · {state?(state.enabled?(state.season&&state.configured?(error?'ON · needs attention':'ON'):'Paused'):'OFF'):'Loading…'}</h3>
 <label><input type="checkbox" role="switch" checked={state?.enabled??false} disabled={!state} onChange={e=>toggle(e.target.checked)}/> Automatically tidy and publish clear wishes</label>
 <p>Runs while this dashboard is open, from 1 November through 10 January (UK time). Odd or uncertain messages stay pending. You can edit or remove AI approvals using the usual buttons.</p>
 <p className="youtube-note">Comment text is reviewed using OpenAI. Up to 10 messages per minute and 100 batches per day. Turning this off stops new AI approvals; published wishes remain until removed or their 24 hours expire.</p>
 {state&&!state.configured&&<p>OpenAI is not configured.</p>}{state&&!state.season&&<p>Outside the seasonal window: manual approval is available.</p>}
 {state&&<p className="youtube-note">Today: {state.batchesToday||0} / {state.batchLimit||100} AI batches used. Resets at midnight UK time.</p>}
 <p role="status">{busy?'AI is checking and tidying the next batch…':notice}</p>{error&&<p role="alert">{error}</p>}
 </div>;
}
