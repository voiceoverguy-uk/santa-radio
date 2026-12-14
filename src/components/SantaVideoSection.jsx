import './SantaVideoSection.css';

export default function SantaVideoSection() {
  return (
    <section className="santa-video-section section-dark">
      <div className="container">
        <h2 className="section-title santa-video-title gold-text">Personalised Santa Video</h2>
        <div className="santa-video-content">
          <p>
            Make a free personalised Santa message or explore bespoke messages for Kids and Dad
            on SantaRadio.co.uk.
          </p>
          <div className="santa-video-cta">
            <a href="/free-santa-message" className="btn-red santa-video-btn">
              Make a free Santa message
            </a>
          </div>
          <div className="santa-video-cta">
            <a href="/bespoke-santa-messages" className="btn-red santa-video-btn">
              Explore bespoke Santa messages
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
