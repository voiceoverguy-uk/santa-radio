import { resultsPlayable,votingPaused,defaultSchedule,acceptingSongs,SEASON_2026,SEASON_2027 } from '../lib/contenderPlayback.js';
import PageSeo from '../seo/PageSeo.jsx';
import { contenderShareUrl, contenderShareMetadata } from '../lib/contenderShare.js';
import ContenderSocialIcon from '../components/ContenderSocialIcon.jsx';
import contenderDisplay from '../lib/contender-display.json';
import { formatUkDate, ukDateFields } from '../lib/ukDates.js';
import ContenderPictureDownload from '../components/ContenderPictureDownload.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRadio } from '../components/RadioProvider.jsx';
import ContenderWaveformPlayer from '../components/ContenderWaveformPlayer.jsx';
import { WinnerBadge } from '../components/ContenderWinner.jsx';
import { votingStatus } from '../lib/contenders.js';
import { createContenderOrdering, sortContendersByVotes } from '../lib/contender-order.js';
import './ChristmasContenders.css';

const API = '/api/christmas-contenders';
const ATTEMPT_KEY = 'santa-radio-contender-attempt-v1';
const REQUEST_TIMEOUT = 10_000;
const POLL_INTERVAL = 30_000;
const contenderUrl = contenderShareUrl;

function dateLabel(value) {
  if (!value) return 'Date to be confirmed';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date to be confirmed';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', ...ukDateFields,
    hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short',
  }).format(date);
}

function countdownLabel(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
}

