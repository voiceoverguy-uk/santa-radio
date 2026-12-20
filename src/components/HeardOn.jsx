import './HeardOn.css';

export default function HeardOn({studio=false}) {
  return (
      <div className={studio ? 'studio-heard-on' : 'hero-heard-on'}>
        <span>The real Santa, as heard on</span>
        <div>
          <img src="/images/bbc-radio-2.svg" alt="BBC Radio 2" width="64" height="27" />
          <img src="/images/heart-uk.webp" alt="Heart UK" width="61" height="22" />
          <img src="/images/capital-radio.webp" alt="Capital" width="67" height="32" />
          <img src="/images/boomradio-logo.jpg" alt="Boom Radio" width="54" height="29" />
          <img src="/images/cbeebies-logo.png" alt="CBeebies" width="68" height="29" />
        </div>
        {!studio && <span>and a whole load more!</span>}
      </div>
  );
}
