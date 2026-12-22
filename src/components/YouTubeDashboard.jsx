import { pollWhileVisible } from '../lib/visiblePolling.js';
import StreamSettings from './StreamSettings.jsx';
import PlayoutDashboardLauncher from './PlayoutDashboardLauncher.jsx';
import YouTubeAIReview from './YouTubeAIReview.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import './YouTubeDashboard.css';
import { formatYouTubeWish } from '../utils/youtube-wish.js';
const number = value => value == null ? 'Unavailable' : Number(value).toLocaleString('en-GB');
const time = value => value ? new Date(value).toLocaleString('en-GB', {timeZone:'Europe/London'}) : 'Not yet';
function Message({message, busy, onReview}) {
  const [text,setText]=useState(message.displayText ?? formatYouTubeWish(message.message));
  useEffect(()=>setText(message.displayText ?? formatYouTubeWish(message.message)),[message.id,message.revision]);
  return <article className="youtube-message">
    <header><strong>{message.author}</strong><time dateTime={message.publishedAt}>{time(message.publishedAt)}</time></header>
    {message.choiceRoundId&&<p className="youtube-note">Stream activity reply · kept out of the gift ticker</p>}
    {message.aiSuggestion&&<p className="youtube-note"><strong>{message.aiSuggestion.autoApproved?'AI approved & tidied':`AI: ${message.aiSuggestion.verdict==='activity_reply'?'Recognised activity reply':message.aiSuggestion.verdict==='dismiss'?'Flagged for review':'Needs your review'}`}</strong> · {message.aiSuggestion.reason} {message.status==='pending'&&message.aiSuggestion.text&&<button disabled={busy} onClick={()=>setText(message.aiSuggestion.text)}>Use tidied text</button>}</p>}
    <p className="youtube-message__original">{message.message}</p>
    {message.status!=='removed' && <div className="youtube-message__review">

      <textarea aria-label="Edit wish before approval" id={`yt-${message.id}`} maxLength={500} rows={1} value={text} onChange={e=>setText(e.target.value)} disabled={busy}/>
      <div className="youtube-actions"><button disabled={busy||!text.trim()} onClick={()=>onReview(message,'approved',text)}>{message.status==='approved'?'Save approved text':'Approve for ticker'}</button>
        {message.status!=='dismissed'&&<button disabled={busy} onClick={()=>onReview(message,'dismissed')}>{message.status==='approved'?'Remove from ticker':'Dismiss'}</button>}
        {message.status!=='pending'&&<button disabled={busy} onClick={()=>onReview(message,'pending')}>Return to pending</button>}</div>
    </div>}
  </article>;
}
function UserMessages({message,busy,onReview}) {
  const options=message.alternatives || [message];
  const [chosen,setChosen]=useState(message.id),[dismissOthers,setDismissOthers]=useState(true);
  const selected=options.find(item=>item.id===chosen)||options[0];
  return <div className="youtube-user-group">
    {(options.length>1||message.approvedCount>0)&&<div className="youtube-group-controls">
      {message.approvedCount>0&&<strong>{message.approvedCount} already approved from this user</strong>}
      {options.length>1&&<><label>Choose a message ({options.length}{options.length===50?'+':''}) <select value={selected.id} onChange={e=>setChosen(e.target.value)} disabled={busy}>{options.map((item,index)=><option key={item.id} value={item.id}>{index+1}. {item.message.slice(0,120)}</option>)}</select></label>
      <label><input type="checkbox" checked={dismissOthers} onChange={e=>setDismissOthers(e.target.checked)}/> Dismiss the other {options.length-1} shown messages when approving or dismissing</label></>}
    </div>}
    <Message key={selected.id} message={selected} busy={busy} onReview={(m,status,text)=>onReview(m,status,text,dismissOthers?options.map(item=>item.id):[])}/>
  </div>;
}
export default function YouTubeDashboard({ownerToken}) {
  const [data,setData]=useState(null),[status,setStatus]=useState('pending'),[page,setPage]=useState(1);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[collect,setCollect]=useState(true);
  const version=useRef(0), inFlight=useRef(false);
  const request=useCallback(async body=>{
    if(inFlight.current)return;
    inFlight.current=true; const current=++version.current;setBusy(true);
    try {
      const response=await fetch(`/api/message-statistics?view=youtube&status=${status}&page=${page}`,{
        method:body?'PATCH':'GET',headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},
        ...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(45000)});
      const result=await response.json();if(!response.ok)throw Error(result.error || 'YouTube dashboard is unavailable.');
      if(version.current===current){setData(result);setError('');}
    } catch(e){if(version.current===current)setError(e.message || 'Unable to load YouTube.');}
    finally{inFlight.current=false;if(version.current===current)setBusy(false);}
  },[ownerToken,status,page]);
  useEffect(() => {
    // Collection remains active once a minute in the background when enabled.
    const stop = pollWhileVisible(() => request(collect ? {action:'sync'} : undefined),
      15000, collect ? 60000 : 0);
    return () => { stop(); version.current++; };
  }, [request,collect]);
  const pages=status==='duplicates'?1:Math.max(1,Math.ceil(((status==='pending'?data?.groupCounts?.pending:data?.counts?.[status])||0)/25));
  return <section className="youtube-dashboard" id="youtube-live"><StreamSettings scope="broadcast" ownerToken={ownerToken}/><header><p>YOUTUBE · SANTA RADIO</p><h2>Live chat & channel stats</h2>
    <a href="/santa-radio-youtube-live" target="_blank" rel="noreferrer">Open live page and ticker</a> · <a href="/santa-radio-youtube-overlay-transparent" target="_blank" rel="noreferrer">Open broadcast overlay (1920 × 1080)</a></header>
    <div className="youtube-user-group"><p>All graphic playback, uploads and schedules are now controlled in Playout Centre. Chat collection, moderation and channel statistics remain here.</p><PlayoutDashboardLauncher ownerToken={ownerToken}/></div><YouTubeAIReview ownerToken={ownerToken} onReviewed={request}/><p>Approve messages here to publish them on the website. Dismiss and remove only affect this site.</p>
    {error&&<p role="alert">{error} {data?'Showing the last loaded queue.':''}</p>}
    {data&&!data.configured&&<p role="status">YouTube is not connected yet. Add the server’s YOUTUBE_API_KEY to enable collection.</p>}
    {data?.notice&&<p role="status">{data.notice}</p>}
    <div className="youtube-stats">{[['Subscribers',data?.stats?.subscribers],['Channel views',data?.stats?.channelViews],['Public videos',data?.stats?.videos],['Watching now',data?.stats?.viewers],['Stream likes',data?.stats?.likes],['Stream views',data?.stats?.streamViews]].map(([label,value])=><div key={label}><strong>{number(value)}</strong><span>{label}</span></div>)}</div>
    {data?.stats&&<p>{data.stats.live?'Live broadcast':'Broadcast offline'} · {data.stats.title}{data.stats.startedAt?` · Started ${time(data.stats.startedAt)}`:''}</p>}
    <p className="youtube-note">Stats updated: {time(data?.stats?.fetchedAt)}. Subscribers may be rounded. Missing figures mean YouTube hasn’t supplied them.</p>
    <div className="youtube-actions"><label><input type="checkbox" checked={collect} onChange={e=>setCollect(e.target.checked)}/> Collect while this dashboard is open</label>
      <button disabled={busy} onClick={()=>request({action:'sync'})}>{busy?'Refreshing…':'Refresh YouTube'}</button></div>
    <p className="youtube-note">Chat checks at most once a minute; stats every five minutes. Last successful chat check: {time(data?.syncedAt)}. Recent history may be incomplete. Approved wishes leave the ticker after 24 hours. Chat records are kept for seven days.</p>
    <div className="youtube-actions" aria-label="Filter messages">{['pending','approved','duplicates','dismissed','removed'].map(tab=><button key={tab} disabled={busy} aria-pressed={status===tab} onClick={()=>{setStatus(tab);setPage(1);}}>{tab[0].toUpperCase()+tab.slice(1)} ({data?.counts?.[tab]||0})</button>)}</div>
    <p>Pending messages are grouped by YouTube user. Only the selected, approved text is published. Check names and wording before approving.</p>
    {status==='duplicates'&&<p>Users with multiple wishes among the 50 messages currently in the ticker. Remove extras to stop them scrolling; they move to Dismissed.</p>}
    {data?.status===status&&data.messages.map(message=>status==='duplicates'?<section key={message.id} className="youtube-duplicates"><h3>{message.author} · {message.messages.length} wishes in the ticker</h3>{message.messages.map(item=><Message key={item.id} message={item} busy={busy} onReview={(m,s,text)=>request({action:'review',id:m.id,revision:m.revision,status:s,text})}/>)}</section>:<UserMessages key={message.id} message={message} busy={busy} onReview={(m,s,text,dismissIds)=>request({action:'review',id:m.id,revision:m.revision,status:s,text,dismissIds})}/>)}
    {data&&!data.messages.length&&<p>No {status} messages{page>1?' on this page':''}.</p>}
    {!data&&!error&&<p role="status">Loading YouTube dashboard…</p>}
    <div className="youtube-actions"><button disabled={busy||page<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={busy||page>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></div>
  </section>;
}
