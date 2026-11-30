import { trackElfShareClick } from '../lib/elfShareStatistics.js';
import { useState } from 'react';
import './MyElfName.css';

const firstNames = ['Tiny', 'Stinky', 'Princess', 'Sparkles', 'Buddy', 'Chubby', 'Sergeant', 'Giggles', 'Hairy', 'Captain', 'Bubbles', 'Candy', 'Happy', 'Sunny', 'Messy', 'Marshmallow', 'Snowball', 'Tinsel', 'Sugar', 'Snuggle', 'Icy', 'Butternut', 'Ginger', 'Jolly', 'Cheeky', 'Tootsie'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const middleNames = ['Little', 'Wild', 'Poopot', 'Jolly', 'Smarty', 'Twinkle', 'Loudmouth', 'Fizzle', 'Hyper', 'Lazy', 'Sweet', 'Sour'];
const lastNames = ['Bauble Bouncer', 'McGee', 'Big Boots', 'SmallBottom', 'FrostyBottom', 'McJingle', 'Sugar Socks', 'TipsyToes', 'Waffle Wobble', 'Pants'];

export default function MyElfName() {
  const [name, setName] = useState('');
  const [month, setMonth] = useState('');
  const [digit, setDigit] = useState('');
  const [copied, setCopied] = useState('');
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const initial = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toUpperCase();
  const first = /^[A-Z]$/.test(initial) ? firstNames[initial.charCodeAt(0) - 65] : '';
  const middle = month === '' ? '' : middleNames[Number(month)];
  const last = digit === '' ? '' : lastNames[Number(digit)];
  const complete = Boolean(first && middle && last);
  const elfName = [first, middle, last].filter(Boolean).join(' ');
  const update = setter => event => { setter(event.target.value); setCopied(''); };
  async function copyName() {
    try { await navigator.clipboard.writeText(`My elf name is ${elfName}! Find yours at https://www.santaradio.co.uk/my-elf-name`); setCopied('Copied! Time to tell the other elves.'); }
    catch { setCopied('Please select your elf name above to copy it.'); }
  }
  async function shareName() {
    if (sharing) return;
    trackElfShareClick();
    setSharing(true);
    setCopied('');
    const url = 'https://www.santaradio.co.uk/my-elf-name';
    const text = complete
      ? `My elf name is ${elfName}! What's yours?`
      : 'Find your funny elf name and download your free North Pole certificate!';
    try {
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: 'My Elf Name | Santa Radio', text, url });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied('Share details copied! Paste them into a message or post.');
    } catch {
      setCopied('To share, copy this link: https://www.santaradio.co.uk/my-elf-name');
    } finally { setSharing(false); }
  }
  async function downloadCertificate() {
    if (!complete || downloading) return;
    setDownloading(true);
    setPdfError('');
    try {
      const { downloadElfCertificate } = await import('../lib/elfCertificate.js');
      await downloadElfCertificate(elfName);
    } catch {
      setPdfError('The elves couldn’t make your PDF just now. Please try downloading again.');
    } finally { setDownloading(false); }
  }
  return <main className="elf-page">
    <header className="elf-intro">
      <p className="elf-eyebrow">SANTA RADIO · NORTH POLE NAME DEPARTMENT</p>
      <h1><img src="/images/my-elf-name-crest.webp" alt="MY ELF NAME" width="1536" height="1024" /></h1>
      <p>A little Christmas magic. A gloriously silly name.<br />Find out what they call you in Santa’s workshop!</p>
    </header>
    <section className="elf-frame" aria-labelledby="elf-maker-title">
      <div className="elf-frame-inner">
        <div className="elf-workshop-heading"><span aria-hidden="true">✦</span><h2 id="elf-maker-title">The Elf Name Maker</h2><span aria-hidden="true">✦</span></div>
        <p className="elf-instructions">Three little clues. One very elfy alter ego.</p>
        <div className="elf-fields">
          <div className="elf-field"><label htmlFor="elf-first">First Elf Name</label><p id="elf-first-help">The first letter of your name</p><input id="elf-first" value={name} onChange={update(setName)} placeholder="Your first name" autoComplete="off" maxLength={60} aria-describedby="elf-first-help elf-first-error" /><small id="elf-first-error">{name.trim() && !first ? 'Try a name or initial starting with A–Z.' : first ? `${initial} is for ${first}` : 'An initial works too.'}</small></div>
          <div className="elf-field"><label htmlFor="elf-month">Middle Elf Name</label><p id="elf-month-help">The month you were born</p><select id="elf-month" value={month} onChange={update(setMonth)} aria-describedby="elf-month-help"><option value="">Choose your birth month</option>{months.map((value, index) => <option key={value} value={index}>{value}</option>)}</select><small>{middle || 'No birthday candles required.'}</small></div>
          <div className="elf-field"><label htmlFor="elf-digit">Last Elf Name</label><p id="elf-digit-help">The last digit of your phone number</p><select id="elf-digit" value={digit} onChange={update(setDigit)} aria-describedby="elf-digit-help"><option value="">Pick a digit, 0–9</option>{lastNames.map((_, index) => <option key={index} value={index}>{index}</option>)}</select><small>No phone? Pick your favourite digit!</small></div>
        </div>
        <div className={`elf-result${complete ? ' is-complete' : ''}`}>
          <span className="elf-result-star" aria-hidden="true">✧</span>
          <p className="elf-eyebrow">{complete ? 'OFFICIALLY KNOWN IN THE WORKSHOP AS' : 'YOUR ELF NAME IS APPEARING…'}</p>
          <div className="elf-name" role="status" aria-live="polite" aria-atomic="true">{elfName || 'A little elf mystery…'}</div>
          <p className="elf-result-note">{complete ? 'Report for duty. Bring biscuits. Cause a little mischief.' : 'Fill in the boxes above and watch the magic happen.'}</p>
          <div className="elf-actions"><button type="button" onClick={shareName} disabled={sharing}>{sharing ? 'Opening share…' : 'Share'}</button><button type="button" onClick={copyName} disabled={!complete}>Copy my elf name</button><button className="elf-reset" type="button" onClick={() => { setName(''); setMonth(''); setDigit(''); setCopied(''); }}>Start again</button></div>
          <p className="elf-copy-status" role="status">{copied}</p>
        </div>
        <section className="elf-certificate-download" aria-labelledby="elf-certificate-title">
          <span className="elf-certificate-icon" aria-hidden="true">✧</span>
          <div><h3 id="elf-certificate-title">Make your elfhood official</h3>
          <p>A beautiful, personalised North Pole certificate. Ready to print, keep or share.</p></div>
          <button type="button" disabled={!complete || downloading} onClick={downloadCertificate} aria-busy={downloading}>
            {downloading ? 'Making your certificate…' : 'Download my elf certificate (PDF)'}
          </button>
          <p className="elf-certificate-hint">{complete ? 'Free A4 landscape PDF · Signed by Santa & Head Elf' : 'Complete all three boxes above to unlock your certificate.'}</p>
          <p className="elf-certificate-error" role="alert">{pdfError}</p>
        </section>
        <p className="elf-privacy">Just for giggles. Your answers stay in this name maker and aren’t saved or sent.</p>
      </div>
    </section>
    <p className="elf-signoff">Made with Christmas spirit & a questionable amount of sugar.</p>
  </main>;
}
