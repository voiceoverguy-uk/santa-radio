import { Link } from 'react-router-dom';
import './HomeKammy.css';

import { useState, useEffect } from 'react';
import { RadioButton } from './AudioPlayer.jsx';
import { start, end, showTime } from '../lib/kammyTime.js';

export function useKammyTime() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      if (time < end) timer = setTimeout(refresh, 60000 - time % 60000);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return now;
}

export default function HomeKammy({ liveSlot = false }) {
  const now = useKammyTime();
  if (now >= end || liveSlot !== (now >= start)) return null;
  if (liveSlot) return <section className="home-kammy" aria-label="On air now">
    <div className="home-kammy__feature">
      <img className="home-kammy__artwork" src="/kammy-on-air.jpg" width="1920" height="800" alt="Chris Kamara on Santa Radio" />
      <div className="home-kammy__copy">
        <p className="home-kammy__eyebrow">{showTime(now)}</p>
        <h2><em>Kammy</em> is taking over the airwaves!</h2>
        <RadioButton />
      </div>
    </div>
  </section>;
  return <section className="home-kammy" aria-labelledby="home-kammy-title">
    <Link className="home-kammy__feature" to="/kammy-christmas-special">
      <img className="home-kammy__artwork" src="/images/kammy-home-jumper-2026.jpg"
        width="1536" height="1024" loading="lazy"
        alt="Chris Kamara in a red Christmas jumper in the studio: Have Yourself A ‘Kammy’ Little Christmas on Santa Radio, Christmas Eve 2026." />
      <div className="home-kammy__copy">
        <p className="home-kammy__eyebrow">{showTime(now)}</p>
        <h2 id="home-kammy-title">Christmas Eve just got a little more <em>Kammy.</em></h2>
        <p>Chris Kamara is back on Santa Radio for <strong>Have Yourself A ‘Kammy’ Little Christmas</strong>. Join us for another Christmas Eve together.</p>
        <span className="home-kammy__cta">Discover Kammy’s Christmas special</span>
      </div>
    </Link>
  </section>;
}
