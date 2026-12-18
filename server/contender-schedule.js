import {defaultSchedule, SEASON_2026, SEASON_2027} from '../src/lib/contenderPlayback.js';

export async function season(db) {
  const row=(await db.query('SELECT settings FROM christmas_contenders_settings WHERE competition=$1',[SEASON_2027])).rows[0];
  const schedule={...defaultSchedule};
  for(const key of Object.keys(schedule)) if(row?.settings && key in row.settings) schedule[key]=row.settings[key];
  const competitionId=Date.now()>=Date.parse(schedule.launchAt)?SEASON_2027:SEASON_2026;
  return {competitionId,schedule};
}

export async function saveSchedule(db,input,previous){
  const invalid=()=>{throw Object.assign(new Error('Check the start and closing dates and refresh if another editor changed the schedule.'),{status:400});};
  if(!previous || Object.keys(defaultSchedule).some(k=>!(k in Object(previous))))invalid();
  const next={};
  for(const key of ['winnersAt','launchAt','opensAt','submissionCutoff','closesAt']){
    const v=input?.[key];
    if(v===null && ['submissionCutoff','closesAt'].includes(key)){next[key]=null;continue;}
    if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v) invalid();
    next[key]=v;
  }
  if(next.opensAt<next.launchAt || (next.closesAt && next.closesAt<=next.opensAt) ||
    (next.submissionCutoff && next.submissionCutoff<=next.launchAt) ||
    typeof input.submissionsPaused!=='boolean'||!['scheduled','closed'].includes(input.availability)) invalid();
  next.submissionsPaused=input.submissionsPaused;
  next.availability=input.availability;
  const result=await db.query(`UPDATE christmas_contenders_settings SET settings=settings || $2::jsonb
    WHERE competition=$1 AND ($3::jsonb || settings) @> $4::jsonb RETURNING competition`,
    [SEASON_2027,JSON.stringify(next),JSON.stringify(defaultSchedule),JSON.stringify(previous)]);
  if(!result.rows.length) invalid();
  return season(db);
}
