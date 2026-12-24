import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { BESPOKE_MESSAGES_PATH } from '../lib/messageMakerOffers.js';
import './FamilyQuizzes.css';

const games = [
  { href: '/movie-quiz', icon: '🎬', title: 'Guess the Movie', description: 'Famous films · Choose emoji clues or mystery logos' },
  { href: '/logo-quiz', icon: '🔎', title: 'Guess the Logo', description: '30 brands per round · Reveal through the holes' },
  { href: '/book-quiz', icon: '📚', title: 'Guess the Book', description: '30 book titles per round · Fill in the missing letters' },
  { href: '/f1-quiz', icon: '🏁', title: 'Guess the F1 Driver', description: '2026 grid faces · A fresh shuffled order every time' },
  { href: '/hangman', icon: '🔤', title: 'Hangman', description: 'Rotating words and phrases · Guess before the figure is complete' },
];

export default function FamilyQuizzes() {
  const [tvHelpOpen, setTvHelpOpen] = useState(false);
  useEffect(() => {
    if (!tvHelpOpen) return;
    const onKeyDown = event => { if (event.key === 'Escape') setTvHelpOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tvHelpOpen]);
  return (
    <main className="family-quiz-menu" aria-labelledby="family-quiz-heading">
      <div className="family-quiz-menu__inner">
        <Link className="family-quiz-menu__back" to="/">← Back to Santa Radio</Link>
        <header className="family-quiz-menu__heading">
          <img className="family-quiz-menu__logo" src="/images/santa-radio-family-quizzes.svg" width="1000" height="370" alt="Santa Radio Family Quizzes" />
          <h1 id="family-quiz-heading">Choose your quiz!</h1>
          <p>Games you can play at Christmas</p>
          <p className="family-quiz-menu__intro">Gather the family, stream the quiz to your TV and let the festive fun begin!</p>
          <button className="family-quiz-menu__tv-button" type="button" onClick={() => setTvHelpOpen(true)} aria-haspopup="dialog">📺 Play on your TV <span aria-hidden="true">→</span></button>
        </header>
        {tvHelpOpen && (
          <div className="family-quiz-menu__tv-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setTvHelpOpen(false); }}>
            <section className="family-quiz-menu__tv-dialog" role="dialog" aria-modal="true" aria-labelledby="family-quiz-tv-title" aria-describedby="family-quiz-tv-description">
              <button className="family-quiz-menu__tv-close" type="button" aria-label="Close TV instructions" onClick={() => setTvHelpOpen(false)}>×</button>
              <h2 id="family-quiz-tv-title">📺 Put the quiz on your TV</h2>
              <p id="family-quiz-tv-description">Choose your TV method below. Keep your phone or computer handy for Next and Reveal Answer.</p>
              <div className="family-quiz-menu__tv-options">
                <div><h3>Apple TV or AirPlay TV</h3><p><strong>iPhone / iPad:</strong> Open Control Centre → Screen Mirroring → select your Apple TV.</p><p><strong>Mac:</strong> Open Control Centre → Screen Mirroring → select your TV.</p></div>
                <div><h3>Chromecast or Google TV</h3><p>Open the quiz in <strong>Chrome on a computer</strong> → three-dot menu → Cast, save and share → Cast → select your TV. Cast this tab.</p></div>
                <div><h3>Smart TV browser</h3><p>Open <strong>santaradio.co.uk/quiz</strong> directly in your TV’s web browser, if it supports one.</p></div>
              </div>
              <p className="family-quiz-menu__tv-note">Screen sharing is started from your device, not by this website. Your phone, Mac or computer and TV generally need to be on the same Wi-Fi network.</p>
              <button className="family-quiz-menu__tv-done" type="button" onClick={() => setTvHelpOpen(false)}>Got it — choose a quiz</button>
            </section>
          </div>
        )}
        <Link className="family-quiz-menu__santa-message" to={BESPOKE_MESSAGES_PATH}>
          <img src="/images/message-maker-both-share.jpg" width="1200" height="630" alt="" />
          <div className="family-quiz-menu__message-copy">
            <span className="family-quiz-menu__message-kicker">Make Christmas even more magical</span>
            <h2>Message from Santa</h2>
            <p>Personalised Christmas videos for kids and dads</p>
          </div>
          <span className="family-quiz-menu__message-cta">Explore messages <span aria-hidden="true">→</span></span>
        </Link>
        <section className="family-quiz-menu__choices" aria-label="Choose your quiz">
          {games.map(game => (
            <a key={game.href} className="family-quiz-menu__card" href={game.href}>
              <span className="family-quiz-menu__icon" aria-hidden="true">{game.icon}</span>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <span className="family-quiz-menu__play">Play now <span aria-hidden="true">→</span></span>
            </a>
          ))}
        </section>
        <p className="family-quiz-menu__hint">Free festive fun for all ages. Play together on your phone, tablet or big screen.</p>
      </div>
    </main>
  );
}
