import { useEffect, useRef, useState } from 'react';
import { scrollToSantaMessageDesk } from '../lib/scrollToSantaMessageDesk.js';
import { RadioButton } from './AudioPlayer.jsx';
import NowPlayingArtwork from './NowPlayingArtwork.jsx';
import HomeUpcoming from './HomeUpcoming.jsx';
import Countdown from './Countdown.jsx';
import SantaFlyby from './SantaFlyby.jsx';
import { useBlackFridayOfferWindow } from './BlackFridayOffer.jsx';
import HeroNameChecker from './HeroNameChecker.jsx';
import HalloweenGreeting from './HalloweenGreeting.jsx';
import '../pages/Home.css';
import '../pages/HeroNamePreview.css';
import './MessageFirst.css';

export function useHeroNameSelection() {
  const [pendingName, setPendingName] = useState(null);
  const [selectedName, setSelectedName] = useState('');
  const scrollFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  const continueWithName = name => {
    setPendingName(previous => ({ name, revision: (previous?.revision || 0) + 1 }));
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      const section = document.querySelector('#santa-messages');
      if (!section) return;
      const card = section.querySelector('.santa-message-box');
      scrollToSantaMessageDesk(card);
      const focusTarget = card?.querySelector('input:not([disabled])') ||
        card?.querySelector('h3[tabindex]');
      focusTarget?.focus({ preventScroll: true });
    });
  };
  return { pendingName, continueWithName, selectedName, setSelectedName };
}

