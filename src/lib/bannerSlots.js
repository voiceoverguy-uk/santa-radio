export function slotWarning(slot,id,start,end) {
  if (!slot || (slot.banner.id===id && slot.start===start && slot.end===end)) return '';
  return start && end>start && start<slot.end && end>slot.start ? 'Time clash' : 'Replaces existing slot';
}

export function slotTime(slot) {
  const date = value => new Date(value+'Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  return date(slot.start)+' · '+slot.start.slice(11)+'–'+(date(slot.start)===date(slot.end)?'':date(slot.end)+' ')+slot.end.slice(11)+' GMT';
}
