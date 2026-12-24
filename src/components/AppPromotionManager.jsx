import { CircleCheck, Clock, Pencil } from 'lucide-react';
import { freeSlots, trimNeighbour, slotWarning, slotTime } from '../lib/bannerSlots.js';
import { useEffect, useRef, useState } from 'react';
import './AppPromotionManager.css';
const PROMPT = `Create a premium festive promotional banner for the Santa Radio, Christmas Radio and Fireplace Radio app welcome screens. Size 1920 × 800 pixels, landscape, 2.4:1. Deep emerald background, polished gold border, warm Christmas lights and rich red details, matching SantaRadio.co.uk. Use large, highly legible gold lettering for: “[HEADLINE]” and “[OFFER]”. Include “SantaRadio.co.uk” in elegant gold serif lettering on a traditional red ribbon with gold edges and folded tails. A cheerful Santa with headphones and a gold microphone can sit on the right. Keep all text inside generous safe margins and readable on a phone. No phone mockup, App Store badge or extra wording. Return only the finished banner.`;
const APPS = {santaRadio:'Santa Radio', christmasRadio:'Christmas Radio', fireplaceRadio:'Fireplace Radio'};
const EMPTY={title:'',label:'',linkURL:'https://www.santaradio.co.uk/'};
export default function AppPromotionManager({ownerToken}) {
 const [data,setData]=useState(null),[selected,setSelected]=useState(null),[fields,setFields]=useState(EMPTY);
 const [file,setFile]=useState(null),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [original,setOriginal]=useState(null);
 const [workAround,setWorkAround]=useState(false);
 const [start,setStart]=useState('');
 const [end,setEnd]=useState('');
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
  if(busy)return;
  if(action==='schedule' && reason){setError(reason);return;}
  const adjustNeighbours=action==='schedule' && canAdjust;
  if(adjustNeighbours){
   const name=item.builtIn ? 'KAMMY BANNER' : item.title.toUpperCase();
   if(!window.confirm('Want to update “'+name+'”?'))return;
  }
  const affected=bookings.filter(slot=>targets.includes(slot.app) &&
    (action==='cancel' ? matches(slot) : ['off','default','publish'].includes(action) && active(slot)));
  if(affected.length && !window.confirm('End these banner schedules?\n'+affected.map(slot=>APPS[slot.app]+' · '+slot.banner.title+' · '+slotTime(slot)).join('\n')))return;
  const runID=++generation.current;setBusy(true);setError('');setNotice('');
  try {
   let response;
   if(action==='upload'){
    if(!file)throw Error('Choose a banner image first.');
    response=await fetch(`/api/app-promotions?${new URLSearchParams(fields)}`,{method:'POST',headers:{...headers,'Content-Type':file.type},body:file,signal:AbortSignal.timeout(30000)});
   }else response=await fetch('/api/app-promotions',{method:'PATCH',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action,id:selected,revision:item?.revision,liveRevision:data?.live.revision,...fields,targets,start,end,adjustNeighbours,original:action==='schedule' && original || undefined,workAround:action==='schedule' && workAround}),signal:AbortSignal.timeout(15000)});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save the banner.');
   if(runID!==generation.current)return;
   setData(result);
   if(action!=='edit')setOriginal(null);
   if(action==='upload'){const saved=result.items[0];setSelected(saved.id);setFields({title:saved.title,label:saved.label,linkURL:saved.linkURL});setFile(null);}
   if(action==='schedule'||action==='cancel'){
    setWorkAround(false);
    setNotice((action==='schedule'?(original?'Booking updated for ':'Schedule saved for '):'Schedule cancelled for ')+audience);
    setTargets([]);
   } else if (['publish','off','default'].includes(action)) {
    const message={publish:'Banner published',off:'Promotions turned off',default:'Welcome design restored'};
    setNotice(`${message[action]} for ${audience}. Allow 30 seconds, then relaunch the app.`);
    setTargets([]);
   } else setNotice('Saved in your library. Live banners are unchanged.');
  }catch(e){if(runID===generation.current)setError(e.name==='TimeoutError'?'The request timed out. Reload the library to check before retrying.':e.message);}
  finally{if(runID===generation.current)setBusy(false);}
 }
 const editor=useRef(null);
 const uploadInput=useRef(null);
 function addBanner(){
  setTargets([]);setStart('');setEnd('');setOriginal(null);setWorkAround(false);
  setSelected(null);setFile(null);setFields(EMPTY);setNotice('');setError('');
  requestAnimationFrame(()=>{
   const input=uploadInput.current;
   if(!input)return;
   input.value='';
   input.focus({preventScroll:true});
   input.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
 }
 function choose(row,booking){
  setWorkAround(false);
  const list=scheduled(row.id);
  const first=booking||list[0];
  const group=list.filter(slot=>slot.start===first.start && slot.end===first.end);
  const load=booking || group.length===list.length;
  setOriginal(load && first ? {start:first.start,end:first.end} : null);
  setStart(load && first ? first.start : '');
  setEnd(load && first ? first.end : '');
  setTargets(load?group.map(slot=>slot.app):[]);
  setSelected(row.id);setFile(null);setFields({title:row.title,label:row.label,linkURL:row.linkURL});setNotice('');setError('');
 }
 const live=data?.live.apps;
 const keys=Object.keys(APPS);
 const bookings=keys.flatMap(app=>[].concat(data?.live.schedules?.[app]||[]).map(slot=>({...slot,app})))
   .filter(slot=>Date.parse(slot.end+'Z')>Date.now());
 const active=slot=>Date.parse(slot.start+'Z')<=Date.now();
 const scheduled=id=>bookings.filter(slot=>slot.banner.id===id);
 const future=id=>new Set(scheduled(id).filter(slot=>!active(slot)).map(slot=>slot.app)).size;
 const current=id=>keys.filter(key=>live?.[key]?.id===id);
 const matches=slot=>slot.banner.id===selected && slot.start===start && slot.end===end;
 const isOriginal=slot=>original && slot.banner.id===selected && slot.start===original.start && slot.end===original.end;
 const conflicts=bookings.filter(slot=>!isOriginal(slot)&&targets.includes(slot.app)&&slotWarning(slot,selected,start,end));
 const changes=conflicts.map(slot=>trimNeighbour(slot,original,start,end));
 const canAdjust=changes.length>0 && changes.every(Boolean);
 const adjustments=new Map();
 if(canAdjust)changes.forEach((next,i)=>{
  const slot=conflicts[i];
  const description=slot.banner.title+' · '+slotTime(slot)+' → '+slotTime(next);
  adjustments.set(description,[...(adjustments.get(description)||[]),APPS[slot.app]]);
 });
 const adjustmentLines=Array.from(adjustments,([text,apps])=>text+' ('+(apps.length===keys.length?'All three apps':apps.join(', '))+')');
 const schedulePreview=workAround && start && end>start ? targets.map(app=>({
  app,gaps:freeSlots(bookings.filter(slot=>slot.app===app),start,end)
 })) : [];
 const reason=!item||file?'Choose a saved banner.':dirty?'Save the banner details first.':
   !targets.length?'Select at least one app.':!start||!end?'Enter a start and end time.':
   end<=start?'End must be after start.':Date.parse(end+'Z')<=Date.now()?'End must be in the future.':
   original && targets.some(app=>!bookings.some(slot=>slot.app===app && isOriginal(slot)))?'Select only apps with this booking, or create a new booking.':
   original && start===original.start && end===original.end?'Change the start or end time to update this booking.':
   original && !canAdjust && conflicts.length?'Choose times that leave other bookings in place.':
   schedulePreview.some(row=>!row.gaps.length)?'Choose another time or deselect fully booked apps.':
   !workAround && !canAdjust && conflicts.length?'Choose a free time or work around existing bookings.':'';
 useEffect(()=>{
   if(!data)return;
   const next=Object.values(data.live.schedules||{}).flat().flatMap(slot=>[slot.start,slot.end])
     .map(value=>Date.parse(value+'Z')-Date.now()).filter(ms=>ms>0);
   if(!next.length)return;
   const timer=setTimeout(()=>setReload(n=>n+1),Math.min(...next,2147483000)+100);
   return ()=>clearTimeout(timer);
 },[data]);
 const appNames=apps=>apps.length===keys.length?'All three apps':apps.map(k=>APPS[k]).join(', ');
 const liveGroups=[];
 if(live)for(const key of keys){
   if(bookings.some(slot=>slot.app===key && active(slot)))continue;
   const banner=live[key]||{mode:'default'};
   const match=liveGroups.find(g=>g.banner.id===banner.id && g.banner.mode===banner.mode && g.banner.title===banner.title);
   if(match)match.apps.push(key);
   else liveGroups.push({banner,apps:[key]});
 }
 const groups=[];
 for(const slot of [...bookings].sort((a,b)=>a.start.localeCompare(b.start))){
   const match=groups.find(g=>g.slot.banner.id===slot.banner.id && g.slot.start===slot.start && g.slot.end===slot.end);
   if(match)match.apps.push(slot.app);
   else groups.push({slot,apps:[slot.app]});
 }
 return <section className="app-promotions">
  <h2>App welcome banners</h2>
  {live && <div className="banner-overview">
   {liveGroups.map(({banner,apps})=><div key={apps[0]} className={selected && selected===banner.id?'banner-match':''}>
     {banner.mode==='off'?<strong>Off</strong>:<strong><CircleCheck className="live-tick" size={18}/> Live</strong>}
     <span>{banner.mode==='promotion'?banner.title:banner.mode==='off'?'No banner':'Default welcome screen'}</span>
     <span>{appNames(apps)}</span>
   </div>)}
   {groups.map(({slot,apps})=>{
    const row=data.items.find(entry=>entry.id===slot.banner.id);
    const highlight=original ? isOriginal(slot) : selected===slot.banner.id;
    return <button type="button" key={slot.start+apps[0]} disabled={busy||!row}
      className={highlight?'banner-match':''} aria-pressed={!!isOriginal(slot)}
      onClick={()=>{
       choose(row,slot);
       editor.current.focus({preventScroll:true});
       editor.current.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }}>
     <strong><Clock size={16}/> {active(slot)?'Active':'Scheduled'}</strong>
     <span>{slot.banner.builtIn?'Kammy':slot.banner.title} · {slotTime(slot)}</span>
     <span>{appNames(apps)} <Pencil size={14} aria-hidden="true"/></span>
    </button>;
   })}
  </div>}
  {error&&<p role="alert">{error} <button disabled={busy} onClick={()=>{setError('');setReload(n=>n+1);}}>Reload library</button></p>}{notice&&<p role="status">{notice}</p>}
  {!data?<p>{error?'Library unavailable. Use Reload library to retry.':'Loading your library…'}</p>:<>
   <div className="app-promotions__library" aria-label="Saved banner library">
    {data.items.map(row=><button key={row.id} disabled={busy} aria-pressed={selected===row.id} onClick={()=>choose(row)}><img src={row.thumbnail} alt=""/><strong>{row.title}</strong>
     {current(row.id).length>0 && <span className="banner-state"><CircleCheck className="live-tick" size={17}/> Live</span>}
     {future(row.id)>0 && <span className="banner-state upcoming"><Clock size={16}/> Scheduled</span>}

    </button>)}
   </div>
   <fieldset ref={editor} tabIndex={-1} disabled={busy}>
    <legend>Apps and schedule · GMT</legend>
    <div className="banner-editor">
    <div>
    <label>Banner<select value={selected||''} disabled={dirty||!!file} onChange={e=>e.target.value==="new"?addBanner():choose(data.items.find(row=>row.id===e.target.value))}>
      <option value="" disabled>Choose a saved design</option>
      <option value="new">+ Add new banner</option>
      {data.items.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}
    </select></label>
    {Object.entries(APPS).map(([key,name])=><label className="banner-target" key={key}>
     <input type="checkbox" checked={targets.includes(key)} onChange={e=>toggleApp(key,e.target.checked)}/> {name}
    </label>)}
    {dirty&&<p>Save your changes before publishing.</p>}
    </div>
    <div className="banner-dates">
     <div className="banner-times">
     <label>Start<input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label>
     <label>End<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
     </div>
     {original ? <div>
      <strong>Editing · {slotTime(original)}</strong>{' '}
      <button type="button" onClick={()=>{setOriginal(null);setStart('');setEnd('');}}>New booking</button>
     </div> : <label style={{display:'flex',alignItems:'center',gap:8}}>
      <input type="checkbox" style={{width:'auto'}} checked={workAround} onChange={e=>setWorkAround(e.target.checked)}/>
      Work around existing bookings
     </label>}
     {schedulePreview.map(({app,gaps})=><div key={app}>
      <strong>{APPS[app]}</strong>
      {gaps.map(gap=><div key={gap.start}>Add · {slotTime(gap)}</div>)}
      {!gaps.length && <div>No free time</div>}
      {conflicts.filter(slot=>slot.app===app).map(slot=><div key={slot.start}>Keep · {slot.banner.title} · {slotTime(slot)}</div>)}
     </div>)}
     {canAdjust && <div className="banner-warning" role="status">
       <strong>Update booking will shorten the adjoining banners. You’ll be asked to confirm.</strong>
       {adjustmentLines.map(line=><div key={line}>{line}</div>)}
     </div>}
     {!workAround && !canAdjust && conflicts.length>0 && <div role="alert" className="banner-warning">
       {conflicts.map(slot=><div key={slot.app+slot.start}><strong>{slotWarning(slot,selected,start,end)} · {APPS[slot.app]}</strong> — {slot.banner.title} · {slotTime(slot)}</div>)}
     </div>}
     <p role="status">{reason || 'Ready to schedule '+item.title+' for '+audience}</p>
     <button type="button" disabled={!!reason} onClick={()=>void run('schedule')}>{original?'Update booking':'Save schedule'}</button>
     <button type="button" disabled={!targets.length||targets.some(key=>!bookings.some(slot=>slot.app===key&&matches(slot)))} onClick={()=>void run('cancel')}>Cancel selected booking</button>
    </div></div>
    <details><summary>More options</summary>
    <p>Immediate changes end an active schedule. Future schedules stay in place.</p>
    <button disabled={item?.builtIn||!item||dirty||!!file||!targets.length} onClick={()=>void run('publish')}>
     {audience ? `Publish to ${audience}` : 'Publish saved design'}
    </button>
    </details>
   </fieldset>
   <div className="banner-upload-layout">
   <form onSubmit={event=>{event.preventDefault();void run(file?'upload':'edit');}}>
    <fieldset disabled={busy||item?.builtIn}>
     <legend>{selected?'Saved banner details':'Add a banner to your library'}</legend>
     <label>Banner image (PNG, JPEG or WebP, up to 4 MB)<input ref={uploadInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>{const next=event.target.files?.[0];if(!next)return;if(next.size>4*1024*1024){setError('Choose an image under 4 MB.');return;}setTargets([]);setStart('');setEnd('');setOriginal(null);setWorkAround(false);setSelected(null);setFile(next);setError('');}}/></label>
     <p><strong>Recommended size: 1920 × 800 pixels (2.4:1).</strong> Minimum 960 × 400.</p>
     <label>Library title<input value={fields.title} maxLength={100} required onChange={e=>setFields({...fields,title:e.target.value})} placeholder="Black Friday 50% off"/></label>
     <label>Link when tapped<input type="url" value={fields.linkURL} required onChange={e=>setFields({...fields,linkURL:e.target.value})}/></label>
     <p>Use a SantaRadio.co.uk page or an Apple App Store link.</p>
     <label>Screen reader description<input value={fields.label} maxLength={240} required onChange={e=>setFields({...fields,label:e.target.value})} placeholder="Black Friday. 50% off at SantaRadio.co.uk."/></label>
     <button type="submit" disabled={!file&&!dirty}>{busy?'Working…':file?'Save new banner to library':'Save details'}</button>
    </fieldset>
   </form>
   {preview&&<div className="app-promotions__preview"><h3>Welcome screen preview</h3><label>Preview app <select value={previewApp} onChange={e=>setPreviewApp(e.target.value)}>{Object.values(APPS).map(name=><option key={name}>{name}</option>)}</select></label>
     <WelcomePreview app={previewApp} src={preview} label={fields.label}/>
     <small>iPhone portrait · 390 × 844 · Static preview</small></div>}
   </div>
  </>}
  <details><summary>Suggested image prompt</summary><p>Replace [HEADLINE] and [OFFER] with your campaign wording.</p><textarea aria-label="Suggested image generation prompt" readOnly value={PROMPT} rows={9}/><button onClick={async()=>{try{await navigator.clipboard.writeText(PROMPT);setNotice('Image prompt copied.');}catch{setError('Select the prompt text and copy it manually.');}}}>Copy prompt</button></details>
 </section>;
}

// Portrait reference for SantaDashWelcome, ChristmasWelcomeHost and LaunchPromotion.
function WelcomePreview({app,src,label}){
 const santa=app===APPS.santaRadio;
 const fire=app===APPS.fireplaceRadio;
 const art=santa?'santa':fire?'hearth':'workshop';
 return <div className="app-promotions__phone" data-art={art}>
  <img className="welcome-art" src={'/banner-preview/'+art+'.webp'} alt=""/>
  {art==='workshop' && <img className="welcome-logo" src="/banner-preview/logo.webp" alt="Christmas Radio UK"/>}
  {fire && <svg className="welcome-lights" viewBox="0 0 390 40" aria-hidden="true">
   <defs><radialGradient id="hearth-bulb">
    <stop stopColor="white"/><stop offset=".13" stopColor="#ffd67d"/>
    <stop offset=".28" stopColor="orange" stopOpacity=".4"/><stop offset="1" stopColor="orange" stopOpacity="0"/>
   </radialGradient></defs>
   <polyline fill="none" stroke="#ffd67d" strokeOpacity=".4" points={Array.from({length:41},(_,i)=>[i*9.75,18*Math.sin(i%10*Math.PI/10)]).join(' ')}/>
   {Array.from({length:40},(_,i)=><circle key={i} cx={(i+.5)*9.75} cy={18*Math.sin((i%10+.5)*Math.PI/10)+2} r="14" fill="url(#hearth-bulb)"/>)}
  </svg>}
  <img className="welcome-banner" src={src} alt={label||'Banner preview'}/>
  <div className="welcome-continue">Continue to {app}{!fire && '  ›'}</div>
 </div>;
}
