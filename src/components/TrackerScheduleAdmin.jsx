import { useEffect, useState } from 'react';
import { getPostcardSeason } from '../tracker/lib/postcardSeason';
import { getCumulativeRestActivities } from '../tracker/lib/seasonalStats';
import { getSantaStops } from '../tracker/data/santaRouteStops';
import { DEFAULT_TRACKER_STAGES, applyTrackerStages } from '../tracker/lib/trackerStageSettings';

const ukFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const utcTime = (year, month, day, hour = 0, minute = 0) =>
  new Date(Date.UTC(year, month - 1, day, hour, minute));

const stageInfo = {
  holiday: ['Holiday adventures', '2026-11-10'],
  planning: ['Route research', '2026-12-23'],
  workshop: ['Final preparations', '2026-12-24'],
  delivery: ['Christmas deliveries', '2026-12-25'],
  rest: ['Back at the grotto', '2026-12-31'],
  party: ['New Year celebrations', '2027-01-01'],
  recovery: ['New Year recovery', '2027-01-02'],
};
const pad = n => String(n).padStart(2, '0');
function localToUtc(year, month, day, hour = 0) {
  // Browser-local phase boundaries are intentionally the same ones used
  // for New Year celebrations in the public tracker.
  return new Date(year, month - 1, day, hour);
}
function nextStageBoundary(now, phase, settings) {
  const y = now.getUTCFullYear();
  const localYear = now.getFullYear();
  if (phase === 'holiday') {
    // Jan–Nov off-season; after New Year recovery, the next research starts in November.
    return utcTime(y, 11, settings.researchDay);
  }
  if (phase === 'planning') return utcTime(y, 12, settings.preparationDay);
  if (phase === 'workshop') return utcTime(y, 12, 24, 10);
  if (phase === 'delivery') return utcTime(y, 12, 25, 11, 20);
  if (phase === 'rest') return localToUtc(localYear, 12, 31, settings.newYearStartHour);
  if (phase === 'party') return localToUtc(localYear + 1, 1, 1, settings.newYearEndHour);
  return localToUtc(localYear, 1, 2, 0);
}
function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const secs = seconds % 60;
  return `${days ? `${days}d ` : ''}${pad(hours)}h ${pad(minutes)}m ${pad(secs)}s`;
}

