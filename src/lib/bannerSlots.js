export function slotWarning(slot,id,start,end) {
  if(!slot || !start || !(end>start) || start>=slot.end || end<=slot.start)return '';
  return slot.banner.id===id && slot.start===start && slot.end===end ? 'Already scheduled' : 'Time clash';
}

export function slotTime(slot) {
  const date = value => new Date(value+'Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  return date(slot.start)+' · '+slot.start.slice(11)+' – '+(date(slot.start)===date(slot.end)?'':date(slot.end)+' ')+slot.end.slice(11)+' GMT';
}

// GMT minute strings sort chronologically. Adjacent bookings share a boundary.
export function freeSlots(bookings,start,end,now=Date.now()) {
  const result=[];
  let cursor=start;
  for(const slot of [...bookings].sort((a,b)=>a.start.localeCompare(b.start))){
    if(slot.start>=end)break;
    if(slot.end<=cursor)continue;
    if(cursor<slot.start)result.push({start:cursor,end:slot.start});
    cursor=slot.end;
  }
  if(cursor<end)result.push({start:cursor,end});
  return result.filter(slot=>Date.parse(slot.end+'Z')>now);
}

// Only shorten a touching neighbour. Never erase a booking or move an unrelated slot.
export function trimNeighbour(slot,original,start,end,now=Date.now()){
  if(!original || start>=original.end || end<=original.start || end<=start)return null;
  if(slot.end===original.start && slot.start<start && start<slot.end && Date.parse(start+'Z')>now)
    return {...slot,end:start};
  if(slot.start===original.end && slot.start<end && end<slot.end && Date.parse(slot.start+'Z')>now)
    return {...slot,start:end};
  return null;
}
