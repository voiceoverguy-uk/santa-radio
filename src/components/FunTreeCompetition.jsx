import { Link } from 'react-router-dom';

export default function FunTreeCompetition() {
  return <section className="fun-tree" id="tree-mendous-effort" aria-labelledby="fun-tree-title">
    <div className="fun-tree__inner">
      <img className="fun-tree__logo" src="/images/tree-mendous/tree-mendous-effort-logo.webp" alt="Tree-mendous Effort! Santa Radio’s Christmas tree competition" loading="lazy" />
      <div className="fun-tree__copy">
        <p className="fun-tree__eyebrow">SHOW OFF YOUR CHRISTMAS SPARKLE</p>
        <h2 id="fun-tree-title">Is your tree tree-mendous?</h2>
        <p>Twinkling lights, treasured decorations or a little festive chaos. Show us your Christmas tree, explore the gallery and vote for your favourite.</p>
        <div className="fun-tree__actions">
          <Link className="fun-tree__enter" to="/christmas-tree-competition#enter-tree">Enter your tree <span aria-hidden="true">→</span></Link>
          <Link className="fun-tree__browse" to="/christmas-tree-competition#tree-gallery">Browse &amp; vote <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </div>
  </section>;
}
