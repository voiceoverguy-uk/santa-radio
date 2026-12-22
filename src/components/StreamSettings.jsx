import { pollWhileVisible } from '../lib/visiblePolling.js';
import {useEffect,useState} from 'react';
export const DEFAULT_VIDEO_ID='UGCYFxkfBHc';
export function useStreamSettings(scope='broadcast',ownerToken,enabled=true) {
 const [settings,setSettings]=useState({videoId:DEFAULT_VIDEO_ID,displayName:'Guy & Mark'});
 useEffect(()=>{
  if (!enabled || (scope!=='broadcast' && !ownerToken)) return;
  const controller=new AbortController();
  async function refresh(){
   try {
    const path=scope==='broadcast'?'/api/message-statistics?view=broadcast-settings':'/api/message-statistics?view=stream-settings&scope=playout';
    const response=await fetch(path,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),headers:ownerToken?{Authorization:`Bearer studio-owner.${ownerToken}`}:{}});
    if(!response.ok)throw Error('Unavailable');const value=await response.json();
    if(value.version===1&&/^[A-Za-z0-9_-]{11}$/.test(value.videoId)&&!controller.signal.aborted)setSettings(value);
   }catch{/* Keep the last working stream during connection failures. */}
  }
  const stop=pollWhileVisible(refresh,30000);
  return()=>{stop();controller.abort();};
 },[scope,ownerToken,enabled]);
 return [settings,setSettings];
}
export default function StreamSettings({scope,ownerToken,onSaved,local=false,initialValue}) {
 const [value,setValue]=useState(()=>local?{...initialValue,url:`https://www.youtube.com/watch?v=${initialValue?.videoId||DEFAULT_VIDEO_ID}`} :null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
 useEffect(()=>{if(local)return;const controller=new AbortController();
  fetch(`/api/message-statistics?view=stream-settings&scope=${scope}`,{headers:{Authorization:`Bearer studio-owner.${ownerToken}`},cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])}).then(async response=>{const result=await response.json();if(!response.ok)throw Error(result.error);setValue(result);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return()=>controller.abort();
 },[scope,ownerToken,local]);
 async function save(event){event.preventDefault();setBusy(true);setError('');setSaved(false);
  try{if(local){const url=new URL(value.url);let id;if(url.hostname==='youtu.be')id=url.pathname.slice(1);else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname))id=url.searchParams.get('v')||url.pathname.match(/^\/(?:live|embed)\/([^/]+)/)?.[1];if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))throw Error('Enter a valid YouTube video URL.');const result={...value,videoId:id};setValue(result);setSaved(true);onSaved?.(result);return;}const response=await fetch('/api/message-statistics?view=stream-settings',{method:'PATCH',headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(10000),body:JSON.stringify({scope,url:value.url,displayName:value.displayName,revision:value.revision})});const result=await response.json();if(!response.ok)throw Error(result.error);setValue(result);setSaved(true);onSaved?.(result);}catch(e){setError(e.message||'Could not save settings.');}finally{setBusy(false);}
 }
 return <form onSubmit={save} style={{padding:20,border:'1px solid #a58b45',borderRadius:12,margin:'16px 0',display:'grid',gap:12}}>
  <h3>{scope==='broadcast'?'Website & app live stream':'PLAYOUT Centre settings'}</h3>
  <p>{scope==='broadcast'?'Controls the website, updated Santa Radio and Christmas Radio apps, and live chat. PLAYOUT Centre has its own monitor URL.':'Changes only the PLAYOUT monitor and its Open stream link. The Dashboard controls the website and apps.'}</p>
  {value&&<>{scope==='playout'&&<label>Welcome name<input required maxLength={60} value={value.displayName} onChange={e=>{setSaved(false);setValue({...value,displayName:e.target.value});}} style={{display:'block',width:'100%'}}/></label>}
  <label>YouTube stream URL<input type="url" required value={value.url} onChange={e=>{setSaved(false);setValue({...value,url:e.target.value});}} style={{display:'block',width:'100%'}}/></label>
  <button disabled={busy}>{busy?'Saving…':'Save settings'}</button></>}
  {error&&<p role="alert">{error}</p>}{saved&&<p role="status">{local?'Saved for this local demo only.':'Saved. Active screens refresh within 30 seconds.'}</p>}
 </form>;
}
