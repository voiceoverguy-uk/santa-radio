import { Link } from 'react-router-dom';
import { BESPOKE_MESSAGES_PATH } from '../lib/messageMakerOffers.js';
import { santaNameDisplay } from '../lib/santaNameSearch.js';
import { useEffect, useId, useRef, useState } from 'react';
import useBrowserSantaNameSearch from './useBrowserSantaNameSearch.js';
import { selectSantaRecipient } from './useSantaRecipient.js';
import { nameError } from '../naughty-or-nice/checkerLogic.js';
import { BLOCKED_NAME_NOTE } from '../lib/nameLanguage.js';

export default function HeroNameChecker({ blackFriday = false, promoteBespoke = false, searchFirst = false, onContinue, onSelectedNameChange, onCheckNaughtyNice }) {
  const id = useId();
  const [name, setName] = useState('');
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    onSelectedNameChange?.(selected?.name || '');
  }, [selected, onSelectedNameChange]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [validation, setValidation] = useState('');
  const inputRef = useRef(null);
  const interacted = useRef(false);
  useEffect(() => {
    const input = inputRef.current;
    if (!input?.closest('.home-page')) return;
    const viewport = window.visualViewport;
    // The iOS keyboard can pan the page even when its layout width is correct.
    // Never fight deliberate zoom or Safari's vertical caret positioning.
    const atNormalScale = () => !viewport || Math.abs(viewport.scale - 1) < 0.01;
    const recenter = () => {
      if (atNormalScale() && window.scrollX !== 0) {
        window.scrollTo({left: 0, top: window.scrollY, behavior: 'instant'});
      }
    };
    let start;
    const remember = event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    };
    const preventSidewaysPan = event => {
      if (!start || !event.cancelable || event.touches.length !== 1 || !atNormalScale()) return;
      const point = event.touches[0];
      if (Math.abs(point.clientX - start.clientX) > Math.abs(point.clientY - start.clientY)) {
        event.preventDefault();
      }
    };
    const focus = () => {
      if (!window.matchMedia("(max-width: 1024px), (pointer: coarse)").matches) return;
      recenter();
      window.addEventListener('scroll', recenter, {passive: true});
      viewport?.addEventListener('resize', recenter);
      viewport?.addEventListener('scroll', recenter);
      document.addEventListener('touchstart', remember, {passive: true});
      document.addEventListener('touchmove', preventSidewaysPan, {passive: false});
    };
    const blur = () => {
      start = null;
      window.removeEventListener('scroll', recenter);
      viewport?.removeEventListener('resize', recenter);
      viewport?.removeEventListener('scroll', recenter);
      document.removeEventListener('touchstart', remember);
      document.removeEventListener('touchmove', preventSidewaysPan);
    };
    input.addEventListener('focus', focus);
    input.addEventListener('blur', blur);
    if (document.activeElement === input) focus();
    return () => {
      blur();
      input.removeEventListener('focus', focus);
      input.removeEventListener('blur', blur);
    };
  }, []);
  useEffect(() => {
    // Browsers can restore form DOM independently of controlled React state.
    // Reconcile on mount and after initial pageshow, never on bfcache return
    // or after deliberate entry (pageshow can wait for slow page resources).
    let frame;
    const reset = () => {
      if (interacted.current) return;
      if (inputRef.current) inputRef.current.value = '';
      setName('');
      setSelected(null);
      setOpen(false);
      setActive(-1);
      setValidation('');
    };
    const shown = event => {
      if (event.persisted) return;
      reset();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reset);
    };
    reset();
    frame = requestAnimationFrame(reset);
    window.addEventListener('pageshow', shown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', shown);
    };
  }, []);
  const search = useBrowserSantaNameSearch(name);
  const options = search.records;
  const expanded = open && options.length > 0 && !search.loading && !search.error;
  const choose = record => {
    if (search.blocked || !options.includes(record)) return;
    if (promoteBespoke) selectSantaRecipient(record.name);
    interacted.current = true;
    setValidation('');
    setName(santaNameDisplay(record.name));
    setSelected(record);
    setOpen(false);
    setActive(-1);
  };
  const status = search.blocked ? BLOCKED_NAME_NOTE
    : selected ? `Yes! Santa can record for ${santaNameDisplay(selected.name)} right now.`
    : search.loading ? 'Checking Santa’s recorded names…'
      : search.error ? search.error
        : name.trim().length === 1 ? 'Enter at least two letters to search Santa’s recorded names.'
        : search.warning ? 'The full recorded-name list could not be checked. Available suggestions may be incomplete; please retry.'
        : name.trim() && !options.length
          ? 'We haven’t found that spelling. Try a shorter name or another spelling.'
          : name.trim() ? `${options.length} matching ${options.length === 1 ? 'name' : 'names'}. Choose a name from the list.`
            : '';
  const describedBy = status || validation || search.blocked ? `${id}-status` : undefined;

  return <section className="hero-name-checker" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>{blackFriday ? 'START WITH 50% OFF A MESSAGE FROM SANTA' : promoteBespoke
      ? <span className="hero-name-checker__headline">{searchFirst && 'A '}PERSONALISED <strong>HUMAN</strong><br />MESSAGE FROM SANTA</span>
      : <>START WITH A <span className="hero-name-checker__free-glow">FREE MESSAGE</span> <br />FROM SANTA</>}</h2>
    {promoteBespoke && !blackFriday && <>
      <div className="hero-name-checker__offer">
        <strong className="hero-name-checker__price">ONLY £5</strong>
        <span className="hero-name-checker__certificate">
          <svg viewBox="0 0 40 48" aria-hidden="true">
            <path fill="#b82329" stroke="#efb951" d="M10 25 5 46l8-5 4 6 4-19 4 19 4-6 7 5-6-21Z"/>
            <path fill="#e8ad43" stroke="#ffe6a1" d="m20 1 5 3 6 .5 2.5 5 4.5 4-1 6 1 6-5 3-2 5-6 1-5 3-5-3-6-1-2-5-5-3 1-6-1-6 5-4 2-5 6-.5Z"/>
            <circle cx="20" cy="19" r="13" fill="#8e101c" stroke="#fff1b6" strokeWidth="2"/>
            <path d="m13 19 5 5 9-10" stroke="#ffe9a0" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>Free <span className="nice-list-name">Nice List</span> certificate<small>Included for kids</small></span>
        </span>
      </div>
      {searchFirst && <p className="hero-name-checker__voice">Hear the real Santa say their name in a personalised video.</p>}
      <div className="hero-heard-on">
        <span>The real Santa, as heard on</span>
        <div>
          <img src="/images/bbc-radio-2.svg" alt="BBC Radio 2" width="64" height="27" />
          <img src="/images/heart-uk.webp" alt="Heart UK" width="61" height="22" />
          <img src="/images/capital-radio.webp" alt="Capital" width="67" height="32" />
          <img src="/images/boomradio-logo.jpg" alt="Boom Radio" width="54" height="29" />
          <img src="/images/cbeebies-logo.png" alt="CBeebies" width="68" height="29" />
        </div>
        <span>and a whole load more!</span>
      </div>
    </>}
    <form noValidate onSubmit={event => {
      event.preventDefault();
      if (blackFriday) return;
      interacted.current = true;
      if (search.blocked) {
        setSelected(null);
        setValidation('');
        setOpen(false);
        setActive(-1);
        inputRef.current?.focus({ preventScroll: true });
        return;
      }
      if (!selected) {
        setValidation(name.trim()
          ? search.error || search.warning || (search.loading
            ? 'Hang on! Just asking Head Elf.'
            : 'Please choose one of Santa’s recorded names from the list.')
          : 'Please enter a child’s name, then choose a suggestion.');
        inputRef.current?.focus({ preventScroll: true });
        setOpen(true);
        return;
      }
      setValidation('');
      onContinue(selected.name);
    }}>
      <label htmlFor={id}>{searchFirst ? 'First name' : 'Child’s first name'}</label>
      <div className="hero-name-checker__picker">
        <input ref={inputRef} id={id} type="text" role="combobox" value={name}
          placeholder="Start typing a name…" autoComplete="off" autoCapitalize="words"
          spellCheck={false} maxLength={80} aria-autocomplete="list" aria-expanded={expanded}
          aria-controls={expanded ? `${id}-options` : undefined}
          aria-activedescendant={expanded && active >= 0 && options[active] ? `${id}-option-${active}` : undefined}
           aria-describedby={describedBy}
          aria-invalid={search.blocked || !!validation}
          onChange={event => { interacted.current = true; setName(event.target.value.replace(/^(\s*)(\p{L})/u, (_, space, letter) => space + letter.toLocaleUpperCase())); setSelected(null); setValidation(''); setActive(-1); setOpen(true); }}
          onFocus={() => { if (!selected) setOpen(true); }}
          onBlur={() => { setOpen(false); }}
          onKeyDown={event => {
            interacted.current = true;
            if (event.key === 'Escape') { setOpen(false); setActive(-1); }
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
              event.preventDefault(); setOpen(true);
              const next = active < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
                : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
              setActive(next);
              requestAnimationFrame(() => document.getElementById(`${id}-option-${next}`)?.scrollIntoView({ block: 'nearest' }));
            }
            if (event.key === 'Enter' && expanded && active >= 0 && options[active]) {
              event.preventDefault(); choose(options[active]);
            }
          }} />
        {expanded && <ul id={`${id}-options`} role="listbox" aria-label="Matching recorded names">
          {options.map((record, index) => <li key={record.id} id={`${id}-option-${index}`}
            role="option" aria-selected={active === index}
            // Commit on click so the option is still under the finger when
            // the browser dispatches the tap, even if the button replaces it.
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose(record)}>
            {santaNameDisplay(record.name)}{record.variant && <small> — {record.variant}</small>}
          </li>)}
        </ul>}
      </div>
      <p className={`hero-name-checker__status${search.blocked || validation ? ' hero-name-checker__status--error' : searchFirst && selected ? ' hero-name-checker__status--confirmed' : ''}`} id={`${id}-status`} role="status" aria-live="polite" aria-atomic="true">{search.blocked ? BLOCKED_NAME_NOTE : validation || status}</p>
      {selected && search.warning && <p role="status">{search.warning}</p>}
      {(search.error || search.warning) && <button type="button" className="hero-name-checker__retry" onClick={() => {
        setOpen(true);
        inputRef.current?.focus({ preventScroll: true });
        search.refresh();
      }}>Retry name search</button>}
      {blackFriday ? <Link className="btn-red hero-name-checker__submit" to={BESPOKE_MESSAGES_PATH}>CREATE YOUR SANTA MESSAGE</Link>
        : (!searchFirst || (selected && !search.blocked)) && <button className="btn-red hero-name-checker__submit" type="submit">{searchFirst ? `Let’s get Santa recording for ${santaNameDisplay(selected.name)}!` : promoteBespoke ? 'Explore Santa messages →' : 'Create my free Santa message →'}</button>}
      {!blackFriday && onCheckNaughtyNice && !nameError(name) && !search.blocked && <button
        className="hero-name-checker__nice" type="button" onClick={() => {
          setOpen(false);
          onCheckNaughtyNice(name.trim());
        }}>Check Naughty or Nice →</button>}
    </form>
  </section>;
}
