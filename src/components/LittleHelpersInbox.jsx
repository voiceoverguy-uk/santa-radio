import { Play, Square, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
export default function LittleHelpersInbox({ownerToken}) {
 const [scope,setScope]=useState('inbox'),[page,setPage]=useState(1),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[playing,setPlaying]=useState(null),[audioURL,setAudioURL]=useState('');
 const version=useRef(0),audio=useRef(null),url=useRef(''),controller=useRef(null);
 const headers={Authorization:`Bearer studio-owner.${ownerToken}`};
 function stop(){controller.current?.abort();audio.current?.pause();if(url.current)URL.revokeObjectURL(url.current);url.current='';setAudioURL('');setPlaying(null);}
 async function load(body){
  const current=++version.current;setBusy(true);setError('');
  try{
   const response=await fetch(`/api/little-helpers?scope=${scope}&page=${page}`,{method:body?'PATCH':'GET',headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(45000)});
   const result=await response.json();if(!response.ok)throw Error(result.error || 'Could not load clips.');
   if(current===version.current)setData(result);
  }catch(e){if(current===version.current)setError(e.message || 'Please retry.');}finally{if(current===version.current)setBusy(false);}
 }
 useEffect(()=>{stop();setData(null);void load();return()=>{version.current++;stop();};},[scope,page,ownerToken]);
 async function play(clip){
  if(playing===clip.id){stop();return;}
  stop();const request=new AbortController();controller.current=request;setPlaying(clip.id);setError('');
  try{
   const response=await fetch(`/api/little-helpers?audio=${encodeURIComponent(clip.id)}`,{headers,cache:'no-store',signal:request.signal});
   if(!response.ok)throw Error('Could not play this clip. Refresh and retry.');
   const blob=await response.blob();if(request.signal.aborted)return;
   url.current=URL.createObjectURL(blob);setAudioURL(url.current);
  }catch(e){if(e.name!=='AbortError'){stop();setError(e.message);}}
 }
 async function act(action,id){stop();await load({action,id});}
 const count=data?.[scope]||0;
 return <section aria-label="Santa’s Little Helpers inbox">
  <header><p>THE LISTENING ROOM</p><h1>Santa’s Little Helpers</h1><p>Listen, choose your favourites and clear out the outtakes.</p></header>
  <div className="santa-dashboard__actions">
   <button aria-pressed={scope==='inbox'} onClick={()=>{setScope('inbox');setPage(1);}}>Inbox {data?`(${data.inbox})`:''}</button>
   <button aria-pressed={scope==='trash'} onClick={()=>{setScope('trash');setPage(1);}}>Trash {data?`(${data.trash})`:''}</button>
   <button onClick={()=>load()} disabled={busy}>Refresh clips</button>
  </div>
  {scope==='trash'&&<p>Clips can be restored for 48 hours after deletion. They are then removed permanently by scheduled cleanup.</p>}
  {data&&<section><h2>Recording retention</h2><label><input type="checkbox" checked={data.automaticExpiry} disabled={busy} onChange={e=>{
   const enabled=e.target.checked;
   if(enabled&&!window.confirm('Enable automatic expiry? Inbox clips over 12 months old, including existing clips, will move to 48-hour Trash. Clips marked Keep are excluded.'))return;
   void load({action:'expiry',enabled:String(enabled)});
  }}/> Automatically move inbox clips to Trash after 12 months</label><p>{data.automaticExpiry?'On. Clips marked Keep are excluded.':'Off. Inbox clips remain until you delete them.'} Trash always clears after 48 hours. Restored clips are marked Keep.</p></section>}
  {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Updating clips…</p>}
  {audioURL&&<audio ref={audio} src={audioURL} autoPlay controls onEnded={stop} onError={()=>{stop();setError('Audio could not play. Please retry.');}} aria-label="Recording preview" style={{width:'100%'}}/>}
  {data?.clips.length===0&&<p>No clips in {scope==='trash'?'Trash':'the inbox'}.</p>}
  <div style={{display:'grid',gap:16}}>{data?.clips.map(clip=><article key={clip.id} style={{padding:18,border:'1px solid #597065',borderRadius:14}}>
   <h3>{new Date(clip.createdAt).toLocaleString('en-GB')}</h3>
   <p>{clip.testOnly?'Test recording · not for broadcast':'Listener recording'}{clip.kept?' · Kept for production':''} · {Math.ceil(clip.bytes/1024)} KB</p>
   <p style={{overflowWrap:'anywhere',fontSize:12}}>Reference: {clip.id}</p>
   {clip.purgeAt&&<p>Restore before {new Date(clip.purgeAt).toLocaleString('en-GB')}</p>}
   <div className="santa-dashboard__actions"><button type="button" disabled={busy} onClick={()=>play(clip)} aria-label={playing===clip.id?'Stop recording':'Play recording'} title={playing===clip.id?'Stop recording':'Play recording'} style={{minWidth:44,minHeight:44,display:'inline-flex',alignItems:'center',justifyContent:'center'}}>{playing===clip.id?<Square size={20} fill="currentColor" aria-hidden="true"/>:<Play size={20} fill="currentColor" aria-hidden="true"/>}</button>
   {scope==='trash'?<button disabled={busy} onClick={()=>act('restore',clip.id)}>Restore</button>:<><button disabled={busy||clip.kept} onClick={()=>act('keep',clip.id)}>{clip.kept?'Kept':'Keep'}</button><button type="button" disabled={busy} onClick={()=>act('trash',clip.id)} aria-label="Move recording to Trash" title="Move recording to Trash" style={{minWidth:44,minHeight:44,display:'inline-flex',alignItems:'center',justifyContent:'center'}}><Trash2 size={20} aria-hidden="true"/></button></>}</div>
  </article>)}</div>
  {data&&<div className="santa-dashboard__actions"><button disabled={busy||page===1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page} · {count} clips</span><button disabled={busy||page*50>=count} onClick={()=>setPage(page+1)}>Next</button></div>}
 </section>;
}
