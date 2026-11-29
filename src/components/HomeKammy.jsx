import { Link } from 'react-router-dom';
import './HomeKammy.css';

export default function HomeKammy() {
  return <section className="home-kammy" aria-labelledby="home-kammy-title">
    <Link className="home-kammy__feature" to="/kammy-christmas-special">
      <img className="home-kammy__artwork" src="/images/kammy-christmas-special-2026-v2.jpg"
        width="1536" height="1024" loading="lazy"
        alt="Chris Kamara in the studio: Have Yourself A ‘Kammy’ Little Christmas on Santa Radio, Christmas Eve 2026." />
      <div className="home-kammy__copy">
        <p className="home-kammy__eyebrow">Christmas Eve · 24 December 2026</p>
        <h2 id="home-kammy-title">Christmas Eve just got a little more <em>Kammy.</em></h2>
        <p>Chris Kamara is back on Santa Radio for <strong>Have Yourself A ‘Kammy’ Little Christmas</strong>. Join us for another Christmas Eve together.</p>
        <span className="home-kammy__cta">Discover Kammy’s Christmas special</span>
      </div>
    </Link>
  </section>;
}