export default function TrackerScheduleAdmin({ownerToken}) {
  const [settings,setSettings]=useState({...DEFAULT_TRACKER_STAGES});
  const [draft,setDraft]=useState({...DEFAULT_TRACKER_STAGES});
  const [revision,setRevision]=useState(0);
  const [storageReady,setStorageReady]=useState(false);
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [failure,setFailure]=useState('');
  async function loadSchedule() {
    setBusy(true);setFailure('');
    try {
      const response=await fetch('/api/message-statistics?view=tracker-schedule',{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw new Error('Could not load tracker schedule.');
      const result=await response.json();
      const next={...DEFAULT_TRACKER_STAGES,...result.settings};
      setSettings(next);setDraft(next);setRevision(result.revision||0);
      setStorageReady(!result.unconfigured);
      applyTrackerStages(next);
    }catch(error){setFailure(error.message);}finally{setBusy(false);}
  }
  useEffect(()=>{void loadSchedule();},[]);
  async function saveSchedule(event) {
    event.preventDefault();if(!storageReady||!ownerToken)return;
    setBusy(true);setFailure('');setMessage('');
    try {
      const response=await fetch('/api/message-statistics?view=tracker-schedule',{
        method:'PATCH',
        headers:{Authorization:`Bearer studio-owner.${ownerToken}`,'Content-Type':'application/json'},
        body:JSON.stringify({settings:draft,revision}),cache:'no-store',signal:AbortSignal.timeout(15000)
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Could not save schedule.');
      const next={...DEFAULT_TRACKER_STAGES,...result.settings};
      setSettings(next);setDraft(next);setRevision(result.revision);setEditing(false);
      applyTrackerStages(next);
      setMessage('Saved. The website will use these dates when visitors open or refresh the tracker.');
    }catch(error){setFailure(error.message);}finally{setBusy(false);}
  }
  const [year, setYear] = useState(() => new Date().getUTCFullYear());
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const currentStage = getPostcardSeason(now);
  const boundary = nextStageBoundary(now, currentStage, settings);
  const nextStage = currentStage === 'holiday' ? 'Route research'
    : currentStage === 'planning' ? 'Final preparations'
    : currentStage === 'workshop' ? 'Christmas deliveries'
    : currentStage === 'delivery' ? 'Back at the grotto'
    : currentStage === 'rest' ? 'New Year celebrations'
    : currentStage === 'party' ? 'New Year recovery' : 'Holiday adventures';

  const plannedStopCount = getSantaStops(year).length;
  const end = utcTime(year, 12, 25, 11, 20);
  const stages = [
    ['Holiday adventures', `2 Jan – ${settings.researchDay-1} Nov`, 'Off-season trips. Christmas in July is included.'],
    ['Route research', `${settings.researchDay} Nov – ${settings.preparationDay-1} Dec`, 'Random research destinations; December may include a return to the North Pole.'],
    ['Final preparations', `${settings.preparationDay} Dec – 24 Dec, 10:00 UTC`, 'The sleigh is prepared at the North Pole.'],
    ['Christmas deliveries', '24 Dec, 10:00 – 25 Dec, 11:20 UTC', `Fixed annual window — ${plannedStopCount} estimated destinations.`],
    ['Back at the grotto', `25 Dec, 11:20 UTC – 31 Dec, ${pad(settings.newYearStartHour)}:00 local`, 'Resting activities continue to accumulate globally from the fixed completion time.'],
    ['New Year celebrations', `31 Dec, ${pad(settings.newYearStartHour)}:00 – 1 Jan, ${pad(settings.newYearEndHour)}:00 local`, 'Changes according to the visitor’s local device timezone.'],
    ['New Year recovery', `1 Jan, ${pad(settings.newYearEndHour)}:00 – end of day local`, 'Recovering before the next off-season begins on 2 January.'],
  ];
  const examples = [
    ['Journey complete', end],
    ['Christmas Day, 17:00 UK', utcTime(year, 12, 25, 17)],
    ['Boxing Day, 09:00 UK', utcTime(year, 12, 26, 9)],
    ['New Year’s Eve, 17:00 UK', utcTime(year, 12, 31, 17)],
  ];
  return <section className="dashboard-themed dashboard-themed--elf" aria-labelledby="tracker-calendar-heading">
    <header className="dashboard-themed__header">
      <p>SANTA TRACKER OPERATIONS</p>
      <h2 id="tracker-calendar-heading">Annual stage calendar</h2>
    </header>
    <p>This calendar reflects the actual seasonal logic. Christmas delivery times and the delivery route is permanently locked. New Year celebrations use the viewer’s local clock.</p>
    <div role="status" aria-live="off" style={{padding:'18px',border:'1px solid #c59e4d',borderRadius:14,background:'#0d2d24',color:'#fff9e7',margin:'16px 0 24px'}}>
      <div style={{fontSize:12,textTransform:'uppercase',letterSpacing:'0.1em',color:'#e6ce86'}}>Current tracker stage</div>
      <h3 style={{margin:'8px 0',color:'#fff9e7'}}>{stageInfo[currentStage]?.[0] || 'Santa Tracker'}</h3>
      <p style={{margin:'0 0 10px'}}>Next: <strong>{nextStage}</strong> · {ukFormat.format(boundary)} UK time</p>
      <strong style={{fontVariantNumeric:'tabular-nums'}}>Changes in {formatCountdown(boundary.getTime() - now.getTime())}</strong>
      <p style={{fontSize:12,opacity:.8,margin:'10px 0 0'}}>The live stage follows the tracker clock. New Year transitions are local to each viewer, so the precise UK countdown may differ elsewhere.</p>
    </div>
    <label style={{display:'inline-flex',alignItems:'center',gap:12,marginBottom:16}}>Christmas year
      <select value={year} onChange={event=>setYear(Number(event.target.value))}>
        {Array.from({length:7},(_,i)=>new Date().getUTCFullYear()-1+i).map(y=><option key={y} value={y}>{y}</option>)}
      </select>
    </label>
    {year >= 2027 && <p>
      <strong>Christmas 2027 route ready:</strong> {plannedStopCount} stops, including 60 new destinations and their city-specific postcards.
      {' '}<a href="/santa-tracker/preview?year=2027" target="_blank" rel="noopener noreferrer">Open protected 2027 journey preview ↗</a>.
      The public 2026 delivery history remains unchanged.
    </p>}
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th scope="col">Stage</th><th scope="col">When</th><th scope="col">What happens</th></tr></thead>
        <tbody>{stages.map(([name,when,description])=><tr key={name}><th scope="row">{name === 'Christmas deliveries' ? <>🔒 {name}<small style={{display:'block'}}>Locked · {plannedStopCount} stops for {year}</small></> : name}</th><td>{when}</td><td>{description}</td></tr>)}</tbody>
      </table>
    </div>
    <h3>Post-Christmas activity projections</h3>
    <p>These are <strong>fictional Santa story counters</strong>, not actual messages received, viewing analytics or activity by website visitors. They start at the fixed Christmas Day completion time and increase with elapsed UTC time, including overnight. They do not reset when somebody opens the page or at midnight.</p>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th scope="col">UK checkpoint</th><th scope="col">Thank-you cards</th><th scope="col">Specials</th><th scope="col">Cocoa</th><th scope="col">Naps</th><th scope="col">Biscuits</th></tr></thead>
        <tbody>{examples.map(([label,time])=>{const c=getCumulativeRestActivities(time);return <tr key={label}><th scope="row">{label}<small style={{display:'block'}}>{ukFormat.format(time)}</small></th><td>{c.thanks.toLocaleString('en-GB')}</td><td>{c.specials}</td><td>{c.cocoa}</td><td>{c.naps}</td><td>{c.biscuits}</td></tr>})}</tbody>
      </table>
    </div>
    <p>Annual fixed delivery start: <strong>24 December at 10:00 UTC</strong>. Estimated finish: <strong>25 December at 11:20 UTC</strong>. Both are locked in code and cannot be accidentally altered.</p>
    <section style={{border:'1px solid #b89350',borderRadius:12,padding:16,margin:'20px 0'}}>
      <h3>Seasonal schedule settings</h3>
      <p>Only non-delivery dates can be changed. The Christmas delivery window and annual itinerary are locked. Changes are global and apply annually to the website; app builds may need a corresponding update.</p>
      {failure&&<p role="alert">{failure}</p>}{message&&<p role="status">{message}</p>}
      {!storageReady&&<p>Editing is unavailable until the tracker-stage-settings database table has been installed. No changes can be saved yet.</p>}
      {!editing ? <button type="button" disabled={busy||!storageReady||!ownerToken} onClick={()=>{setDraft({...settings});setEditing(true);}}>Edit unlocked stages</button> :
        <form onSubmit={saveSchedule}>
          {[
            ['researchDay','Route research starts · November',1,30],
            ['preparationDay','Final preparations start · December',1,23],
            ['newYearStartHour','New Year celebration starts · 31 December (local hour)',12,23],
            ['newYearEndHour','New Year celebration ends · 1 January (local hour)',1,6],
          ].map(([key,label,min,max])=><label key={key} style={{display:'block',margin:'10px 0'}}>{label}
            <input type="number" min={min} max={max} value={draft[key]} disabled={busy}
              onChange={event=>setDraft(old=>({...old,[key]:Number(event.target.value)}))}
              style={{display:'block',width:110,padding:6}} required/>
          </label>)}
          <p>🔒 Christmas deliveries: 24 December 10:00 UTC → 25 December 11:20 UTC. Uneditable.</p>
          <button disabled={busy||!storageReady}>Save seasonal settings</button>{' '}
          <button type="button" disabled={busy} onClick={()=>{setEditing(false);setDraft({...settings});setFailure('');}}>Cancel</button>
        </form>}
    </section>
    <p><a href="/santa-tracker" target="_blank" rel="noopener noreferrer">Open the public Santa Tracker ↗</a></p>
  </section>;
}
