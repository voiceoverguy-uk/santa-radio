// Public clients still request 1 or 2; the website selects its seasonal ending.
const ukCalendar = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', month: '2-digit', day: '2-digit',
});

export const seasonalFreeEndings = {
  'dec-late': 'dec-18th-24th-outro.mp3',
  'christmas-eve': 'dec-24th.mp3',
};

export function resolveFreeEnding(requested, date = new Date()) {
  if (requested !== 1 && requested !== 2) throw new RangeError('Invalid Santa outro.');
  const parts = Object.fromEntries(ukCalendar.formatToParts(date).map(({type, value}) => [type, value]));
  const month = Number(parts.month), day = Number(parts.day);
  if (month === 11) return 'nov';
  if (month === 12 && day >= 18 && day <= 23) return 'dec-late';
  if (month === 12 && day === 24) return 'christmas-eve';
  return requested;
}

// Preserve the native app's existing November override and two ordinary endings.
export function resolveMobileFreeEnding(requested, date = new Date()) {
  if (requested !== 1 && requested !== 2) throw new RangeError('Invalid Santa outro.');
  return ukCalendar.formatToParts(date).find(part => part.type === 'month').value === '11' ? 'nov' : requested;
}