function makeAttemptId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function votingCloseLabel(value) {
  if (!value || Number.isNaN(Date.parse(value))) return 'Date to be confirmed';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', weekday: 'long',
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).formatToParts(new Date(value));
  const part = type => parts.find(item => item.type === type)?.value || '';
  const minutes = part('minute') === '00' ? '' : ':' + part('minute');
  return `${part('weekday')} ${formatUkDate(value)} at ${part('hour')}${minutes}${part('dayPeriod').toLowerCase()} UK time`;
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT);
  const abortFromCaller = () => controller.abort();
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  try {
    const response = await fetch(url, { ...options, signal: controller.signal, headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    } });
    let body;
    try { body = await response.json(); } catch { body = {}; }
    if (!response.ok && !(options.method === undefined && body.ready === false && Array.isArray(body.entries))) {
      const error = new Error(body.error || 'We could not complete that request. Please try again.');
      error.status = response.status;
      throw error;
    }
    return body;
  } catch (error) {
    if (timedOut && !options.signal?.aborted) {
      const timeoutError = new Error('The request timed out. Its status is uncertain. Reload the ballot status before trying again.');
      timeoutError.uncertain = true;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export default function ChristmasContenders() {
  const radio = useRadio();
  const [data, setData] = useState(null);
  const [entries, setEntries] = useState([]);
  const [orderMode, setOrderMode] = useState('random');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [serverOffset, setServerOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [email, setEmail] = useState('');
  const [verification, setVerification] = useState(null);
  const [code, setCode] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [selectedEntryId, setSelectedEntryId] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);
  const [ballotUsed, setBallotUsed] = useState(false);
  const [ballotStatus, setBallotStatus] = useState(null);
  const demoAttempt = useRef(null);
  const entryOrdering = useRef(null);
  const [shareFeedback, setShareFeedback] = useState('');
  const [manualShare, setManualShare] = useState('');
  const audioRefs = useRef(new Map());
  const audioCallbacks = useRef(new Map());
  const activeAudio = useRef(null);
  const requestRef = useRef(null);
  const pollRequest = useRef(null);
  const radioRef = useRef(radio);
  const alive = useRef(true);
  const hashTimer = useRef(null);
  const ballotStatusRef = useRef(ballotStatus);
  const repeatTestStartedRef = useRef(false);
  ballotStatusRef.current = ballotStatus;
  radioRef.current = radio;

  const audioRefFor = id => {
    if (!audioCallbacks.current.has(id)) audioCallbacks.current.set(id, element => {
      if (element) audioRefs.current.set(id, element);
      else {
        const previous = audioRefs.current.get(id);
        previous?.pause();
        radioRef.current?.releaseContender?.(previous);
        audioRefs.current.delete(id);
      }
    });
    return audioCallbacks.current.get(id);
  };

  const lastSeason=useRef(null);
  const load = useCallback(async (initial = false) => {
    if (initial && alive.current) setLoading(true);
    pollRequest.current?.abort();
    const controller = new AbortController();
    pollRequest.current = controller;
    try {
      const next = await fetchJson(API, { signal: controller.signal });
      if (!alive.current) return;
      if(next.competition && lastSeason.current && lastSeason.current!==next.competition){window.location.reload();return;}
      if(next.competition)lastSeason.current=next.competition;
      setData(next);
      if (!entryOrdering.current) entryOrdering.current = createContenderOrdering();
      setEntries(entryOrdering.current(Array.isArray(next.entries) ? next.entries : []));
      setServerOffset(new Date(next.serverNow).getTime() - Date.now());
      setLoadError('');
      const viewerBallot = next.viewerBallot;
      if (viewerBallot) {
        const previous = ballotStatusRef.current;
        const staleRepeatConfirmation = next.settings?.repeatDemo === true
          && repeatTestStartedRef.current
          && viewerBallot.state === 'confirmed'
          && viewerBallot.reference !== previous?.reference;
        if (!staleRepeatConfirmation) {
          ballotStatusRef.current = viewerBallot;
          setBallotStatus(viewerBallot);
          if (viewerBallot.state === 'confirmed' || viewerBallot.state === 'invalidated') {
            setBallotUsed(next.realVotingEnabled || viewerBallot.state === 'invalidated' || next.settings?.repeatDemo !== true);
            if (viewerBallot.state === 'confirmed' && viewerBallot.reference === previous?.reference) repeatTestStartedRef.current = false;
            setMessage(current => current?.type === 'success' ? current : {
              type: viewerBallot.state === 'confirmed' ? 'success' : 'duplicate',
              text: viewerBallot.state === 'confirmed'
                ? (next.realVotingEnabled ? (() => { const voted = next.entries?.find(entry => entry.id === viewerBallot.entryId); return voted ? `Thanks — your vote for ${voted.artist} — ${voted.title} is in!` : 'Thanks — your vote is in!'; })() : 'Test vote recorded.')
                : 'This vote can’t be used again.',
            });
          } else if (viewerBallot.state === 'pending' && ['sending', 'unknown'].includes(viewerBallot.delivery)) {
            repeatTestStartedRef.current = false;
            setBallotUsed(false);
            setMessage({ type: 'pending', text: 'Your vote is still being checked. Please wait before trying again.' });
          } else if (viewerBallot.state === 'pending') {
            repeatTestStartedRef.current = false;
            setBallotUsed(false);
            setMessage(viewerBallot.delivery === 'failed'
              ? { type: 'error', text: 'That vote didn’t go through. Please try again.' }
              : null);
          }
        }
      }
    } catch (error) {
      if (!alive.current || error.name === 'AbortError') return;
      setLoadError('Please try again in a moment.');
    } finally {
      if (pollRequest.current === controller) pollRequest.current = null;
      if (alive.current && initial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    // Discard the legacy saved ordering; never read or reuse it.
    try { window.sessionStorage.removeItem('santa-radio-contender-order-v1'); } catch { /* storage is optional */ }
    load(true);
    let timer;
    const poll = () => {
      if (!alive.current) return;
      if (document.visibilityState === 'visible') load(false);
      timer = setTimeout(poll, POLL_INTERVAL);
    };
    timer = setTimeout(poll, POLL_INTERVAL);
    const visibility = () => {
      if (document.visibilityState === 'visible') load(false);
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      clearTimeout(hashTimer.current);
      document.removeEventListener('visibilitychange', visibility);
      requestRef.current?.abort();
      pollRequest.current?.abort();
      audioRefs.current.forEach(audio => {
        if (!audio.paused) audio.pause();
        radioRef.current?.releaseContender?.(audio);
      });
      audioRefs.current.clear();
      activeAudio.current?.pause();
      radioRef.current?.releaseContender?.(activeAudio.current);
      activeAudio.current = null;
    };
  }, [load]);

  useEffect(() => {
    const ticker = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(ticker);
  }, []);

  const focusHashEntry = useCallback(() => {
    let id;
    try { id = window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : new URLSearchParams(window.location.search).get('song'); } catch { return; }
    if (!id) return;
    clearTimeout(hashTimer.current);
    hashTimer.current = setTimeout(() => {
      const card = document.getElementById(id);
      if (!card || !card.classList.contains('contender-card')) return;
      card.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
      card.classList.add('contender-card--highlight');
      window.setTimeout(() => card.classList.remove('contender-card--highlight'), 3000);
    }, 80);
  }, []);

  useEffect(() => {
    focusHashEntry();
    window.addEventListener('hashchange', focusHashEntry);
    return () => window.removeEventListener('hashchange', focusHashEntry);
  }, [focusHashEntry, entries.length]);

  const stopOtherAudio = audio => {
    audioRefs.current.forEach(other => {
      if (other !== audio && !other.paused) {
        other.pause();
        radioRef.current?.releaseContender?.(other);
      }
    });
  };

  const claimContenderAudio = useCallback(audio => {
    stopOtherAudio(audio);
    activeAudio.current = audio;
    radioRef.current?.claimContender?.(audio);
  }, []);

  const releaseContenderAudio = useCallback(audio => {
    radioRef.current?.releaseContender?.(audio);
    if (activeAudio.current === audio) activeAudio.current = null;
  }, []);

  const shareEntry = async entry => {
    const url = new URL(contenderUrl(entry));
    const shareData = { title: `${entry.artist} — ${entry.title}`, url: url.toString() };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setShareFeedback(`Link shared for ${entry.title}.`);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareFeedback(`Link copied for ${entry.title}.`);
      setManualShare('');
    } catch {
      setManualShare(url.toString());
      setShareFeedback('Copy the link below to share this contender.');
    }
  };

  const sharedId = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('song');
  const sharedEntry = entries.find(entry => entry.mode === 'live' && entry.id === sharedId);
  const displayedEntries = orderMode === 'votes' ? sortContendersByVotes(entries) : entries;

  const randomiseEntries = () => {
    entryOrdering.current = createContenderOrdering();
    setEntries(current => entryOrdering.current(current));
    setOrderMode('random');
  };

  const chooseEntry = entryId => {
    if (pending || alreadyUsed || unresolved) return;
    setSelectedEntryId(entryId);
    setVerification(null); setCode('');
    requestAnimationFrame(() => {
      const ballot = document.getElementById('shared-ballot');
      ballot?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block:'center'});
      ballot?.focus({preventScroll:true});
    });
    setMessage(current => current?.type === 'error' ? null : current);
  };

  const startBallot = async event => {
    event.preventDefault();
    if (data?.realVotingEnabled) return submitLiveVote(event);
    if (pending || alreadyUsed || unresolved || !demoAvailable || !email.trim() || selectedEntry?.mode !== 'demo') return;
    const form = event.currentTarget;
    const website = form.elements.namedItem('website')?.value || '';
    if (repeatDemo && !demoAttempt.current) {
      try {
        demoAttempt.current = window.sessionStorage.getItem(ATTEMPT_KEY);
        if (!demoAttempt.current) {
          demoAttempt.current = makeAttemptId();
          window.sessionStorage.setItem(ATTEMPT_KEY, demoAttempt.current);
        }
      } catch {
        demoAttempt.current = makeAttemptId();
      }
    }
    const snapshot = {
      selectedEntryId: String(selectedEntry.id),
      mode: selectedEntry.mode,
      email: email.trim(),
      marketingOptIn,
      website,
      ...(repeatDemo ? { attemptId: demoAttempt.current } : {}),
    };
    setPending(true);
    setMessage(null);
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const result = await fetchJson(API, {
        method: 'POST', signal: controller.signal,
        body: JSON.stringify({
          action: 'submit', mode: 'demo', entryId: snapshot.selectedEntryId,
          email: snapshot.email,
          website: snapshot.website,
          ...(snapshot.attemptId ? { attemptId: snapshot.attemptId } : {}),
          marketingOptIn: snapshot.marketingOptIn,
        }),
      });
      if (!alive.current) return;
      if (result.state === 'already-voted') {
        setBallotUsed(true);
        setMessage({ type: 'duplicate', text: 'You’ve already voted.' });
      } else if (result.state === 'pending' && result.delivery !== 'failed') {
        const status = { state: 'pending', delivery: result.delivery || 'unknown', reference: result.reference || '' };
        ballotStatusRef.current = status;
        setBallotStatus(status);
        setMessage({ type: 'pending', text: 'Your vote is still being checked. Please wait before trying again.' });
      } else if (result.state === 'pending' && result.delivery === 'failed') {
        const status = { state: 'pending', delivery: 'failed', reference: result.reference || '' };
        ballotStatusRef.current = status;
        setBallotStatus(status);
        setMessage({ type: 'error', text: 'That vote didn’t go through. Please try again.' });
      } else if (result.state === 'success') {
        const status = { state: 'confirmed', delivery: result.delivery, reference: result.reference || '' };
        ballotStatusRef.current = status;
        setBallotStatus(status);
        setBallotUsed(!repeatDemo);
        setMessage({ type: 'success', text: snapshot.mode === 'live' ? 'Thanks—your vote is in!' : 'Test vote recorded.' });
        repeatTestStartedRef.current = false;
      } else {
        setMessage({ type: 'error', text: 'We couldn’t record your vote. Please try again.' });
      }
      await load(false);
    } catch (error) {
      if (error.name !== 'AbortError') {
        if (error.uncertain || !error.status || error.status >= 500) {
          const status = { state: 'pending', delivery: 'unknown', reference: ballotStatusRef.current?.reference || '' };
          ballotStatusRef.current = status;
          setBallotStatus(status);
          setMessage({ type: 'pending', text: 'Your vote may still be processing. Check its status before trying again.' });
          await load(false);
        } else {
          setMessage({ type: 'error', text: 'We couldn’t record your vote. Please try again.' });
        }
      }
    } finally {
      requestRef.current = null;
      if (alive.current) setPending(false);
    }
  };

  const switchVoter = async () => {
    if (pending) return;
    setPending(true);
    try {
      await fetchJson(API, {method:'POST',body:JSON.stringify({mode:'live',action:'switch-voter'})});
      window.location.reload();
    } catch {
      if (alive.current) {
        setMessage({type:'error',text:'We couldn’t start a new voter session. Your original vote is safe. Please try again.'});
        setPending(false);
      }
    }
  };

  const submitLiveVote = async event => {
    if (pending || alreadyUsed || votingState !== 'open' || selectedEntry?.mode !== 'live') return;
    setPending(true); setMessage(null);
    const controller = new AbortController(); requestRef.current = controller;
    try {
      const result = await fetchJson(API, {method:'POST', signal:controller.signal, body:JSON.stringify(verification
        ? {mode:'live',action:'confirm-code',verificationId:verification.id,code}
        : {mode:'live',action:'request-code',entryId:selectedEntryId,email,website:event.currentTarget.elements.namedItem('website')?.value || ''})});
      if (!alive.current) return;
      if (result.state === 'verification') {
        setVerification({id:result.verificationId, entryId:selectedEntryId}); setCode('');
        setMessage({type:'pending',text:'Check your inbox for a six-digit code. It expires in 15 minutes. Check spam too.'});
      } else if (['success','already-voted'].includes(result.state)) {
        setBallotUsed(true); setVerification(null);
        setMessage({type:'success',text:result.state === 'success' ? (() => { const voted = entries.find(entry => entry.id === verification?.entryId); return voted ? `Thanks — your vote for ${voted.artist} — ${voted.title} is in!` : 'Thanks — your vote is in!'; })() : 'You’ve already voted. Your original choice is saved.'});
        await load(false);
      }
    } catch (error) {
      if (alive.current && error.name !== 'AbortError') setMessage({type:'error',text:error.message});
    } finally { requestRef.current = null; if (alive.current) setPending(false); }
  };

  const settings = data?.settings || {};
  const repeatDemo = !data?.realVotingEnabled && settings.repeatDemo === true;
  const currentServerTime = now + serverOffset;
  const schedule=data?.schedule||defaultSchedule;
  const competition=data?.competition||SEASON_2026;
  const fresh=competition===SEASON_2027;
  const accepting=fresh&&acceptingSongs(schedule,currentServerTime);
  const rollover=data?.competition===SEASON_2026&&currentServerTime>=Date.parse(schedule.launchAt);
  useEffect(()=>{if(rollover)load(false);},[rollover,load]);
  const opens = settings.opensAt ? new Date(settings.opensAt).getTime() : NaN;
  const closes = settings.closesAt ? new Date(settings.closesAt).getTime() : NaN;
  const votingState = !data
    ? 'checking'
    : data.status === 'unavailable' || data.ready === false
      ? 'unavailable'
      : data.status === 'closed'
        ? 'closed'
        : votingStatus(settings, currentServerTime);
  const countdownTarget = votingState === 'upcoming' ? opens : votingState === 'open' ? closes : NaN;
  const remaining = countdownTarget - currentServerTime;
  const statusCopy = {
    upcoming: Number.isFinite(remaining) && remaining > 0 ? `Voting opens in ${countdownLabel(remaining)}` : 'Voting opens soon',
    open: Number.isFinite(remaining) && remaining > 0 ? `Voting closes in ${countdownLabel(remaining)}` : 'Voting is open',
    closed: 'Voting closed',
    unavailable: '',
    checking: 'Checking voting status',
  }[votingState];
  const alreadyUsed = ballotUsed || (!repeatDemo && ['confirmed', 'invalidated'].includes(data?.viewerBallot?.state));
  const unresolved = ballotStatus?.state === 'pending' && ['sending', 'unknown'].includes(ballotStatus?.delivery);
  const storageUnavailable = data?.status === 'unavailable' || data?.ready === false
    || (!data?.realVotingEnabled && data?.demoStatus === 'unavailable');
  const demoAvailable = data?.demoStatus === 'open' && data?.ready
    && !storageUnavailable && !alreadyUsed;
  const ballotAvailable = data?.realVotingEnabled ? votingState === 'open' && !alreadyUsed && !storageUnavailable : demoAvailable;
  const selectedEntry = entries.find(entry => entry.id === selectedEntryId) || null;
  const keepFocusClear = event => {
    const control = event.target;
    if (!control.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      if (!control.isConnected || document.activeElement !== control) return;
      const rect = control.getBoundingClientRect();
      const dock = document.querySelector('.radio-dock')?.getBoundingClientRect();
      if (rect.top < 120 || (dock && rect.right > dock.left && rect.left < dock.right &&
          rect.bottom > dock.top && rect.top < dock.bottom)) {
        control.scrollIntoView({block:'center',behavior:'instant'});
      }
    });
  };

  const paused=fresh && votingPaused(schedule,currentServerTime);
  const closed = votingState === 'closed' && !paused;
  useEffect(() => {
    if (closed && data?.status !== 'closed') load(false);
  }, [closed, data?.status, load]);

  if (closed) {
    const results = entries.filter(entry => entry.mode === 'live')
      .sort((a,b) => (b.total ?? -1) - (a.total ?? -1)
        || a.artist.localeCompare(b.artist, 'en-GB') || a.title.localeCompare(b.title, 'en-GB'));
    return <main className="christmas-contenders">
      <section className="contenders-hero starry-bg">
        <div className="contenders-hero__inner">
          <img className="contenders-hero__logo" src="/contenders/christmas-contenders-logo.webp" alt="Santa Radio Christmas Contenders" width="760" height="422" />
          <h1>Voting now closed</h1>
          <p className="contenders-intro">Thank you to everyone who entered and voted in Christmas Contenders {competition.slice(-4)}!</p>
          {!fresh&&<p>{Date.parse(schedule.winnersAt)<Date.parse(schedule.launchAt)&&currentServerTime<Date.parse(schedule.winnersAt)
            ? <>Songs with at least two votes can play until {dateLabel(schedule.winnersAt)}. After that, only winners can play. </>:null}
            Playback ends {dateLabel(schedule.launchAt)} UK time.</p>}
          {accepting&&<Link className="btn-red" to="/submit-a-song?mode=song">Submit your song for 2027</Link>}
        </div>
      </section>
      <div className="contenders-content">
        <h2>Confirmed votes</h2>
        {loadError && <p role="alert">{loadError}</p>}
        <ol style={{listStyle:'none', padding:0}}>
          {results.map(entry => <li key={entry.id} id={entry.anchor || entry.id} className="contender-result">
            {entry.artwork ? <img className="result-art" src={contenderDisplay.artwork[entry.artwork] || entry.artwork}
              alt="" width="68" height="68" loading="lazy" decoding="async"/> : <span className="result-art"/>}
            <div className="result-info"><strong>{entry.artist}</strong>{entry.winner && <WinnerBadge/>}<br/>{entry.title}</div>
            {resultsPlayable(entry,currentServerTime,competition,schedule) && entry.audio && <div className="result-playback">
              <ContenderWaveformPlayer src={entry.audio} waveform={contenderDisplay.waveforms[entry.audio] || entry.waveform}
                title={entry.title} artist={entry.artist} audioRef={audioRefFor(entry.id)}
                onClaim={claimContenderAudio} onRelease={releaseContenderAudio}/>
            </div>}
            <strong className="contender-vote-count">{Number.isFinite(entry.total) ? entry.total.toLocaleString('en-GB') : '—'}</strong>
          </li>)}
        </ol>
      </div>
    </main>;
  }

  return (
    <main className="christmas-contenders" onFocusCapture={keepFocusClear}>
      {sharedEntry && <PageSeo metadata={contenderShareMetadata(sharedEntry, contenderDisplay.artwork[sharedEntry.artwork] || sharedEntry.artwork)} />}
      <section className="contenders-hero starry-bg">
        <div className="contenders-hero__inner">
          <img className="contenders-hero__logo" src="/contenders/christmas-contenders-logo.webp" alt="Santa Radio Christmas Contenders" width="760" height="422" />
          <p className="contenders-kicker">Christmas Contenders · {competition.slice(-4)}</p>
          <h1>{accepting?'New submissions are open for 2027':'Five artists will join our Christmas playlist'}</h1>
          {accepting&&<Link className="btn-red" to="/submit-a-song?mode=song">Submit your song</Link>}
          {fresh&&!accepting&&<p>Song submissions are closed.</p>}
          <p className="contenders-intro">
            Approved songs will appear below. {votingState==='open'?'Listen, pick your favourite and confirm your vote by email.':'Check back when voting opens.'}
          </p>
          {votingState !== 'unavailable' && <div className={`contenders-countdown contenders-countdown--${votingState}`} role="timer" aria-live="off">
            {paused?'Voting is paused':statusCopy}
          </div>}
          {settings.closesAt&&<p className="contenders-close-note">Voting closes {votingCloseLabel(settings.closesAt)}</p>}
        </div>
      </section>

      <div className="contenders-content">
        <section className="contenders-listing" aria-labelledby="contenders-list-title">
          <header className="contenders-section-heading">
            <div>
              <p className="contenders-kicker">THE LISTENING ROOM - Studio C</p>
              <h2 id="contenders-list-title">Meet the contenders</h2>
            </div>
            {entries.length>1&&<div className="contenders-sort" role="group" aria-label="Sort contenders">
              <button type="button" aria-pressed={orderMode === 'votes'} onClick={() => setOrderMode('votes')}>Most votes</button>
              <button type="button" aria-pressed={orderMode === 'random'} onClick={randomiseEntries}>Random order</button>
            </div>}
          </header>

          {loading ? <div className="contender-skeleton" aria-label="Loading contenders">
            <div className="contender-skeleton__art" />
            <div className="contender-skeleton__lines"><i /><i /><i /></div>
          </div> : loadError ? <div className="contenders-alert" role="alert">
            <strong>We can’t reach the ballot just now.</strong>
            <p>{loadError}</p>
            <button type="button" onClick={() => load(true)}>Try again</button>
          </div> : entries.length ? <fieldset className="contenders-grid">
            <legend className="sr-only">Choose one song for your vote</legend>
            {displayedEntries.map(entry => {
              const demo = entry.mode === 'demo';
              const selectable = !alreadyUsed && !pending && !unresolved && !(demo && data?.realVotingEnabled);
              return <article className={`contender-card${demo ? '' : ' contender-card--live'}`} id={entry.anchor || entry.id} key={entry.id}>
                <div className="contender-card__art-wrap">
                  {entry.artwork ? <img className="contender-card__art" src={contenderDisplay.artwork[entry.artwork] || entry.artwork} loading="lazy" decoding="async" width="320" height="320" alt={`Artwork for “${entry.title}” by ${entry.artist}`} /> : <div className="contender-card__art contender-card__art--missing" aria-label="Artwork unavailable" />}
                </div>
                <div className="contender-card__body">
                  <div className="contender-card__identity">
                    <p className="contender-card__eyebrow">{demo ? 'Demo contender' : 'Christmas contender'}</p>
                    <h3>{entry.artist}{entry.winner && <WinnerBadge/>}</h3>
                    <p className="contender-card__title">{entry.title}</p>
                  </div>
                </div>
                {entry.audio ? <div className="contender-card__audio">
                  <ContenderWaveformPlayer
                    src={entry.audio}
                    waveform={contenderDisplay.waveforms[entry.audio] || entry.waveform}
                    title={entry.title}
                    artist={entry.artist}
                    audioRef={audioRefFor(entry.id)}
                    onClaim={claimContenderAudio}
                    onRelease={releaseContenderAudio}
                  />
                </div> : <p className="contender-card__unavailable">Recording unavailable.</p>}
                <div className="contender-card__actions">
                  <div className="contender-social" role="group" aria-label={`Share ${entry.title}`}>
                    <a className="contender-share" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(contenderUrl(entry))}`} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" title="Share on Facebook"><ContenderSocialIcon platform="facebook" /></a>
                    <a className="contender-share" href={`https://x.com/intent/tweet?url=${encodeURIComponent(contenderUrl(entry))}&text=${encodeURIComponent(`Listen to ${entry.title} by ${entry.artist} on Santa Radio’s Christmas Contenders!`)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on X / Twitter" title="Share on X / Twitter"><ContenderSocialIcon platform="x" /></a>
                    {!demo && <ContenderPictureDownload entry={entry} instagram shareUrl={contenderUrl(entry)} />}
                    <button className="contender-share" type="button" onClick={() => shareEntry(entry)} aria-label="Share song link" title="Share song link"><ContenderSocialIcon platform="share" /></button>
                  </div>
                  <label className={`contender-select${!selectable ? ' contender-select--disabled' : ''}`}>
                    <input
                      type="checkbox" name="contender-selection"
                      aria-label={`Vote for ${entry.title} by ${entry.artist}`}
                      value={entry.id}
                      checked={selectedEntryId === entry.id}
                      disabled={!selectable}
                      onChange={() => chooseEntry(entry.id)}
                    />
                    <span className="contender-select__tick" aria-hidden="true" />
                    <span>{demo && data?.realVotingEnabled ? 'Demo — listen only' : 'Vote for Song'}</span>
                    <span className="contender-vote-count" title={Number.isFinite(entry.total) ? `${entry.total.toLocaleString('en-GB')} ${demo ? 'demo ballots' : 'votes'}` : 'Votes unavailable'} aria-label={Number.isFinite(entry.total) ? `${entry.total.toLocaleString('en-GB')} ${demo ? 'demo ballots' : 'votes'}` : 'Votes unavailable'}>{Number.isFinite(entry.total) ? entry.total.toLocaleString('en-GB') : '—'}</span>
                  </label>
                </div>
              </article>;
            })}
          </fieldset> : <div className="contenders-empty"><h3>No approved recordings yet</h3><p>Check back as screened contenders are added.</p></div>}

          {shareFeedback && <p className="share-feedback" role="status">{shareFeedback}</p>}
          {manualShare && <div className="share-manual">
            <label htmlFor="contender-share-url">Copy this link</label>
            <input id="contender-share-url" readOnly value={manualShare} onFocus={event => event.target.select()} />
          </div>}
        </section>

        {entries.length>0&&<section className="shared-ballot" id="shared-ballot" aria-labelledby="shared-ballot-title" tabIndex="-1">
          <h2 id="shared-ballot-title" className="sr-only">Your vote</h2>
          <div className="shared-ballot__form-area">
            {storageUnavailable && <p className="ballot-unavailable">Voting is temporarily unavailable. Please try again later.</p>}
            {!storageUnavailable && (alreadyUsed || ballotStatus?.state === 'confirmed') ? <div className="ballot-terminal" role="status">
              <p>{message?.text || 'You’ve already voted.'}</p>
              {data?.realVotingEnabled && <>
                <button className="contender-cancel-button" type="button" disabled={pending} onClick={switchVoter}>
                  {pending ? 'Please wait…' : 'Someone else voting on this device?'}
                </button>
                <p>Your vote stays saved. Another person can vote using their own email address. One vote per person.</p>
              </>}
              {repeatDemo && <button className="contender-vote-button" type="button"
                disabled={pending || storageUnavailable || data?.demoStatus !== 'open' || !data?.ready}
                onClick={() => {
                  demoAttempt.current = null;
                  try { window.sessionStorage.removeItem(ATTEMPT_KEY); } catch { /* optional */ }
                  repeatTestStartedRef.current = true;
                  ballotStatusRef.current = null;
                  setBallotUsed(false); setBallotStatus(null);
                  setMessage(null); setMarketingOptIn(false);
                  setEmail(''); setSelectedEntryId('');
                }}>
                Test another vote
              </button>}
            </div> : !storageUnavailable && unresolved ? <div className="ballot-terminal ballot-terminal--pending" role="status">
              <strong>Vote status</strong>
              <p>{message?.text || 'Your vote is still being checked. Please wait before trying again.'}</p>
              <button className="contender-cancel-button" type="button" onClick={() => load(false)} disabled={pending}>Check status</button>
            </div> : <form className="shared-ballot__form" onSubmit={startBallot}>
              <p className="shared-ballot__choice">
                <span>Your choice:</span>{' '}
                <strong>{selectedEntry ? `${selectedEntry.artist} — ${selectedEntry.title}` : 'Choose a song above'}</strong>
              </p>
              <label htmlFor="demo-email">Email address</label>
              <input
                id="demo-email" type="email" autoComplete="email" maxLength={254}
                value={email} onChange={event => setEmail(event.target.value)}
                required disabled={!ballotAvailable || pending || !!verification}
              />
              {verification && <>
                <label htmlFor="vote-code">Six-digit email code</label>
                <input id="vote-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                  value={code} onChange={event => setCode(event.target.value.replace(/\D/g,''))} required disabled={pending} />
                <button className="contender-cancel-button" type="button" disabled={pending}
                  onClick={() => {setVerification(null);setCode('');setMessage(null);}}>Change email or request another code</button>
              </>}
              <p className="shared-ballot__privacy">
                One vote per person, confirmed by email. Voting does not subscribe you to marketing. <Link to="/privacy-policy">Privacy policy</Link>
              </p>
              <div className="contender-honeypot" aria-hidden="true">
                <label htmlFor="demo-website">Leave this field empty</label>
                <input id="demo-website" name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <button className="contender-vote-button" type="submit" disabled={!ballotAvailable || pending || unresolved || !selectedEntry || (data?.realVotingEnabled ? selectedEntry.mode !== 'live' : selectedEntry.mode !== 'demo')}>
                {pending ? 'Please wait…' : data?.realVotingEnabled ? verification ? 'Confirm my vote' : 'Email my voting code' : 'Submit test vote'}
              </button>
            </form>}
            {message && !storageUnavailable && !alreadyUsed && !unresolved && ballotStatus?.state !== 'confirmed' && <div className={`ballot-message ballot-message--${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
              {message.text}
            </div>}
            {!storageUnavailable && !alreadyUsed && !unresolved && (data?.realVotingEnabled ? votingState === 'closed' : data?.demoStatus === 'closed')
                ? <p className="ballot-unavailable">{paused?'Voting is paused.':'Voting is closed.'}</p>
                : null}
          </div>
        </section>}

        <section className="contenders-how" aria-labelledby="how-title">
          <div className="contenders-how__heading">
            <p className="contenders-kicker">A little Christmas fairness</p>
            <h2 id="how-title">How it works</h2>
          </div>
          <div className="contenders-how__copy">
            <p>Listen, select one song and enter your email. Confirm the code we send to permanently register your vote. You can’t change your choice after confirmation.</p>
            <ul>
              <li>Only screened, family-friendly Christmas songs are considered.</li>
              <li>One vote per person for the competition. Multiple accounts, automated voting and other attempts to manipulate the result are not allowed; suspicious votes may be removed.</li>
              {settings.closesAt&&<li>Voting closes {dateLabel(settings.closesAt)} (UK time).</li>}
              <li>Santa Radio will choose five artists for the Christmas playlist. Listener votes help us decide which songs to play.</li>
            </ul>
            <p>Artists: use your song’s Share button to invite your fans to listen and vote. A strong response helps us discover what listeners love.</p>
            {accepting&&<p>Have a recording for the team to consider? Send it through the existing <Link to="/submit-a-song?mode=song">SONG submission form</Link>. Submissions are reviewed before publication and are not automatically added here.</p>}
            {settings.submissionCutoff && <p>Song submission cutoff: {dateLabel(settings.submissionCutoff)}.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
