export const countdownDays = Array.from({length:8}, (_,i) => i + 18);
export const originalCountdown = day => `/artist-artwork/countdown-dec-${day}.webp`;
export function countdownLabel(day) {
  if (day === 25) return 'Merry Christmas!';
  return `Only ${25-day} ${day === 24 ? 'sleep' : 'sleeps'} to go!`;
}
export function countdownDay(date = new Date()) {
  return date.getMonth() === 11 && countdownDays.includes(date.getDate()) ? date.getDate() : null;
}

export function countdownCandidates(paths, fallback, day, replacements) {
  if (!day || !paths.includes(fallback)) return paths;
  return [...paths.filter(path => path !== fallback), ...(replacements?.[day] ? [replacements[day]] : []),
    originalCountdown(day), fallback];
}
