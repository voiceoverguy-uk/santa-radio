export const PRESET_TIMEZONE = 'Europe/London';
const formatter = new Intl.DateTimeFormat('en-GB', {timeZone:PRESET_TIMEZONE, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function calendarInput(instant) {
 if(!instant)return '';
 const parts=Object.fromEntries(formatter.formatToParts(new Date(instant)).map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function calendarInstant(local) {
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))throw Error('Choose a start date and time.');
 const guess=Date.parse(local+'Z'),matches=[];
 for(const offset of [0,3600000]){const candidate=guess-offset;if(Number.isFinite(candidate)&&calendarInput(candidate)===local)matches.push(candidate);}
 if(matches.length!==1)throw Error(matches.length?'This UK time occurs twice when the clocks change. Choose a time outside that hour.':'This UK time does not exist. Check the date or choose a time outside the clock change.');
 return new Date(matches[0]).toISOString();
}
export function calendarLabel(instant) {
 return instant?new Intl.DateTimeFormat('en-GB',{timeZone:PRESET_TIMEZONE,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(new Date(instant)):'';
}
export function validateCalendar(value,presets,id,now=Date.now()) {
 if(!value||typeof value.enabled!=='boolean')throw Error('Choose whether the calendar is enabled.');
 if(!value.enabled)return {enabled:false,timeZone:PRESET_TIMEZONE};
 const start=Date.parse(value.startAt),end=value.endAt?Date.parse(value.endAt):Infinity;
 const savedStart=presets.find(p=>p.id===id)?.calendar?.startAt;
 if(!Number.isFinite(start)||(start<=now&&start!==Date.parse(savedStart)))throw Error('Choose a start date and time in the future.');
 if(value.endAt&&(!Number.isFinite(end)||end<=start))throw Error('End must be after the start date and time.');
 if(!['previous','preset','stop'].includes(value.endAction))throw Error('Choose what happens when the schedule ends.');
 if(value.endAction==='preset'&&(!value.endPresetId||value.endPresetId===id||!presets.some(p=>p.id===value.endPresetId)))throw Error('Choose another saved preset for the end of this schedule.');
 for(const p of presets){const c=p.calendar;if(p.id===id||!c?.enabled)continue;
  const otherStart=Date.parse(c.startAt),otherEnd=c.endAt?Date.parse(c.endAt):Infinity;
  const nested=(start>=otherStart&&end<=otherEnd)||(otherStart>=start&&otherEnd<=end);
  if(start<otherEnd&&end>otherStart&&(!nested||(start===otherStart&&end===otherEnd)))throw Error(`These dates overlap with “${p.name}”. An override must fit completely inside the longer schedule.`);
 }
 return {enabled:true,startAt:new Date(start).toISOString(),endAt:value.endAt?new Date(end).toISOString():null,endAction:value.endAction,endPresetId:value.endAction==='preset'?value.endPresetId:null,timeZone:PRESET_TIMEZONE};
}
