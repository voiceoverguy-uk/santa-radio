// November promotion boundaries are in UK time (GMT).
export const BLACK_FRIDAY_START = Date.parse('2026-11-26T09:00:00Z');
export const BLACK_FRIDAY_END = Date.parse('2026-12-01T00:00:00Z');

export function isBlackFridayFinalHours(now) {
  return now >= BLACK_FRIDAY_END - 6 * 3600000 && now < BLACK_FRIDAY_END;
}
