import { useEffect, useRef, useState } from 'react';
import { useCookieConsent } from '../privacy/CookieConsentProvider.jsx';
import ExternalMediaConsent from './ExternalMediaConsent.jsx';
import HomepageSectionHeading from './HomepageSectionHeading.jsx';
import { useStreamSettings } from './StreamSettings.jsx';
import './YouTubeSection.css';

export default function YouTubeSection() {
  const { ready, homepageTVAllowed } = useCookieConsent();
  const [nearScreen, setNearScreen] = useState(false);
  const [broadcast] = useStreamSettings('broadcast', undefined, nearScreen);
  // Only use a confirmed dashboard value, never the monitor's initial placeholder.
  const videoId = broadcast.version === 1 ? broadcast.videoId : null;
  const watchUrl = videoId && `https://www.youtube.com/watch?v=${videoId}`;
  const screenRef = useRef(null);
  const [desktop, setDesktop] = useState(false);
  const [enteredView, setEnteredView] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    // Fetch the channel just before it scrolls into view. Do not start the
    // 30-second dashboard settings loop on pages where nobody sees the TV.
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNearScreen(true); preload.disconnect(); }
    }, { rootMargin: '400px' });
    if (screenRef.current) preload.observe(screenRef.current);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearScreen(true);
        setEnteredView(true);
        observer.disconnect();
      }
    }, { threshold: 0.15 });
    if (screenRef.current) observer.observe(screenRef.current);
    return () => { observer.disconnect(); preload.disconnect(); };
  }, []);
  const autoplay = desktop && enteredView;
  return <section className="youtube-section section-dark">
    <div className="container">
      <HomepageSectionHeading
        eyebrow="A window to the North Pole"
        title="Best of the North Pole Webcams"
        subtitle="Highlights of the webcams at the North Pole. Keep checking back!"
        className="youtube-section-heading"
      />
      <div className="tv-frame"><div ref={screenRef} aria-busy={!ready || !videoId} className={`tv-screen${ready && !homepageTVAllowed ? ' needs-media-permission' : ''}`}>
        {ready && !videoId && <p role="status">Connecting to the North Pole…</p>}
        {ready && videoId && (homepageTVAllowed
          ? <iframe width="100%" height="100%" src={`https://www.youtube.com/embed/${videoId}?autoplay=${autoplay ? 1 : 0}&mute=1&controls=1&playsinline=1`} title="North Pole webcams" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <ExternalMediaConsent provider="YouTube" href={watchUrl} />)}
      </div></div>
      {ready && videoId && homepageTVAllowed && <p className="webcam-play-help">{desktop ? "Plays automatically on desktop. Starts muted." : "Tap play to watch. Starts muted."} <a href={watchUrl} target="_blank" rel="noopener noreferrer">Open on YouTube (new tab)</a></p>}
    </div>
  </section>;
}
