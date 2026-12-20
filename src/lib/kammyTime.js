export const start = Date.parse('2026-12-24T12:00Z');
export const end = Date.parse('2026-12-24T14:00Z');

export function showTime(now) {
  if (now >= end) return 'Christmas Eve 2026';
  if (now >= start) return 'On air now · Until 2pm GMT';
  const show = new Date(start);
  const day = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = (day(show) - day(new Date(now))) / 86400000;
  const when = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' :
    show.getDate() === 24 ? 'Christmas Eve · 24 December' : '25 December';
  if (!show.getTimezoneOffset()) return when + (days === 0 ? ' at midday GMT' : ' at 12pm GMT');
  const local = show.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true});
  return when + ' at ' + local + ' your time · 24 Dec, 12pm GMT';
}
