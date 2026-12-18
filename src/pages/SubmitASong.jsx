import {acceptingSongs,SEASON_2027} from '../lib/contenderPlayback.js';
import SongMediaField from '../components/SongMediaField.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  getSponsorshipPackage, buildSponsorshipMessage, emptySongFields, SONG_REQUEST_TIMEOUT_MS,
  SongSubmissionError, submitSong, validateSongFields,
} from '../lib/songSubmission.js';
import { formatUkDate } from '../lib/ukDates.js';
import './SubmitASong.css';

export default function SubmitASong() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedMode = ['song', 'sponsorship'].includes(searchParams.get('mode'))
    ? searchParams.get('mode') : 'general';
  const [mode, setMode] = useState(requestedMode);
  const isSong = mode === 'song';
  const [season,setSeason]=useState(null);
  useEffect(()=>{
    if(!isSong)return;
    const controller=new AbortController();
    const refresh=()=>fetch('/api/christmas-contenders',{signal:controller.signal,cache:'no-store'}).then(r=>r.json()).then(setSeason).catch(()=>{});
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{controller.abort();window.removeEventListener('focus',refresh);};
  },[isSong]);
  const takingEntries=season?.schedule&&acceptingSongs(season.schedule,Date.parse(season.serverNow));
  const isSponsorship = mode === 'sponsorship';
  const sponsorshipPackage = getSponsorshipPackage();
  const [fields, setFields] = useState(() => {
    const initial = emptySongFields;
    const reference = searchParams.get('dadSupport');
    return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reference || '')
      ? { ...initial, SONG_REQUEST: `Dad’s Message Maker recording support. Reference ${reference}.\n\n` }
      : initial;
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [uploading,setUploading]=useState(false);
  const [pending, setPending] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const formRef = useRef(null);
  const successRef = useRef(null);
  const requestRef = useRef(null);
  const lastRequestedMode = useRef(requestedMode);
  const latestRequestedMode = useRef(requestedMode);
  latestRequestedMode.current = requestedMode;

  // History navigation also changes the mode. Hold the submitted mode until
  // the active request finishes. On failure apply the current address; on
  // acceptance keep the submitted mode and confirmation visible.
  useEffect(() => {
    if (requestRef.current || requestedMode === lastRequestedMode.current) return;
    lastRequestedMode.current = requestedMode;
    setMode(requestedMode);
    setFields(previous => ({ ...previous, criteriaMet: false }));
    setErrors({});
    setError('');
    setAccepted(false);
  }, [requestedMode, pending]);

  const changeMode = nextMode => {
    if (requestRef.current || nextMode === mode) return;
    const next = new URLSearchParams(searchParams);
    if (nextMode === 'song' || nextMode === 'sponsorship') next.set('mode', nextMode);
    else next.delete('mode');
    // Update controlled radios in the same event, not a later effect.
    setMode(nextMode);
    setFields(previous => ({ ...previous, criteriaMet: false }));
    setErrors({});
    setError('');
    setAccepted(false);
    setSearchParams(next, { preventScrollReset: true });
  };

  useEffect(() => () => {
    const request = requestRef.current;
    requestRef.current = null;
    if (request) {
      clearTimeout(request.timeout);
      request.controller.abort();
    }
  }, []);
  useEffect(() => {
    if (accepted) successRef.current?.focus();
  }, [accepted]);

  const focusInvalid = fieldErrors => {
    const first = Object.keys(fieldErrors)[0];
    if (first) requestAnimationFrame(() => formRef.current?.elements.namedItem(first)?.focus());
  };
  const keepFocusVisible = event => {
    const control = event.target;
    // Moving a pointer-focused button between press and release can cancel
    // its click. This helper is for keyboard/validation focus only.
    if (!control.matches(':focus-visible')) return;
    // Native keyboard scrolling does not account for the fixed radio dock.
    // Measure after it settles; only move focus targets that would be covered.
    requestAnimationFrame(() => {
      if (!control.isConnected || document.activeElement !== control) return;
      const bounds = control.getBoundingClientRect();
      const dock = document.querySelector('.radio-dock')?.getBoundingClientRect();
      const coveredByDock = dock && bounds.right > dock.left && bounds.left < dock.right &&
        bounds.bottom > dock.top && bounds.top < dock.bottom;
      if (bounds.top < 110 || coveredByDock) {
        control.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
  };
  const onChange = (name, value) => {
    if (requestRef.current) return;
    setFields(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined, ...(['audioLink', 'artworkLink'].includes(name) ? { SONG_REQUEST: undefined } : {}) }));
    setError('');
  };
  const onSubmit = async event => {
    event.preventDefault();
    if (requestRef.current || uploading || accepted) return;
    const validation = validateSongFields(fields, mode);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) {
      setError('Please check the highlighted details.');
      focusInvalid(validation);
      return;
    }
    if (fields.email_address_check) {
      setError('Your message could not be sent. Please try again.');
      return;
    }
    const request = { mode, controller: new AbortController(), timedOut: false, timeout: null };
    requestRef.current = request;
    request.timeout = setTimeout(() => {
      request.timedOut = true;
      request.controller.abort();
    }, SONG_REQUEST_TIMEOUT_MS);
    setPending(true);
    try {
      if(request.mode==='song'){
        const response=await fetch('/api/christmas-contenders',{cache:'no-store',signal:request.controller.signal});
        const latest=await response.json();
        if(!response.ok||!latest.schedule)throw new SongSubmissionError('Unable to check song submissions. Please try again.');
        setSeason(latest);
        if((latest.competition===SEASON_2027||season?.competition===SEASON_2027)&&!acceptingSongs(latest.schedule,Date.parse(latest.serverNow))){
          throw new SongSubmissionError('Christmas Contenders submissions are closed.');
        }
      }
      await submitSong(fields, request.controller.signal, request.mode);
      if (requestRef.current !== request) return;
      request.controller.signal.throwIfAborted();
      // Consume any address change made while pending without replacing the
      // accepted confirmation with a fresh form. Later navigation still works.
      lastRequestedMode.current = latestRequestedMode.current;
      setAccepted(true);
      setFields(emptySongFields);
    } catch (failure) {
      if (requestRef.current !== request) return;
      if (failure instanceof SongSubmissionError) {
        setErrors(failure.fieldErrors);
        setError(failure.message);
        focusInvalid(failure.fieldErrors);
      } else {
        setError(request.timedOut
          ? 'Brevo took too long to respond, so we couldn’t confirm acceptance. Your entries are still here; please try again.'
          : 'We couldn’t confirm your message with Brevo. Check your connection and try again; your entries are still here.');
      }
    } finally {
      clearTimeout(request.timeout);
      if (requestRef.current === request) {
        requestRef.current = null;
        setPending(false);
      }
    }
  };

  const field = (name, label, options = {}) => {
    const id = `song-${name.replace(':', '-')}`;
    const describedBy = [options.help, errors[name] && `${id}-error`].filter(Boolean).join(' ') || undefined;
    const props = {
      id, name, value: fields[name], onChange: event => onChange(name, event.target.value),
      required: !options.optional, readOnly: pending, autoComplete: options.autocomplete,
      maxLength: options.limit, placeholder: options.placeholder, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': describedBy,
      min: options.min, max: options.max,
    };
    return <div className="song-field">
      <label htmlFor={id}>{label}{!options.optional && <span aria-hidden="true"> *</span>}</label>
      {options.type === 'date' ? <div className="song-date-field">
        <input {...props} type="text" placeholder="DD/MM/YYYY"
          value={/^\d{4}-\d{2}-\d{2}$/.test(fields[name]) ? formatUkDate(fields[name]) : fields[name]}
          onChange={event => onChange(name, event.target.value.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1'))} />
        <label className="song-date-picker"><span aria-hidden="true">📅</span>
          <input type="date" lang="en-GB" aria-label="Choose from calendar" disabled={pending || uploading}
            min={options.min} max={options.max} value={/^\d{4}-\d{2}-\d{2}$/.test(fields[name]) ? fields[name] : ''}
            onChange={event => onChange(name, event.target.value)} />
        </label>
      </div> : options.textarea ? <textarea {...props} rows={5} /> : <input {...props} type={options.type || 'text'} />}
      {errors[name] && <p className="song-field-error" id={`${id}-error`}>{errors[name]}</p>}
    </div>;
  };

  return (
    <main className="submit-song-page">
      <div className="submit-hero starry-bg">
        <div className="submit-hero-content">
          <h1 className="submit-title gold-text">{isSong ? 'Submit a song to Santa Radio' : isSponsorship ? 'Christmas sponsorship enquiry' : 'Get in touch with Santa Radio'}</h1>
          <div className="submit-body" onFocusCapture={keepFocusVisible}>
            <fieldset className="contact-modes" disabled={pending || uploading}>
              <legend>What are you contacting us about?</legend>
              <div className="contact-mode-options">
                <label><input type="radio" name="contact-mode" value="general" checked={mode === 'general'}
                  onChange={() => changeMode('general')} /> General enquiry</label>
                <label><input type="radio" name="contact-mode" value="song" checked={isSong}
                  onChange={() => changeMode('song')} /> Song submission</label>
                <label><input type="radio" name="contact-mode" value="sponsorship" checked={isSponsorship}
                  onChange={() => changeMode('sponsorship')} /> Christmas sponsorship</label>
              </div>
            </fieldset>
            {isSong ? <>
            <p>Have a Christmas recording you’d like us to consider? Upload your MP3 and square artwork below.</p>
            <section className="song-requirements" aria-labelledby="song-requirements-title">
              <h2 id="song-requirements-title">Before you send your song</h2>
              <p>Please include <strong>the following details</strong> before submitting:</p>
              <ul id="song-requirements-checklist">
                <li>Artist name</li>
                <li>Song title</li>
                <li>Your MP3 and Square Artwork</li>
                <li>A short bio or description</li>
                <li>A link to any promotion of Santa Radio</li>
              </ul>
              <p>Keep your message within 500 characters. Artist, title, uploads and confirmations do not count towards this limit. Please check that all links work before sending, and no A.I. songs.</p>
            </section>
            <p>Submissions are considered for airplay, but sending a song does not guarantee a playlist place or an individual reply.</p>
            <p>{season?.competition===SEASON_2027&&!takingEntries&&<strong>Song submissions are currently closed. </strong>}We screen lyrics for explicit content and family suitability before approving any entry. Your files are reviewed before we decide to feature the song. {takingEntries?'We’re accepting 2027 submissions for ':'General song submissions do not enter the competition while entries are closed for '} <Link to="/christmas-contenders">Christmas Contenders</Link>.</p>
            </> : isSponsorship ? <>
              <section className="sponsorship-offer" aria-labelledby="sponsorship-offer-title">
                <p className="sponsorship-offer__eyebrow">The {sponsorshipPackage.year} Christmas package</p>
                <h2 id="sponsorship-offer-title">{sponsorshipPackage.price} · {formatUkDate(sponsorshipPackage.start)}–{formatUkDate(sponsorshipPackage.end)}</h2>
                <ul>
                  <li>Two recorded sponsor mentions each hour, 24/7 through {formatUkDate(sponsorshipPackage.end)}.</li>
                  <li>A linked sponsor banner on every Santa Radio website page.</li>
                  <li>Branding on participating apps’ launch or splash screens.</li>
                </ul>
                <p>A full 61-day campaign schedules 2,928 on-air broadcasts. Audience impressions are measured separately. A later start date means fewer scheduled broadcasts. Launch timing and campaign assets are agreed with the sponsor.</p>
              </section>
              <aside className="sponsorship-evidence" aria-labelledby="sponsorship-evidence-title">
                <h2 id="sponsorship-evidence-title">Historical figures</h2>
                <p>Google Analytics recorded approximately 65,000 active website users in 2025.</p>
                <p>Apple’s Lifetime Units report, viewed 28/10/2026, showed approximately 247,000 combined lifetime units across Santa Radio iOS/tvOS/watchOS, Santa Radio macOS, Christmas Radio UK and Fireplace Christmas Radio. The total counts cumulative app acquisitions. Unique and active listener figures are separate measures.</p>
              </aside>
              <p>Share your brand, website, campaign and preferred launch date below. Sending an enquiry does not confirm a booking.</p>
            </> : <p>For press and corporate enquiries, feedback or suggestions, send us your details and message below.</p>}
            {accepted ? <div className="song-form-success" role="status" tabIndex={-1} ref={successRef}>
              <h2>{isSong ? 'Thank you for your song submission' : isSponsorship ? 'Thank you for your sponsorship enquiry' : 'Thank you for your enquiry'}</h2>
              <p>{isSong
                ? "We've accepted your submission for Santa Radio to consider. This is not a promise of airplay or a reply."
                : isSponsorship
                  ? 'Brevo has accepted your enquiry. This does not confirm delivery to Santa Radio’s inbox or mean a sponsorship has been booked.'
                  : "Santa can't answer every message but rest assured it will be read by Head Elf at the very least."}</p>
              {isSong ? <Link to="/christmas-music">Explore Christmas music</Link>
                : <a href="https://www.santaradio.co.uk/">Return to Santa Radio</a>}
            </div> : <form className="song-submission-form" ref={formRef} onSubmit={onSubmit} noValidate aria-busy={pending}>
              <p className="song-guidance">Fields marked * are required.</p>
              {isSponsorship && field('sponsorBrand', 'Company or brand', { autocomplete: 'organization', limit: 80 })}
              <div className="song-form-grid">
                {field('FIRSTNAME', isSponsorship ? 'Contact first name' : 'First name', { autocomplete: 'given-name', limit: 200 })}
                {field('LASTNAME', isSponsorship ? 'Contact surname' : 'Surname', { autocomplete: 'family-name', limit: 200 })}
              </div>
              {field('EMAIL', 'Email address', { autocomplete: 'email', type: 'email' })}
              {isSong && <div className="song-form-grid">
                {field('SONG_ARTIST', 'Artist', { limit: 200 })}
                {field('SONG_TITLE', 'Title', { limit: 200 })}
              </div>}
              {isSponsorship && field('sponsorWebsite', 'Brand website', {
                type: 'url', autocomplete: 'url', limit: 200, placeholder: 'https://example.com',
              })}
              {isSponsorship ? <>
                <p className="song-guidance" id="sponsorship-campaign-help">Briefly describe the product or campaign you would like to promote.</p>
                {field('sponsorCampaign', 'Product or campaign description', {
                  textarea: true, limit: 220, help: 'sponsorship-campaign-help song-message-count',
                })}
                {field('sponsorLaunchDate', 'Preferred launch date', {
                  type: 'date', autocomplete: 'off', limit: 10,
                  min: sponsorshipPackage.start, max: sponsorshipPackage.end,
                })}
                <p className="song-character-count" id="song-message-count">
                  {buildSponsorshipMessage(fields).length} / 500 characters sent to Brevo
                </p>
              </> : <>
                {field('SONG_REQUEST', 'Message', { textarea: true, limit: 500, help: 'song-message-help song-message-count' })}
                <p className="song-guidance" id="song-message-help">{isSong
                  ? 'Keep your message within 500 characters. Artist, title, uploads and confirmations do not count towards this limit. Check your links work.'
                  : 'Tell us about your enquiry. Keep your message within 500 characters and share only necessary details.'}</p>
                <p className="song-character-count" id="song-message-count" aria-live="polite">{fields.SONG_REQUEST.length} / 500 characters</p>
              </>}
              {isSong && <>

                {['audioLink','artworkLink'].map(name=><SongMediaField key={name} audio={name==='audioLink'} value={fields[name]} artist={fields.SONG_ARTIST} title={fields.SONG_TITLE}
                  onChange={value=>onChange(name,value)} busy={pending || uploading} onBusy={setUploading} error={errors[name]}/>)}
                <label className="song-criteria-label" htmlFor="song-noAi"><input id="song-noAi" type="checkbox" name="noAi" checked={fields.noAi === true} disabled={pending || uploading}
                  required aria-invalid={Boolean(errors.noAi)} aria-describedby={errors.noAi ? 'song-noAi-error' : undefined}
                  onChange={event => onChange('noAi', event.target.checked)} /> No A.I. was used to create this song.</label>
                {errors.noAi && <p id="song-noAi-error" className="song-field-error">{errors.noAi}</p>}
                <label className="song-criteria-label"><input type="checkbox" name="hostPermission" checked={fields.hostPermission} disabled={pending || uploading}
                  required aria-invalid={Boolean(errors.hostPermission)} aria-describedby={errors.hostPermission ? 'song-permission-error' : undefined}
                  onChange={event => onChange('hostPermission', event.target.checked)} /> Santa Radio has permission to host and broadcast this recording and use its artwork.</label>
                {errors.hostPermission && <p id="song-permission-error" className="song-field-error">{errors.hostPermission}</p>}
              </>}
              {isSong && <div className="song-criteria-field">
                <label className="song-criteria-label" htmlFor="song-criteriaMet">
                  <input id="song-criteriaMet" name="criteriaMet" type="checkbox"
                    checked={fields.criteriaMet === true}
                    onChange={event => onChange('criteriaMet', event.target.checked)}
                    required disabled={pending || uploading} aria-invalid={Boolean(errors.criteriaMet)}
                    aria-describedby={`song-requirements-checklist${errors.criteriaMet ? ' song-criteriaMet-error' : ''}`} />
                  <span>Have you met the criteria?</span>
                </label>
                {errors.criteriaMet && <p className="song-field-error" id="song-criteriaMet-error">{errors.criteriaMet}</p>}
              </div>}
              <div className="song-honeypot" aria-hidden="true">
                <label htmlFor="song-website">Leave this field empty</label>
                <input id="song-website" name="email_address_check" type="text" tabIndex={-1} autoComplete="off"
                  value={fields.email_address_check} onChange={event => onChange('email_address_check', event.target.value)} />
              </div>
              <input type="hidden" name="locale" value="en" />
              <p className="song-privacy">{isSong
                ? 'Your name, email, artist, title, message, media links, no-A.I. declaration and rights confirmation are sent privately via Brevo. Uploaded files are stored privately.'
                : isSponsorship
                  ? 'Your contact name, email, brand, website, preferred launch date and campaign description are sent via Brevo as your enquiry.'
                  : 'Your name, email and message are sent via Brevo to handle your enquiry.'} Read our <Link to="/privacy-policy">privacy policy</Link>.</p>
              {error && <p className="song-form-alert" role="alert">{error}</p>}
              <button className="song-submit-button" type="submit" disabled={pending || uploading || (isSong && season?.competition===SEASON_2027 && !takingEntries)}>{pending
                ? (isSong ? 'Submitting your song…' : isSponsorship ? 'Sending your sponsorship enquiry…' : 'Sending your enquiry…')
                : (isSong ? 'Submit song' : isSponsorship ? 'Send sponsorship enquiry' : 'Send enquiry')}</button>
              {pending && <p className="song-pending" role="status">Waiting for Brevo to confirm acceptance. Please don’t submit again.</p>}
            </form>}
          </div>
        </div>
      </div>
    </main>
  );
}
