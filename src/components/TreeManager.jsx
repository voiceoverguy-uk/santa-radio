import { useEffect,useState } from 'react';
import { treeRequest } from '../lib/treePhoto.js';
import TreePhotoViewer from './TreePhotoViewer.jsx';
import '../pages/ChristmasTreeCompetition.css';
function usePrivatePhoto(artwork,token){
 const [photo,setPhoto]=useState(null);
 useEffect(()=>{
  if(!artwork)return;
  const controller=new AbortController();let objectUrl;
  fetch(artwork,{headers:{Authorization:`Bearer studio-owner.${token}`},signal:controller.signal}).then(r=>{if(!r.ok)throw new Error();return r.blob();}).then(blob=>{objectUrl=URL.createObjectURL(blob);setPhoto({artwork,token,url:objectUrl});}).catch(()=>{});
  return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[artwork,token]);
 return photo?.artwork===artwork&&photo?.token===token?photo.url:'';
}
function PrivatePhoto({entry,token,onEnlarge}){const url=usePrivatePhoto(entry.artwork,token);return url?<button type="button" className="tree-admin-photo" aria-label={`Enlarge ${entry.artist}’s tree: ${entry.title}`} onClick={()=>onEnlarge(entry)}><img src={url} alt={`${entry.title} by ${entry.artist}`}/><span>View full photo ↗</span></button>:<p>Photo unavailable or loading. Do not approve without reviewing it.</p>;}

export default function TreeManager({ownerToken}) {
 const [enlarged,setEnlarged]=useState(null);
 const enlargedUrl=usePrivatePhoto(enlarged?.artwork,ownerToken);
 const [data,setData]=useState(null),[settings,setSettings]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function run(body){setBusy(true);setMessage('');try{const next=await treeRequest(body,ownerToken);setData(next);setSettings(next.settings);if(body)setMessage('Tree competition updated.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 return <section className="tree-admin dashboard-themed"><h2>🎄 Tree-mendous Effort!</h2><p>Approve trees for the gallery, review votes and feature the winner.</p><button disabled={busy} onClick={()=>run()}>Load / refresh tree entries</button><p role="status">{message}</p>
 {data&&<><form onSubmit={e=>{e.preventDefault();run({action:'settings',settings});}}><fieldset disabled={busy}><legend>Competition dates and availability</legend><p>Dates include their timezone. The suggested closing times are editable before launch.</p>{['opensAt','closesAt','submissionCutoff'].map(key=><label key={key}>{({opensAt:'Voting opens',closesAt:'Voting closes',submissionCutoff:'Entries close'})[key]}<input required value={settings[key]} onChange={e=>setSettings({...settings,[key]:e.target.value})}/></label>)}<label><input type="checkbox" checked={settings.submissionsOpen} onChange={e=>setSettings({...settings,submissionsOpen:e.target.checked})}/> Accept tree submissions</label><label><input type="checkbox" checked={settings.availability==='scheduled'} onChange={e=>setSettings({...settings,availability:e.target.checked?'scheduled':'closed'})}/> Enable voting during the dates above (requires email service activation)</label><button>Save competition settings</button></fieldset></form>
 <p className="tree-review-note">Before approving: trees only, no people or reflections of people, no private details, and a suitable display name, location and title. Entries here have verified their email. Only approved entries are public. Choose the winner after voting closes; resolve tied totals before featuring one.</p>
 <div className="tree-admin-list">{data.entries.map(e=><article key={e.id}><PrivatePhoto entry={e} token={ownerToken} onEnlarge={setEnlarged}/><h3>{e.title}</h3><p>{e.artist}{e.location&&` · ${e.location}`} · {e.email}</p><p>{e.rejected?'Rejected':e.approved?'Approved':'Awaiting approval'} · {e.total} confirmed votes</p><button disabled={busy||e.approved} onClick={()=>run({action:'approve',id:e.id})}>{e.approved?'Approved ✓':'Approve tree-only photo'}</button><button disabled={busy||e.rejected} onClick={()=>run({action:'reject',id:e.id})}>Reject / unpublish</button>{e.approved&&<button disabled={busy||Date.now()<Date.parse(settings.closesAt)} onClick={()=>run({action:'winner',id:e.id})}>{settings.winnerId===e.id?'Featured winner':'Feature as winner'}</button>}</article>)}</div>{!data.entries.length&&<p>No tree entries yet.</p>}</>}
 <TreePhotoViewer entry={enlarged?{...enlarged,artwork:enlargedUrl}:null} entries={data?.entries||[]} onNavigate={setEnlarged} onClose={()=>setEnlarged(null)}/></section>;
}
