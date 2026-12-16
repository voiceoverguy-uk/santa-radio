import PlayoutPresetCalendar,{presetCalendarStatus} from './PlayoutPresetCalendar.jsx';
import {useEffect,useRef,useState} from 'react';
export default function PlayoutPresets({presets=[],active,selected,onSelect,onApply,onSave,onDelete,onReorder,onCalendar,calendarRun,disabled}){
 const [calendarId,setCalendarId]=useState(null);
 const panelRef=useRef(null);
 useEffect(()=>{
  if(!calendarId)return;
  const frame=requestAnimationFrame(()=>panelRef.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start',inline:'nearest'}));
  return()=>cancelAnimationFrame(frame);
 },[calendarId]);
 const [name,setName]=useState(''),[dropTarget,setDropTarget]=useState(null),dragged=useRef(null);
 const [creating,setCreating]=useState(false);
 function move(id,target){if(!id||id===target||disabled)return;const targetIndex=presets.findIndex(p=>p.id===target);const ids=presets.map(p=>p.id).filter(key=>key!==id);ids.splice(targetIndex,0,id);onReorder(ids);}
 return <section ref={panelRef} className="pc-panel pc-presets"><header><h2>Schedule Sequences</h2><small>{active?`ACTIVE · ${active.name}${active.modified?' · modified':''}`:'NO ACTIVE PRESET'}</small></header><div className="pc-source-editor">
 <div className="pc-preset-list">{presets.map((p,index)=><div key={p.id} className={`pc-preset-row ${active?.id===p.id?'is-active':''} ${dropTarget===p.id?'is-drop-target':''}`} onDragOver={e=>{if(disabled||!dragged.current)return;e.preventDefault();setDropTarget(p.id);}} onDrop={e=>{e.preventDefault();move(dragged.current,p.id);dragged.current=null;setDropTarget(null);}}>
 <button className="pc-preset-drag" disabled={disabled} draggable={!disabled} aria-label={`Reorder ${p.name}`} title="Drag to reorder, or use Up and Down arrow keys" onDragStart={e=>{dragged.current=p.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',p.id);}} onDragEnd={()=>{dragged.current=null;setDropTarget(null);}} onKeyDown={e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const next=index+(e.key==='ArrowUp'?-1:1);if(next<0||next>=presets.length)return;const ids=presets.map(p=>p.id);[ids[index],ids[next]]=[ids[next],ids[index]];onReorder(ids);}}>⠿</button>
 <button className="pc-preset-name" disabled={disabled} aria-pressed={selected===p.id} onClick={()=>{onSelect(p);}}><span>{p.name}{active?.id===p.id&&' – Current schedule'}</span>{presetCalendarStatus(p,calendarRun)&&<small>{presetCalendarStatus(p,calendarRun)}</small>}</button>
 <button className="pc-preset-calendar-button" disabled={disabled} aria-label={`Edit ${p.name}`} title={`Edit ${p.name}`} aria-expanded={calendarId===p.id} onClick={()=>setCalendarId(calendarId===p.id?null:p.id)}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m16 3 5 5-12 12-6 1 1-6L16 3ZM13 6l5 5"/></svg></button>
 </div>)}</div>
 {calendarId&&presets.some(p=>p.id===calendarId)&&<PlayoutPresetCalendar isCurrent={active?.id===calendarId} key={calendarId} preset={presets.find(p=>p.id===calendarId)} presets={presets} disabled={disabled} onClose={()=>setCalendarId(null)} onSave={(calendar,name)=>onCalendar(calendarId,calendar,name)} onApply={()=>onApply(presets.find(p=>p.id===calendarId))} onDelete={()=>onDelete(calendarId)}/>}
 {!presets.length&&<p>Save separate setups for Christmas Eve, Christmas Day or any show.</p>}
 {creating?<form onSubmit={async e=>{e.preventDefault();const ok=await onSave(crypto.randomUUID(),name);if(ok!==false){setCreating(false);setName('');}}}><label>New preset name<input autoFocus required maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder="Christmas Day"/></label><div className="pc-source-actions"><button disabled={disabled||!name.trim()} type="submit">Create preset</button><button type="button" onClick={()=>setCreating(false)}>Cancel</button></div><small>Saves the current Preview settings as a new preset.</small></form>:<div className="pc-source-actions"><button disabled={disabled} onClick={()=>{setName('');setCreating(true);}}>Create new preset</button></div>}
 <small>Click a name to load its settings. Use the edit icon for dates and schedule controls. Drag the handle to reorder.</small>
 </div></section>;
}
