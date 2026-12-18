import { useState, useEffect } from 'react';
import { BLACK_FRIDAY_START, BLACK_FRIDAY_END, isBlackFridayFinalHours } from '../lib/blackFridayWindow.js';

const BLACK_FRIDAY_COUNTDOWN_START = Date.parse('2026-11-25T00:00:00Z');

function timeUnits(diff) {
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
  };
}

export default function Countdown({ showBlackFriday = false, finalHoursOnly = false, messageReminder = false }) {
  const [now, setNow] = useState(() => new Date());
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  if (messageReminder) {
    // Use the same full days and local midnight as the main Christmas clock.
    if (!mounted || now.getMonth() !== 11 || now.getDate() > 25) return 'The North Pole';
    const days = timeUnits(new Date(now.getFullYear(), 11, 25) - now).days;
    const label = now.getDate() === 25 ? 'Merry Christmas!'
      : now.getDate() === 24 ? 'Christmas is tomorrow!'
      : days === 1 ? 'Just 1 day to go!' : `Just ${days} days to go!`;
    return <strong className="hero-name-preview__reminder">{label}</strong>;
  }

  if (mounted && (showBlackFriday || finalHoursOnly) && isBlackFridayFinalHours(now)) {
    const { hours, minutes, seconds } = timeUnits(Math.ceil((BLACK_FRIDAY_END - now) / 1000) * 1000);
    return <div className="black-friday-final-clock">
      <strong className="black-friday-final-clock__title">Black Friday ends in</strong>
      <div className="black-friday-final-clock__units" role="timer" aria-label="Time remaining in the Black Friday offer">
        {Object.entries({ hours, minutes, seconds }).map(([label, value]) => (
          <div key={label}><b>{String(value).padStart(2, '0')}</b><small>{label}</small></div>
        ))}
      </div>
    </div>;
  }
  if (finalHoursOnly) return null;

  const blackFriday = mounted && showBlackFriday && now >= BLACK_FRIDAY_COUNTDOWN_START && now < BLACK_FRIDAY_START;
  if (!blackFriday && now.getMonth() === 11 && now.getDate() === 25) {
    return <p className="christmas-greeting">Merry Christmas from Santa Radio!</p>;
  }
  const year = now.getFullYear() + (now.getMonth() === 11 && now.getDate() > 25 ? 1 : 0);
  const target = blackFriday ? BLACK_FRIDAY_START : new Date(year, 11, 25).getTime();
  const time = timeUnits(blackFriday ? Math.ceil((target - now) / 1000) * 1000 : Math.max(0, target - now));

  return <>
    <div className="countdown" aria-label={blackFriday ? 'Countdown to the Black Friday offer' : 'Countdown to Christmas Day'}>
      {Object.entries(time).map(([label, value]) => (
        <div className={`countdown-unit${blackFriday ? ' black-friday-paper' : ''}`} key={label}>
          <strong>{String(value).padStart(2, '0')}</strong><span>{label}</span>
        </div>
      ))}
    </div>
    {blackFriday && <p className="black-friday-countdown-label">BLACK FRIDAY COUNTDOWN</p>}
  </>;
}
