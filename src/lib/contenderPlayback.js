// Both dates fall in British Summer Time. Cut over at midnight in London.
export const WINNERS_ONLY_AT = Date.parse('2027-07-30T00:00:00+01:00');
export const SEASON_2027_AT = Date.parse('2027-10-01T00:00:00+01:00');
export const SEASON_2026 = 'christmas-contenders-2026';
export const SEASON_2027 = 'christmas-contenders-2027';

export function votingPaused(s,now=Date.now()){
  return s.availability==='closed' && (!s.closesAt || now<Date.parse(s.closesAt));
}

export function resultsPlayable(entry, now=Date.now(), competition=SEASON_2026, s=defaultSchedule) {
  if (competition !== SEASON_2026) return entry.winner === true;
  if (now >= Date.parse(s.launchAt)) return false;
  if (now >= Date.parse(s.winnersAt)) return entry.winner === true;
  return Number.isInteger(entry.total) && entry.total >= 2;
}

export const defaultSchedule = {
  winnersAt:new Date(WINNERS_ONLY_AT).toISOString(),
  launchAt:new Date(SEASON_2027_AT).toISOString(),
  opensAt:new Date(SEASON_2027_AT).toISOString(),
  submissionCutoff:null, closesAt:null, submissionsPaused:false, availability:'scheduled',
};
export function acceptingSongs(s,now=Date.now()){
  return now>=Date.parse(s.launchAt) && !s.submissionsPaused && (!s.submissionCutoff || now<Date.parse(s.submissionCutoff));
}
