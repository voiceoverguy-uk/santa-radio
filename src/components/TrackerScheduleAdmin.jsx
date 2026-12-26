import { useState } from 'react';
import { getCumulativeRestActivities } from '../tracker/lib/seasonalStats';

const ukFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const utcTime = (year, month, day, hour = 0, minute = 0) =>
  new Date(Date.UTC(year, month - 1, day, hour, minute));

export default function TrackerScheduleAdmin() {
  const [year, setYear] = useState(() => new Date().getUTCFullYear());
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
    <p>Read-only overview of the tracker’s built-in stages. Times marked UTC are fixed for everybody. New Year events use each visitor’s local timezone, so the changeover varies around the world.</p>
    <label style={{display:'inline-flex',alignItems:'center',gap:12,marginBottom:16}}>Christmas year
      <select value={year} onChange={event=>setYear(Number(event.target.value))}>
        {Array.from({length:7},(_,i)=>new Date().getUTCFullYear()-1+i).map(y=><option key={y} value={y}>{y}</option>)}
      </select>
    </label>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th scope="col">Stage</th><th scope="col">When</th><th scope="col">What happens</th></tr></thead>
        <tbody>{stages.map(([name,when,description])=><tr key={name}><th scope="row">{name}</th><td>{when}</td><td>{description}</td></tr>)}</tbody>
      </table>
    </div>
    <h3>Post-Christmas activity projections</h3>
    <p>These are <strong>fictional Santa story counters</strong>, not actual messages received, viewing analytics or activity by website visitors. They start at the fixed Christmas Day completion time and increase with elapsed UTC time, including overnight. They do not reset when somebody opens the page or at midnight.</p>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th scope="col">UK checkpoint</th><th scope="col">Thank-you cards</th><th scope="col">Specials</th><th scope="col">Cocoa</th><th scope="col">Naps</th><th scope="col">Biscuits</th></tr></thead>
        <tbody>{examples.map(([label,time])=>{const c=getCumulativeRestActivities(time);return <tr key={label}><th scope="row">{label}<small style={{display:'block'}}>{ukFormat.format(time)}</small></th><td>{c.thanks.toLocaleString('en-GB')}</td><td>{c.specials}</td><td>{c.cocoa}</td><td>{c.naps}</td><td>{c.biscuits}</td></tr>})}</tbody>
      </table>
    </div>
    <p>Annual fixed delivery start: <strong>24 December at 10:00 UTC</strong>. Estimated finish: <strong>25 December at 11:20 UTC</strong>. These are source-code rules, not manually adjustable dashboard settings.</p>
    <p><a href="/santa-tracker" target="_blank" rel="noopener noreferrer">Open the public Santa Tracker ↗</a></p>
  </section>;
}
