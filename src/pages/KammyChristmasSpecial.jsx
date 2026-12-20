import { CalendarPlus } from 'lucide-react';
import { useKammyTime } from '../components/HomeKammy.jsx';
import { showTime, start, end } from '../lib/kammyTime.js';
import { Link } from 'react-router-dom';
import { useRadio } from '../components/RadioProvider.jsx';
import './KammyChristmasSpecial.css';

export default function KammyChristmasSpecial() {
  const now = useKammyTime();
  const upcoming = now < start;
  const finished = now >= end;
  const { status, togglePlay, error } = useRadio();
  const active = status === 'playing' || status === 'loading';
  return <main className="kammy-page">
    <header className="kammy-intro">
      <p className="kammy-eyebrow">Santa Radio · {showTime(now)}</p>
      <h1>Have Yourself A <em>‘Kammy’</em> Little Christmas</h1>
      <p>{upcoming ? 'Chris Kamara is back. Christmas Eve just got a little more Kammy.' : finished ? 'Thanks for spending Christmas Eve with Kammy.' : 'Chris Kamara is on air now until 2pm GMT.'}</p>
    </header>
    <figure className="kammy-artwork">
      {finished ? <img src="/images/kammy-thanks-2026.jpg" width="1600" height="900" alt="Chris Kamara — Thanks for joining us on Santa Radio." />
        : !upcoming ? <img src="/kammy-on-air.jpg" width="1920" height="800" alt="Chris Kamara — On air now on Santa Radio." />
        : <img src="/images/kammy-jumper-2026.jpg" width="1600" height="900" fetchpriority="high" alt="Chris Kamara in a Christmas jumper and headphones. Midday Christmas Eve on Santa Radio." />}
    </figure>
    <div className="kammy-content">
      <section className="kammy-show" aria-labelledby="kammy-welcome">
        <div>
          <p className="kammy-eyebrow">A familiar voice. A festive welcome.</p>
          <h2 id="kammy-welcome">Christmas Eve with Kammy</h2>
          {!finished && <p>We’re delighted to welcome Chris Kamara back to Santa Radio for another Christmas Eve show. {now < start ? 'Join us on 24 December for' : 'Listen now to'} <strong>Have Yourself A ‘Kammy’ Little Christmas</strong>.</p>}
          {finished ? <p>Chris Kamara hosted two hours of Christmas music on Santa Radio on 24 December 2026.</p> : <p>Known and loved as Kammy, the former footballer and broadcaster is part of our Santa Radio Christmas once again. Whether you’re wrapping the last presents or settling in for the evening, we’d love you to join us.</p>}
        </div>
        <aside className="kammy-tune-in" aria-label="Show details">
          <p className="kammy-eyebrow">{now < start ? 'Save the date' : now < end ? 'On air now' : 'Show finished'}</p>
          <h2><time dateTime="2026-12-24">24 December 2026</time></h2>
          <p>Christmas Eve · Santa Radio</p>
          <p className="kammy-time-note">12pm – 2pm GMT</p>
          <button type="button" onClick={togglePlay}>{status === 'loading' ? 'Cancel loading' : active ? 'Pause Santa Radio' : 'Listen to Santa Radio'}</button>
          {upcoming && <a className="kammy-calendar" href="/kammy-christmas-eve-2026.ics" download>
            <CalendarPlus size={19} aria-hidden="true" /> Add to calendar
          </a>}
          {error && <p role="alert">{error}</p>}
          <Link to="/apps">Get the free Santa Radio app</Link>
        </aside>
      </section>
      <section className="kammy-awareness" aria-labelledby="kammy-apraxia">
        <p className="kammy-eyebrow">Understanding apraxia of speech</p>
        <h2 id="kammy-apraxia">The same Kammy. A little understanding.</h2>
        <p>Chris has spoken openly about living with apraxia of speech and has helped bring attention to a condition many people may not have heard of.</p>
        <p>Apraxia of speech affects the planning and coordination of the movements needed to speak. Someone may know what they want to say but find it difficult to produce the sounds or put them in the right order. It does not affect intelligence, and everyone’s experience is different.</p>
        <p>A little patience and a quieter space can make a conversation easier. We’re very glad to have Kammy back behind the microphone.</p>
        <a className="kammy-support-link" href="https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/apraxia-of-speech">Read the NHS guide to apraxia of speech</a>
        <p className="kammy-source">Information and communication advice from Royal Free London NHS Foundation Trust.</p>
      </section>
    </div>
  </main>;
}