export default function HomeHero({ children, preview = false, promoteBespoke = false, searchFirst = false, onContinue, onSelectedNameChange, onCheckNaughtyNice }) {
  const sceneryRef = useRef(null);
  useEffect(() => {
    if (!searchFirst) return;
    const picture = sceneryRef.current;
    let frame = 0;
    let previous = -1;
    const update = () => {
      frame = 0;
      const { top, height } = picture.getBoundingClientRect();
      // Keep the village moving at 65% of the panel's speed within the hero.
      const offset = Math.min(height, Math.max(0, -top)) * 0.35;
      if (offset === previous) return;
      previous = offset;
      picture.style.setProperty('--village-offset', offset + 'px');
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      cancelAnimationFrame(frame);
      picture.style.removeProperty('--village-offset');
    };
  }, [searchFirst]);

  const layoutRef = useRef(null);
  const titleRef = useRef(null);
  const blackFriday = useBlackFridayOfferWindow() && !preview;
  const [thursdayAside, setThursdayAside] = useState(false);
  useEffect(() => {
    if (!blackFriday) return;
    const end = Date.parse('2026-11-26T21:00:00Z');
    const update = () => {
      const now = Date.now();
      setThursdayAside(now >= Date.parse('2026-11-26T00:00:00Z') && now < end);
    };
    update();
    const remaining = end - Date.now();
    if (remaining <= 0 || remaining > 86400000) return;
    const timer = window.setTimeout(update, remaining);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [blackFriday]);
  const checkerRef = useRef(null);

  useEffect(() => {
    if (searchFirst) return;
    const layout = layoutRef.current;
    const title = titleRef.current;
    const checker = checkerRef.current;
    const desktop = window.matchMedia('(min-width: 1091px)');
    const alignChecker = () => {
      if (!desktop.matches) {
        layout.style.removeProperty('--hero-checker-offset');
        return;
      }
      // Keep the enlarged card's original grid footprint: changing its row
      // would recenter the hero and move the title, artwork and countdown.
      // The title itself also accounts for the preview-only label above it.
      const previous = parseFloat(layout.style.getPropertyValue('--hero-checker-offset')) || 0;
      const offset = title.getBoundingClientRect().top - checker.getBoundingClientRect().top + previous;
      layout.style.setProperty('--hero-checker-offset', `${offset}px`);
    };
    const observer = new ResizeObserver(alignChecker);
    observer.observe(layout);
    observer.observe(title.parentElement);
    observer.observe(checker);
    desktop.addEventListener('change', alignChecker);
    alignChecker();
    return () => {
      observer.disconnect();
      desktop.removeEventListener('change', alignChecker);
      layout.style.removeProperty('--hero-checker-offset');
    };
  }, [searchFirst]);

  const radioPanel = <>
        <div className="hero-content hero-name-preview__intro">
          {preview && <div className="hero-name-preview__flag" aria-label="Preview only">
            <span className="hero-name-preview__flag-mark" aria-hidden="true" />
            Hero preview
            <span className="hero-name-preview__flag-divider" aria-hidden="true" />
            Not the live homepage
          </div>}
          <h1 ref={titleRef} id="hero-name-preview-title" className="hero-title">
            Santa Radio{' '}
            <span className="hero-name-preview__strapline">MORE MAGIC FROM THE NORTH POLE</span>
          </h1>
          <p className="hero-name-preview__radio-tagline">100% Christmas Radio Online, Free 24/7</p>
          <HalloweenGreeting />
        </div>
        <div className="hero-name-preview__broadcast">
          <div className="hero-name-preview__left-stack">
            <div className="hero-name-preview__listening">
              <div className="hero-name-preview__player-row">
                <div className="hero-actions hero-name-preview__actions">
                  <RadioButton className="btn-red" />
                </div>
              </div>
              <HomeUpcoming />
              <div id="christmas-countdown" className="hero-countdown"><Countdown showBlackFriday={!preview} /></div>
            </div>
          </div>
          <div className="hero-name-preview__artwork-slot" aria-label="Now playing artwork">
            <NowPlayingArtwork />
          </div>
        </div>
  </>;
  const checkerPanel = (
        <aside ref={checkerRef} className={`hero-name-preview__checker${blackFriday ? ' black-friday-paper' : ''}`} aria-label={preview ? 'Santa name checker preview' : 'Santa name checker'}>
          {searchFirst ? <Countdown messageReminder /> : <div className="hero-name-preview__checker-top">
            {blackFriday ? <>
              <span className="hero-name-preview__checker-kicker">BLACK FRIDAY</span>
              {thursdayAside && <span className="hero-name-preview__thursday-aside">(on a Thursday)</span>}
            </> : <>
            <span className="hero-name-preview__seal" aria-hidden="true">SR</span>
            <span className="hero-name-preview__checker-kicker">{promoteBespoke ? <Countdown messageReminder /> : 'The North Pole'}</span></>}
          </div>}
          <HeroNameChecker searchFirst={searchFirst} blackFriday={blackFriday} promoteBespoke={promoteBespoke} onCheckNaughtyNice={searchFirst ? undefined : onCheckNaughtyNice} onContinue={onContinue} onSelectedNameChange={onSelectedNameChange} />
        </aside>
  );
  return (<>
    <section className={`hero hero-name-preview__hero${searchFirst ? ' message-first' : ''}`} aria-label={searchFirst ? "Personalised Santa messages" : undefined} aria-labelledby={searchFirst ? undefined : "hero-name-preview-title"}>
      <picture ref={sceneryRef} className="hero-picture">
        <source media="(max-width: 600px)" srcSet="/images/north-pole-hero-mobile.webp" />
        <img src="/images/north-pole-hero.webp"
          alt="A snowy North Pole village with warmly lit windows beneath the northern lights"
          fetchpriority="high" />
      </picture>
      <div className="hero-aurora" aria-hidden="true" />
      <SantaFlyby />
      <div ref={layoutRef} className={searchFirst ? 'message-first__layout' : 'hero-layout hero-name-preview__layout hero-unified'}>
        {searchFirst && checkerPanel}
        {!searchFirst && radioPanel}
        {!searchFirst && checkerPanel}
      </div>
    </section>
    {searchFirst ? <section className="message-first radio-below" aria-labelledby="hero-name-preview-title">
      <div className="message-first__layout">{radioPanel}</div>
      {children}
    </section> : children}
  </>);
}
