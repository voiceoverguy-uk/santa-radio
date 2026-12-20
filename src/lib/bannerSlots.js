export function slotWarning(slot,id,start,end) {
  if(!slot || !start || !(end>start) || start>=slot.end || end<=slot.start)return '';
  return slot.banner.id===id && slot.start===start && slot.end===end ? 'Already scheduled' : 'Time clash';
}

export function slotTime(slot) {
  const date = value => new Date(value+'Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  return date(slot.start)+' · '+slot.start.slice(11)+' – '+(date(slot.start)===date(slot.end)?'':date(slot.end)+' ')+slot.end.slice(11)+' GMT';
}
