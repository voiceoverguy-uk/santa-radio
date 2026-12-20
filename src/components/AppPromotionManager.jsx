import { useEffect, useRef, useState } from 'react';
import './AppPromotionManager.css';
const PROMPT = `Create a premium festive promotional banner for the Santa Radio, Christmas Radio and Fireplace Radio app welcome screens. Size 1920 × 800 pixels, landscape, 2.4:1. Deep emerald background, polished gold border, warm Christmas lights and rich red details, matching SantaRadio.co.uk. Use large, highly legible gold lettering for: “[HEADLINE]” and “[OFFER]”. Include “SantaRadio.co.uk” in elegant gold serif lettering on a traditional red ribbon with gold edges and folded tails. A cheerful Santa with headphones and a gold microphone can sit on the right. Keep all text inside generous safe margins and readable on a phone. No phone mockup, App Store badge or extra wording. Return only the finished banner.`;
const APPS = {santaRadio:'Santa Radio', christmasRadio:'Christmas Radio', fireplaceRadio:'Fireplace Radio'};
const EMPTY={title:'',label:'',linkURL:'https://www.santaradio.co.uk/'};
export default function AppPromotionManager({ownerToken}) {
 const [data,setData]=useState(null),[selected,setSelected]=useState(null),[fields,setFields]=useState(EMPTY);
 const [file,setFile]=useState(null),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [start,setStart]=useState('2026-12-24T12:00');
 const [end,setEnd]=useState('2026-12-24T14:00');
 const [targets,setTargets]=useState([]);
 const [previewApp,setPreviewApp]=useState('Santa Radio');
 const audience=targets.map(key=>APPS[key]).join(' + ');
 function toggleApp(key,checked) {
  setTargets(current=>checked?[...current,key]:current.filter(app=>app!==key));
  if(checked)setPreviewApp(APPS[key]);
  setNotice('');
 }
 const generation=useRef(0);
 const [reload,setReload]=useState(0);
 const headers={Authorization:`Bearer studio-owner.${ownerToken}`};
 const item=data?.items.find(row=>row.id===selected);
 const dirty=!!item&&['title','label','linkURL'].some(k=>fields[k]!==item[k]);
 useEffect(()=>{let active=true;fetch('/api/app-promotions?view=manage',{headers,cache:'no-store',signal:AbortSignal.timeout(15000)}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;generation.current++;};},[ownerToken,reload]);
 useEffect(()=>{
  let active=true,url='';const controller=new AbortController();setPreview('');
  if(file){url=URL.createObjectURL(file);setPreview(url);}
  else if(selected)fetch(`/api/app-promotions?image=${selected}`,{headers,signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Preview could not load.');return r.blob();}).then(blob=>{if(active){url=URL.createObjectURL(blob);setPreview(url);}}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message);});
  return()=>{active=false;controller.abort();if(url)URL.revokeObjectURL(url);};
 },[file,selected,ownerToken]);
 async function run(action) {
  if(busy)return;const runID=++generation.current;setBusy(true);setError('');setNotice('');
  try {
   let response;
   if(action==='upload'){
    if(!file)throw Error('Choose a banner image first.');
    response=await fetch(`/api/app-promotions?${new URLSearchParams(fields)}`,{method:'POST',headers:{...headers,'Content-Type':file.type},body:file,signal:AbortSignal.timeout(30000)});
   }else response=await fetch('/api/app-promotions',{method:'PATCH',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action,id:selected,revision:item?.revision,liveRevision:data?.live.revision,...fields,targets,start,end}),signal:AbortSignal.timeout(15000)});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save the banner.');
   if(runID!==generation.current)return;
   setData(result);
   if(action==='upload'){const saved=result.items[0];setSelected(saved.id);setFields({title:saved.title,label:saved.label,linkURL:saved.linkURL});setFile(null);}
   if(action==='schedule'||action==='cancel'){
    setNotice((action==='schedule'?'Schedule saved for ':'Schedule cancelled for ')+audience);
    setTargets([]);
   } else if (['publish','off','default'].includes(action)) {
    const message={publish:'Banner published',off:'Promotions turned off',default:'Welcome design restored'};
    setNotice(`${message[action]} for ${audience}. Allow 30 seconds, then relaunch the app.`);
    setTargets([]);
   } else setNotice('Saved in your library. Live banners are unchanged.');
  }catch(e){if(runID===generation.current)setError(e.name==='TimeoutError'?'The request timed out. Reload the library to check before retrying.':e.message);}
  finally{if(runID===generation.current)setBusy(false);}
 }
 function choose(row){setSelected(row.id);setFile(null);setFields({title:row.title,label:row.label,linkURL:row.linkURL});setNotice('');setError('');}
 const live=data?.live.apps;
 return <section className="app-promotions">
  <h2>App welcome banners</h2>
  <p>Choose a saved design, then select the apps to update. Other apps keep their current banners.</p>
  {live && <div className="app-promotions__live">
   <strong>Live banners</strong>
   {Object.entries(APPS).map(([app,name])=>{
    const current=live[app];
    return <div key={app}><strong>{name}</strong> {current?.mode==='promotion'?current.title:current?.mode==='off'?'Off':'Default welcome screen'}</div>;
   })}
  </div>}
  <p>Fireplace Radio on iPhone and iPad uses its own banner from 2.1 build 7. Earlier builds and Apple TV 2.0 still use Santa Radio’s selection.</p>
  {live && <div className="app-promotions__live">
    <strong>Banner schedules · GMT</strong>
    {Object.entries(APPS).map(([key,name])=>{
      const slot=data.live.schedules[key];
      return <div key={key}>{name} · {slot && Date.parse(slot.end+'Z')>Date.now()
        ? slot.banner.title+' · '+slot.start.replace('T',' ')+' – '+slot.end.replace('T',' ') : 'No upcoming banner'}</div>;
    })}
  </div>}
  {error&&<p role="alert">{error} <button disabled={busy} onClick={()=>{setError('');setReload(n=>n+1);}}>Reload library</button></p>}{notice&&<p role="status">{notice}</p>}
  {!data?<p>{error?'Library unavailable. Use Reload library to retry.':'Loading your library…'}</p>:<>
   <div className="app-promotions__library" aria-label="Saved banner library">
    {data.items.map(row=><button key={row.id} disabled={busy} aria-pressed={selected===row.id} onClick={()=>choose(row)}><img src={row.thumbnail} alt=""/><strong>{row.title}</strong>{Object.keys(APPS).filter(key=>live?.[key]?.id===row.id).map(key=><span key={key}>Live on {APPS[key]}</span>)}</button>)}
    <button disabled={busy} onClick={()=>{setSelected(null);setFile(null);setFields(EMPTY);setNotice('');}}>+ New banner</button>
   </div>
   <form onSubmit={event=>{event.preventDefault();void run(file?'upload':'edit');}}>
    <fieldset disabled={busy||item?.builtIn}>
     <legend>{selected?'Saved banner details':'Add a banner to your library'}</legend>
     <label>Banner image (PNG, JPEG or WebP, up to 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>{const next=event.target.files?.[0];if(!next)return;if(next.size>4*1024*1024){setError('Choose an image under 4 MB.');return;}setSelected(null);setFile(next);setError('');}}/></label>
     <p><strong>Recommended size: 1920 × 800 pixels (2.4:1).</strong> Minimum 960 × 400. Keep text large and away from the edges.</p>
     <label>Library title<input value={fields.title} maxLength={100} required onChange={e=>setFields({...fields,title:e.target.value})} placeholder="Black Friday 50% off"/></label>
     <label>Link when tapped<input type="url" value={fields.linkURL} required onChange={e=>setFields({...fields,linkURL:e.target.value})}/></label>
     <p>Use a SantaRadio.co.uk page or an Apple App Store link.</p>
     <label>Accessible description<input value={fields.label} maxLength={240} required onChange={e=>setFields({...fields,label:e.target.value})} placeholder="Black Friday. 50% off at SantaRadio.co.uk."/></label>
     <button type="submit" disabled={!file&&!dirty}>{busy?'Working…':file?'Save new banner to library':'Save details'}</button>
    </fieldset>
   </form>
   {preview&&<div className="app-promotions__preview"><h3>Welcome screen preview</h3><label>Preview app <select value={previewApp} onChange={e=>setPreviewApp(e.target.value)}>{Object.values(APPS).map(name=><option key={name}>{name}</option>)}</select></label><div className="app-promotions__phone"><span>{previewApp}</span><p>Your normal app splash artwork</p><img src={preview} alt={fields.label||'Banner preview'}/><div className="app-promotions__continue">Continue to {previewApp} ›</div></div><small>Layout preview. Each app retains its own splash artwork.</small></div>}
   <fieldset disabled={busy}>
    <legend>Apps to update</legend>
    {Object.entries(APPS).map(([key,name])=><label key={key}>
     <input type="checkbox" checked={targets.includes(key)} onChange={e=>toggleApp(key,e.target.checked)}/> {name}
    </label>)}
    {dirty&&<p>Save your changes before publishing.</p>}
    <fieldset>
     <legend>Schedule a temporary banner · GMT</legend>
     <label>Start<input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label>
     <label>End<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
     <p>Each app has one slot. Saving replaces its schedule. The usual banner returns at the end.</p>
     <button disabled={!item||dirty||!!file||!targets.length||!start||!end||end<=start} onClick={()=>void run('schedule')}>Save schedule</button>
     <button disabled={!targets.length} onClick={()=>void run('cancel')}>Cancel schedule for selected apps</button>
    </fieldset>
    <p>Immediate changes end an active schedule. Future schedules stay in place.</p>
    <button disabled={item?.builtIn||!item||dirty||!!file||!targets.length} onClick={()=>void run('publish')}>
     {audience ? `Publish to ${audience}` : 'Publish saved design'}
    </button>
    <div className="app-promotions__actions">
     <button disabled={!targets.length} onClick={()=>void run('off')}>Turn off banners{audience && ` for ${audience}`}</button>
     <button disabled={!targets.length} onClick={()=>void run('default')}>Restore default{audience && ` for ${audience}`}</button>
    </div>
   </fieldset>
  </>}
  <details><summary>Suggested image prompt</summary><p>Replace [HEADLINE] and [OFFER] with your campaign wording.</p><textarea aria-label="Suggested image generation prompt" readOnly value={PROMPT} rows={9}/><button onClick={async()=>{try{await navigator.clipboard.writeText(PROMPT);setNotice('Image prompt copied.');}catch{setError('Select the prompt text and copy it manually.');}}}>Copy prompt</button></details>
 </section>;
}
