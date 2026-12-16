export const SCHEDULE_DRAFT_IDLE_MS = 15 * 60 * 1000;
export function scheduleDraftProtected(lastEdit, now) {
  return Number.isFinite(lastEdit) && now - lastEdit < SCHEDULE_DRAFT_IDLE_MS;
}
// Only schedule choices expire. Artwork and placement already saved to Program stay intact.
export function refreshScheduleChoices(draft, program, lastEdit, now) {
  if (scheduleDraftProtected(lastEdit, now)) return draft;
  const next = {...draft, intervalSeconds: program.intervalSeconds,
    selectedId: program.selectedId, enabledIds: program.enabledIds};
  return JSON.stringify(next) === JSON.stringify(draft) ? draft : next;
}
