export const defaults = {mode:'auto', paid:'12-16T00:00', focus:'12-19T00:00', end:'12-25T21:00'};
export const layouts = {auto:'Automatic', free:'Free message', paid:'Paid with radio', focus:'Paid search first'};
export const scheduleFields = {paid:'Paid with radio starts', focus:'Search first starts', end:'Return to free'};
export const settingsURL = '/api/message-statistics?view=homepage-messages';

export function validSchedule(s) {
  if (!s || !Object.hasOwn(layouts,s.mode) || typeof s.mode !== 'string') return false;
  return Object.keys(scheduleFields).every(key => {
    const value=s[key];
    if (typeof value !== 'string' || !/^\d\d-\d\dT\d\d:\d\d$/.test(value)) return false;
    const date=new Date('2025-'+value+':00Z');
    return Number.isFinite(+date) && date.toISOString().slice(5,16)===value;
  }) && s.paid <= s.focus && s.focus < s.end;
}

const uk = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function layoutAt(s,now=Date.now()) {
  if (s.mode!=='auto') return s.mode;
  const {month,day,hour,minute}=Object.fromEntries(uk.formatToParts(now).map(p=>[p.type,p.value]));
  const time=month+'-'+day+'T'+hour+':'+minute;
  if (time<s.paid || time>=s.end) return 'free';
  return time>=s.focus ? 'focus' : 'paid';
}
