// Shared website-only stage settings. The fixed 290-stop Christmas Eve schedule
// is deliberately separate and cannot be edited from the dashboard.
export interface TrackerStageSettings {
  researchMonth: number;
  researchDay: number;
  preparationDay: number;
  newYearStartHour: number;
  newYearEndHour: number;
}
export const DEFAULT_TRACKER_STAGES: TrackerStageSettings = Object.freeze({
  researchMonth: 11, researchDay: 10, preparationDay: 23,
  newYearStartHour: 18, newYearEndHour: 3,
});
let active: TrackerStageSettings = { ...DEFAULT_TRACKER_STAGES };
let pending: Promise<TrackerStageSettings> | null = null;

export function readTrackerStages(): TrackerStageSettings { return active; }
export function applyTrackerStages(candidate: unknown): TrackerStageSettings {
  const input = candidate as Partial<TrackerStageSettings> | null;
  if (!input) return active;
  const next = Object.fromEntries(Object.keys(DEFAULT_TRACKER_STAGES).map(key =>
    [key, input[key as keyof TrackerStageSettings]])) as unknown as TrackerStageSettings;
  if (!Object.values(next).every(Number.isInteger) ||
    next.researchMonth !== 11 || next.researchDay < 1 || next.researchDay > 30 ||
    next.preparationDay < 1 || next.preparationDay > 23 ||
    next.newYearStartHour < 12 || next.newYearStartHour > 23 ||
    next.newYearEndHour < 1 || next.newYearEndHour > 6) return active;
  active = next;
  return active;
}
export function loadTrackerStages(): Promise<TrackerStageSettings> {
  return pending ||= fetch('/api/message-statistics?view=tracker-schedule', {cache:'no-store'})
    .then(response => { if (!response.ok) throw new Error('Schedule unavailable'); return response.json(); })
    .then(result => applyTrackerStages(result.settings))
    .catch(() => active)
    .finally(() => { pending = null; });
}
