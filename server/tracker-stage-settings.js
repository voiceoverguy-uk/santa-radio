import { databasePool } from './name-request-store.js';

const lockedRoute = () => ({deliveryStart:'12-24T10:00:00Z',deliveryEnd:'12-25T11:20:00Z',routeStops:new Date().getUTCFullYear() >= 2027 ? 350 : 290});
export const TRACKER_STAGE_DEFAULTS = Object.freeze({
  researchMonth: 11, researchDay: 10,
  preparationDay: 23,
  newYearStartHour: 18, newYearEndHour: 3,
});
export function validateTrackerStageSettings(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Invalid schedule.'), {status:400});
  const values = Object.fromEntries(Object.keys(TRACKER_STAGE_DEFAULTS).map(key => [key, body[key]]));
  if (!Object.values(values).every(Number.isInteger)
    || values.researchMonth !== 11 || values.researchDay < 1 || values.researchDay > 30
    || values.preparationDay < 1 || values.preparationDay > 23
    || values.newYearStartHour < 12 || values.newYearStartHour > 23
    || values.newYearEndHour < 1 || values.newYearEndHour > 6)
    throw Object.assign(new Error('Choose valid November research, December preparation and New Year hours. Deliveries remain locked.'), {status:400});
  return values;
}
export async function trackerStageSettings(body, pool=databasePool()) {
  if (!body) {
    const {rows}=await pool.query('SELECT settings,revision,updated_at AS "updatedAt" FROM santa_tracker_stage_settings WHERE singleton');
    const entry=rows[0] || {settings:{},revision:0};
    return {settings:{...TRACKER_STAGE_DEFAULTS,...entry.settings},revision:Number(entry.revision),updatedAt:entry.updatedAt??null,locked:lockedRoute()};
  }
  const values=validateTrackerStageSettings(body.settings);
  const expected=body.revision;
  if (!Number.isSafeInteger(expected)||expected<0) throw Object.assign(new Error('Refresh the schedule before saving.'),{status:400});
  const {rows}=await pool.query(
    'UPDATE santa_tracker_stage_settings SET settings=$1::jsonb,revision=revision+1,updated_at=now() WHERE singleton AND revision=$2 RETURNING settings,revision,updated_at AS "updatedAt"',
    [JSON.stringify(values),expected]
  );
  if (!rows.length) throw Object.assign(new Error('The schedule was changed elsewhere. Refresh and review before saving.'),{status:409});
  return {settings:rows[0].settings,revision:Number(rows[0].revision),updatedAt:rows[0].updatedAt,locked:lockedRoute()};
}
