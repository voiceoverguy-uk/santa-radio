import {changePlayout,effectivePlayout} from './overlayPlayout.js';
import {timedLayers} from '../../public/overlay-playout-settings.js';

// Called under the database row lock by every broadcast-output poll.
// Persisted occurrence markers prevent multiple output clients replaying a start.
export function advancePresetCalendar(state,now=Date.now()) {
 let next=state;
 const run=state.calendarRun;
 const eligible=(state.presets||[]).filter(p=>p.calendar?.enabled&&Date.parse(p.calendar.startAt)<=now&&(!p.calendar.endAt||Date.parse(p.calendar.endAt)>now)).sort((a,b)=>{
  const length=p=>p.calendar.endAt?Date.parse(p.calendar.endAt)-Date.parse(p.calendar.startAt):Infinity;
  return length(a)-length(b)||Date.parse(b.calendar.startAt)-Date.parse(a.calendar.startAt);
 });
 let resume=null;
 if(run?.endAt&&now>=Date.parse(run.endAt)){
  next=structuredClone(next);delete next.calendarRun;
  if(run.endAction==='previous'){
   resume=eligible[0]||null;
   if(!resume){
   const previous=run.previous;
   const saved={id:'calendar-restore',name:previous.activePreset?.name||'Previous schedule',scene:previous.scene,queue:previous.queue,bannerIntervalSeconds:previous.bannerIntervalSeconds};
   next=changePlayout({...next,presets:[...(next.presets||[]),saved]},{action:'preset-apply',id:saved.id},now);
   next.presets=next.presets.filter(p=>p.id!==saved.id);next.activePreset=previous.activePreset;
   }
  }else if(run.endAction==='preset'&&next.presets?.some(p=>p.id===run.endPresetId)){
   next=changePlayout(next,{action:'preset-apply',id:run.endPresetId},now);
  }else{
   for(const key of timedLayers)next.scene.layers[key]=false;
   next.scene.banner.visible=false;if(next.scene.picture)next.scene.picture.visible=false;
   next.bannerSchedule=null;next.startedAt=null;delete next.runtime;
   if(next.activePreset)next.activePreset.modified=true;
  }
 }
 const due=(next.presets||[]).filter(p=>p.calendar?.enabled&&Date.parse(p.calendar.startAt)<=now&&next.calendarHistory?.[p.id]!==p.calendar.startAt);
 if(due.length){
  if(next===state)next=structuredClone(next);
  next.calendarHistory={...next.calendarHistory};
  for(const preset of due)next.calendarHistory[preset.id]=preset.calendar.startAt;
 }
 // Only the most specific window starts, including after a disconnected output returns.
 const candidate=resume||(eligible[0]&&due.some(p=>p.id===eligible[0].id)?eligible[0]:null);
 if(candidate&&next.calendarRun?.id!==candidate.id){
  const c=candidate.calendar;
  // Preserve the original fallback through nested overrides, not an expired parent.
  const previous=run?.previous||{scene:structuredClone(effectivePlayout(next,now).scene),queue:structuredClone(next.queue||[]),bannerIntervalSeconds:next.bannerSchedule?.intervalSeconds||0,activePreset:next.activePreset?{...next.activePreset}:null};
  next=changePlayout(next,{action:'preset-apply',id:candidate.id},now);
  next.calendarRun={id:candidate.id,startAt:c.startAt,endAt:c.endAt,endAction:c.endAction,endPresetId:c.endPresetId,previous};
 }
 return next;
}
