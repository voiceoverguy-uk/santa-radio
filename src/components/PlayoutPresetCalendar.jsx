import {useEffect,useRef,useState} from 'react';
import {calendarInput,calendarInstant,validateCalendar} from '../lib/playoutCalendar.js';
export default function PlayoutPresetCalendar({preset,presets,onSave,onClose,onApply,onDelete,isCurrent=false,disabled}) {
 const c=preset.calendar;
 const [name,setName]=useState(preset.name);
 const [saved,setSaved]=useState(false),closeTimer=useRef(null);
 useEffect(()=>()=>clearTimeout(closeTimer.current),[]);
 const [startEdited,setStartEdited]=useState(false),[startNow,setStartNow]=useState(false);
 const initialStart=useRef(calendarInput(c?.startAt||Date.now()));
 const [start,setStart]=useState(()=>calendarInput(c?.startAt||Date.now())),[end,setEnd]=useState(calendarInput(c?.endAt)),[endAction,setEndAction]=useState(c?.endAction||'previous'),[endPresetId,setEndPresetId]=useState(c?.endPresetId||''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 let startIsPast=false;try{startIsPast=!!start&&Date.parse(calendarInstant(start))<=Date.now();}catch{}
 const [allDayEnabled,setAllDayEnabled]=useState(true);
 const allDay=allDayEnabled&&!!start&&start.endsWith('T00:00')&&end===`${start.slice(0,10)}T23:59`;
 const calendarChanged=startNow||start!==initialStart.current||end!==calendarInput(c?.endAt)||endAction!==(c?.endAction||'previous')||(endAction==='preset'&&endPresetId!==(c?.endPresetId||''));
 const dirty=name.trim()!==preset.name||calendarChanged;
 async function save(e){e.preventDefault();if(saving||saved||!dirty)return;setError('');try{
  const calendar=!calendarChanged&&(c||name.trim()!==preset.name)?undefined:validateCalendar({enabled:true,startAt:startNow||(!c?.startAt&&!startEdited)?new Date(Date.now()+10000).toISOString():c?.startAt&&start===initialStart.current?c.startAt:calendarInstant(start),endAt:end?calendarInstant(end):null,endAction,endPresetId},presets,preset.id);
  setSaving(true);const ok=await onSave(calendar,name.trim());if(ok!==false){setSaved(true);closeTimer.current=setTimeout(onClose,2000);}
 }catch(e){setError(e.message);}finally{setSaving(false);}}
 return <form className={`pc-preset-calendar${isCurrent?' is-current':''}`} onSubmit={save} aria-label={`Calendar for ${preset.name}`}>
 <h3 className="pc-preset-edit-heading"><span>Edit preset ·</span><input aria-label="Preset name" required maxLength={60} value={name} disabled={disabled||saving||saved} onChange={e=>setName(e.target.value)}/></h3><p>UK time · Europe/London. Summer time is handled automatically.</p>
 <div className="pc-source-actions"><button type="button" aria-pressed={allDay} className={allDay?'pc-preview-action':undefined} disabled={disabled||saving||saved} onClick={()=>{if(allDay){setAllDayEnabled(false);return;}setAllDayEnabled(true);const day=(start||calendarInput(Date.now())).slice(0,10);setStartNow(false);setStartEdited(true);setStart(`${day}T00:00`);setEnd(`${day}T23:59`);setError('');}}>All day</button></div>
 <div className="pc-options"><label>Start date and time<input disabled={saving||saved} type="datetime-local" required value={start} onChange={e=>{const value=e.target.value;setStartNow(false);setStartEdited(true);setStart(value);if(allDay&&value&&value.slice(0,10)!==start.slice(0,10)&&value.endsWith('T00:00'))setEnd(`${value.slice(0,10)}T23:59`);}}/></label><label>End date and time (optional)<input disabled={saving||saved} type="datetime-local" value={end} onChange={e=>{const value=e.target.value;setEnd(value);if(allDay&&value&&value.slice(0,10)!==end.slice(0,10)&&value.endsWith('T23:59')){setStartNow(false);setStartEdited(true);setStart(`${value.slice(0,10)}T00:00`);}}}/></label></div>
 {startIsPast&&!startNow&&<div className="pc-source-actions"><button type="button" disabled={disabled||saving||saved} onClick={()=>{setStart(calendarInput(Date.now()));setStartEdited(true);setStartNow(true);setAllDayEnabled(false);setError('');}}>Current date/time</button></div>}
 {(startNow||(!c?.startAt&&!startEdited))&&<small>Starts shortly after you save. Choose a different start time to schedule it for later.</small>}
 {end&&<><label>When it ends<select disabled={saving||saved} value={endAction} onChange={e=>setEndAction(e.target.value)}><option value="previous">Return to schedule for this date</option><option value="preset">Switch to another preset</option><option value="stop">Stop scheduled graphics</option></select></label>{endAction==='preset'&&<label>Preset to switch to<select disabled={saving||saved} required value={endPresetId} onChange={e=>setEndPresetId(e.target.value)}><option value="">Choose a preset</option>{presets.filter(p=>p.id!==preset.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}</>}
 {!end&&<small>With no end time, this preset continues until you switch it manually. Add an end time before scheduling another preset after it.</small>}
 {dirty&&<small>Unsaved changes. Save changes to apply; closing this editor discards them.</small>}
 {error&&<p role="alert">{error}</p>}
 <div className="pc-source-actions">{(dirty||saved)&&<button className="pc-preview-action" disabled={disabled||saving||saved} type="submit"><span role="status">{saved?'Saved':saving?'Saving…':'Save changes'}</span></button>}<button type="button" onClick={onClose}>Cancel</button></div>
 <div className="pc-source-actions pc-preset-editor-actions"><button type="button" className="pc-preset-push" title={isCurrent?'Already the current schedule':'Activate this preset now'} disabled={isCurrent||disabled||saving||saved} onClick={async()=>{setSaving(true);try{const ok=await onApply();if(ok!==false)onClose();}catch(e){setError(e.message);}finally{setSaving(false);}}}>{isCurrent?'Current schedule':'Push to schedule'}</button><button type="button" disabled={disabled||saving||saved} onClick={async()=>{if(!window.confirm(`Delete preset “${preset.name}”? The current output will keep running.`))return;setSaving(true);try{const ok=await onDelete();if(ok!==false)onClose();}catch(e){setError(e.message);}finally{setSaving(false);}}}>Delete preset</button></div>
 <small>Push to schedule activates this preset now. Save changes stores the name and dates for automatic switching.</small>
 <small>The broadcast output must be running. The control panel can be closed. Starts on the next output check (about two seconds); YouTube adds its normal delay. Preset frequencies begin at activation. Stopping scheduled graphics keeps continuous layers such as the ticker.</small>
 </form>;
}
function shortCalendarDate(value){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',month:'short',day:'numeric'}).formatToParts(new Date(value));
 const day=Number(parts.find(p=>p.type==='day').value),month=parts.find(p=>p.type==='month').value;
 const suffix=day%100>=11&&day%100<=13?'th':({1:'st',2:'nd',3:'rd'}[day%10]||'th');
 return `${month} ${day}${suffix}`;
}
export function presetCalendarStatus(preset,run,now=Date.now()){
 const c=preset.calendar;
 if(!c?.enabled)return c?'Calendar disabled':'';
 const start=shortCalendarDate(c.startAt),end=c.endAt?shortCalendarDate(c.endAt):null;
 const sameDay=c.endAt&&calendarInput(c.startAt).slice(0,10)===calendarInput(c.endAt).slice(0,10);
 const allDay=c.endAt&&calendarInput(c.startAt).endsWith('T00:00')&&calendarInput(c.endAt).endsWith('T23:59');
 const dates=(end?(sameDay?start:`${start} – ${end}`):`${start} onwards`)+(allDay?' – All Day':'');
 if(run?.id===preset.id)return `${dates} · Active`;
 if(c.endAt&&Date.parse(c.endAt)<=now)return `${dates} · Completed`;
 if(Date.parse(c.startAt)<=now)return `${dates} · Start time passed`;
 return dates;
}
