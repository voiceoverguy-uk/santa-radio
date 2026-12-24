import { Link } from 'react-router-dom';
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
  return (
    <main className="family-quiz-menu" aria-labelledby="family-quiz-heading">
      <div className="family-quiz-menu__inner">
        <Link className="family-quiz-menu__back" to="/">← Back to Santa Radio</Link>
        <header className="family-quiz-menu__heading">
          <img className="family-quiz-menu__logo" src="/images/santa-radio-family-quizzes.svg" width="1000" height="370" alt="Santa Radio Family Quizzes" />
          <h1 id="family-quiz-heading">Choose your quiz!</h1>
          <p>Games you can play at Christmas</p>
          <p className="family-quiz-menu__intro">Gather the family and let the festive fun begin!</p>
        </header>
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
