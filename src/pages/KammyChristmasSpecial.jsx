import { useKammyTime } from '../components/HomeKammy.jsx';
import { showTime, start, end } from '../lib/kammyTime.js';
import { Link } from 'react-router-dom';
import { useRadio } from '../components/RadioProvider.jsx';
import './KammyChristmasSpecial.css';

export default function KammyChristmasSpecial() {
  const now = useKammyTime();
  const { status, togglePlay, error } = useRadio();
  const active = status === 'playing' || status === 'loading';
  return <main className="kammy-page">
    <header className="kammy-intro">
      <p className="kammy-eyebrow">Santa Radio · {showTime(now)}</p>
      <h1>Have Yourself A <em>‘Kammy’</em> Little Christmas</h1>
      <p>Chris Kamara is back. Christmas Eve just got a little more Kammy.</p>
    </header>
    <figure className="kammy-artwork">
      <img src="/images/kammy-christmas-special-2026-v2.jpg" width="1536" height="1024" fetchpriority="high" alt="Chris Kamara wearing headphones in the Santa Radio studio. Have Yourself A ‘Kammy’ Little Christmas — Christmas Eve 2026." />
    </figure>
    <div className="kammy-content">
      <section className="kammy-show" aria-labelledby="kammy-welcome">
        <div>
          <p className="kammy-eyebrow">A familiar voice. A festive welcome.</p>
          <h2 id="kammy-welcome">Christmas Eve with Kammy</h2>
          <p>We’re delighted to welcome Chris Kamara back to Santa Radio for another Christmas Eve show. {now < start ? 'Join us on 24 December for' : now < end ? 'Listen now to' : 'Thanks for joining us for'} <strong>Have Yourself A ‘Kammy’ Little Christmas</strong>.</p>
          <p>Known and loved as Kammy, the former footballer and broadcaster is part of our Santa Radio Christmas once again. Whether you’re wrapping the last presents or settling in for the evening, we’d love you to join us.</p>
        </div>
        <aside className="kammy-tune-in" aria-label="Show details">
          <p className="kammy-eyebrow">{now < start ? 'Save the date' : now < end ? 'On air now' : 'Show finished'}</p>
          <h2><time dateTime="2026-12-24">24 December 2026</time></h2>
          <p>Christmas Eve · Santa Radio</p>
          <p className="kammy-time-note">12pm – 2pm GMT</p>
          <button type="button" onClick={togglePlay}>{status === 'loading' ? 'Cancel loading' : active ? 'Pause Santa Radio' : 'Listen to Santa Radio'}</button>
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
