import { useEffect, useState } from 'react';
import { getPostcardSeason } from '../tracker/lib/postcardSeason';
import { getCumulativeRestActivities } from '../tracker/lib/seasonalStats';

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
function nextStageBoundary(now, phase) {
  const y = now.getUTCFullYear();
  const localYear = now.getFullYear();
  if (phase === 'holiday') {
    // Jan–Nov off-season; after New Year recovery, the next research starts in November.
    return utcTime(y, 11, 10);
  }
  if (phase === 'planning') return utcTime(y, 12, 23);
  if (phase === 'workshop') return utcTime(y, 12, 24, 10);
  if (phase === 'delivery') return utcTime(y, 12, 25, 11, 20);
  if (phase === 'rest') return localToUtc(localYear, 12, 31, 18);
  if (phase === 'party') return localToUtc(localYear + 1, 1, 1, 3);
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

export default function TrackerScheduleAdmin() {
  const [year, setYear] = useState(() => new Date().getUTCFullYear());
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const currentStage = getPostcardSeason(now);
  const boundary = nextStageBoundary(now, currentStage);
  const nextStage = currentStage === 'holiday' ? 'Route research'
    : currentStage === 'planning' ? 'Final preparations'
    : currentStage === 'workshop' ? 'Christmas deliveries'
    : currentStage === 'delivery' ? 'Back at the grotto'
    : currentStage === 'rest' ? 'New Year celebrations'
    : currentStage === 'party' ? 'New Year recovery' : 'Holiday adventures';

  const end = utcTime(year, 12, 25, 11, 20);
  const stages = [
    ['Holiday adventures', '2 Jan – 9 Nov', 'Off-season trips. Christmas in July is included.'],
    ['Route research', '10 Nov – 22 Dec', 'Random research destinations; December may include a return to the North Pole.'],
    ['Final preparations', '23 Dec – 24 Dec, 10:00 UTC', 'The sleigh is prepared at the North Pole.'],
    ['Christmas deliveries', '24 Dec, 10:00 – 25 Dec, 11:20 UTC', 'Fixed annual window — 290 estimated destinations.'],
    ['Back at the grotto', '25 Dec, 11:20 UTC – 31 Dec, 18:00 local', 'Resting activities continue to accumulate globally from the fixed completion time.'],
    ['New Year celebrations', '31 Dec, 18:00 – 1 Jan, 03:00 local', 'Changes according to the visitor’s local device timezone.'],
    ['New Year recovery', '1 Jan, 03:00 – end of day local', 'Recovering before the next off-season begins on 2 January.'],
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
    <p>This calendar reflects the actual seasonal logic. Christmas delivery times and the 290-stop route are permanently locked. New Year celebrations use the viewer’s local clock.</p>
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
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th scope="col">Stage</th><th scope="col">When</th><th scope="col">What happens</th></tr></thead>
        <tbody>{stages.map(([name,when,description])=><tr key={name}><th scope="row">{name === 'Christmas deliveries' ? <>🔒 {name}<small style={{display:'block'}}>Locked · 290 stops</small></> : name}</th><td>{when}</td><td>{description}</td></tr>)}</tbody>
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
    <p><strong>Editing seasonal dates:</strong> These dates currently control live tracker behaviour. To make them safely editable for everyone, they need a persistent, authenticated schedule and shared runtime rules for the website and apps. The calendar stays read-only until that connection is implemented; changing a displayed date alone would be misleading.</p>
    <p><a href="/santa-tracker" target="_blank" rel="noopener noreferrer">Open the public Santa Tracker ↗</a></p>
  </section>;
}
