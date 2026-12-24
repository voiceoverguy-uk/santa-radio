import { TRACKER_CONSTANTS } from '../tracker/data/trackerConstants';
import {scrollToSantaMessageDesk} from '../lib/scrollToSantaMessageDesk.js';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RadioButton } from './AudioPlayer.jsx';
import { BESPOKE_MESSAGES_PATH } from '../lib/messageMakerOffers.js';
import useNavigationHighlight from './useNavigationHighlight.js';
import './Navbar.css';
import { isStudioPath } from '../lib/studioRoute.js';

import {useHomeLayout} from './HomeMessageProvider.jsx';
export default function Navbar() {
  const [delivering,setDelivering]=useState(false);
  useEffect(()=>{
    let timer;
    function syncJourney(){
      clearTimeout(timer);
      const now=Date.now();
      const year=new Date(now).getUTCFullYear();
      const eve=Date.UTC(year,11,24);
      const start=eve+TRACKER_CONSTANTS.journeyStartUtcHour*3600000;
      const end=eve+TRACKER_CONSTANTS.journeyEndUtcHour*3600000;
      setDelivering(now>=start && now<end);
      const next=now<start ? start : now<end ? end : Date.UTC(year+1,11,24);
      timer=setTimeout(syncJourney,Math.min(next-now,86400000));
    }
    syncJourney();
    document.addEventListener('visibilitychange',syncJourney);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',syncJourney);
    };
  },[]);
  const layout = useHomeLayout();
  const free = layout === 'free';
  const messagePath = free ? '/free-santa-message' : BESPOKE_MESSAGES_PATH;
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const navRef = useRef(null);
  const location = useLocation();
  const highlight = useNavigationHighlight(location.key);
  const goHome = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMenuOpen(false);
    setHiddenOnScroll(false);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };
  const openHomeFromLogo = event => {
    if (!event.defaultPrevented && event.button === 0 &&
        !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      const reminder = document.getElementById('dad-return-home-dialog');
      if (reminder) {
        event.preventDefault();
        reminder.showModal();
        return;
      }
    }
    goHome(event);
  };
  useEffect(() => {
    let lastY = window.scrollY;
    let direction = 0;
    let distance = 0;
    const update = () => {
      const y = Math.max(0, window.scrollY);
      setScrolled(y > 40);
      if (!window.matchMedia('(max-width: 767px), (max-width: 1024px) and (max-height: 500px) and (orientation: landscape)').matches || menuOpen || y <= 40 ||
          navRef.current?.contains(document.activeElement)) {
        direction = 0;
        distance = 0;
        lastY = y;
        setHiddenOnScroll(false);
        return;
      }
      const delta = y - lastY;
      lastY = y;
      if (!delta) return;
      const nextDirection = Math.sign(delta);
      if (nextDirection !== direction) {
        direction = nextDirection;
        distance = 0;
      }
      distance += Math.abs(delta);
      if (direction > 0 && distance >= 12) setHiddenOnScroll(true);
      if (direction < 0 && distance >= 8) setHiddenOnScroll(false);
    };
    const revealOnFocus = event => {
      if (navRef.current?.contains(event.target)) setHiddenOnScroll(false);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    document.addEventListener('focusin', revealOnFocus);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', revealOnFocus);
    };
  }, [menuOpen]);
  useEffect(() => {
    setMenuOpen(false);
    setHiddenOnScroll(false);
    // Message pages own their initial panel position; a later navbar scroll
    // would undo Studio's before-paint mobile alignment.
    if (!/^\/free-santa-message\/?$/.test(location.pathname) && !isStudioPath(location.pathname)) window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = event => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menuOpen]);
  const pathname = location.pathname.replace(/\/+$/, '') || '/';
  const searchFirst = layout === 'focus';
  const links = [
    { to: '/', label: 'Home' }, { to: '/apps', label: 'Apps' },
    ...(!searchFirst ? [{ radio: true }] : []),
    { to: '/christmas-music', label: 'Music' },
    { to: '/mugshots/all', label: searchFirst ? 'Celebrity Mugshots' : 'Mugshots' },
    { to: '/santa-radio-fun-stuff', label: searchFirst ? 'Fun Stuff' : 'Fun' },
    { to: '/santa-tracker', label: delivering ? 'SANTA TRACKER' : 'Santa Tracker', shine: delivering },
    { to: '/naughty-or-nice-list-checker', label: 'Nice List?' },
    ...(searchFirst ? [{ to: BESPOKE_MESSAGES_PATH, label: 'Santa Message' }, { radio: true }] : []),
  ];
  const isStudio = isStudioPath(pathname);
  const isActive = to => {
    if (to === '/') return pathname === '/';
    if (to === '/mugshots/all') return /^\/mugshots(?:\/|$)/.test(pathname);
    if (to === '/christmas-music') {
      return /^\/(?:christmas-music|christmas-artist|christmas-karaoke-lyrics)(?:\/|$)/.test(pathname);
    }
    return pathname === to || (to !== '/' && pathname.startsWith(`${to}/`));
  };
  return (
    <nav ref={navRef} className={`navbar ${scrolled || location.pathname !== '/' ? 'solid' : ''} ${hiddenOnScroll && !menuOpen ? 'is-scroll-hidden' : ''}`} aria-label="Main navigation">
      <div className="navbar-inner">
        <Link to="/" onClick={openHomeFromLogo} className="navbar-logo" aria-label="Santa Radio home"><img className="navbar-logo-image" src="/images/santa-radio-gold-nav.webp" alt="Santa Radio" width="630" height="188" /></Link>
        {!isStudio && <RadioButton className="nav-radio-pill" />}
        <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="main-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'}><span /><span /><span /></button>
        <ul id="main-menu" ref={highlight.menuRef} style={highlight.style} {...highlight.handlers}
          data-interacting={highlight.target ? 'true' : undefined} className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          {links.map(link => <li key={link.radio ? 'radio' : link.to} data-nav-key={link.radio ? 'radio' : link.to}
            data-highlighted={highlight.target === (link.radio ? 'radio' : link.to) ? 'true' : undefined}
            className={link.radio ? 'nav-listen' : link.shine ? 'tracker-delivering' : undefined}>{link.radio
            ? <RadioButton className="nav-radio" />
            : link.external
            ? <a href={link.to} target="_blank" rel="noopener noreferrer" title={`${link.label} (opens in a new tab)`} onClick={() => setMenuOpen(false)}>{link.label}</a>
            : <Link to={link.to} aria-current={isActive(link.to) ? (link.to.includes('#') ? 'location' : 'page') : undefined} className={isActive(link.to) ? 'active' : ''} onClick={link.to === '/' ? goHome : () => setMenuOpen(false)}>{link.label}</Link>
          }</li>)}
          {!searchFirst && <li data-nav-key={messagePath} data-highlighted={highlight.target === messagePath ? 'true' : undefined}><Link to={free ? messagePath + '#santa-messages' : messagePath} className="btn-red nav-message" aria-current={isActive(messagePath) ? 'page' : undefined} onClick={event => {
            setMenuOpen(false);
            if (free && location.pathname === messagePath && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
              scrollToSantaMessageDesk(document.querySelector('#santa-messages .message-layout'));
          }}>{free ? 'FREE Santa Message' : 'Message from Santa'}</Link></li>}
        </ul>
      </div>
    </nav>
  );
}
