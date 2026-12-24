import HomepageSectionHeading from './HomepageSectionHeading.jsx';
import './HomeFamilyQuizzes.css';

export default function HomeFamilyQuizzes() {
  return (
    <section className="family-quizzes-promo" aria-labelledby="family-quizzes-title">
      <div className="family-quizzes-promo__inner">
        <HomepageSectionHeading
          eyebrow="Festive family fun"
          title="Santa Radio Family Quizzes"
          subtitle="Games you can play at Christmas"
          titleId="family-quizzes-title"
        />
        <a className="family-quizzes-promo__link" href="/quiz" aria-label="Play Santa Radio Family Quizzes">
          <img
            className="family-quizzes-promo__logo"
            src="/images/santa-radio-family-quizzes.svg"
            alt="Santa Radio Family Quizzes"
            width="1000"
            height="370"
            loading="lazy"
            decoding="async"
          />
          <span className="family-quizzes-promo__games">Movies • Famous logos • Books • Formula 1 • Hangman</span>
          <span className="family-quizzes-promo__button">Choose your quiz <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </section>
  );
}
