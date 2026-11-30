import { memo, useCallback, useEffect, useRef, useState } from 'react';
import './ContenderWaveformPlayer.css';

const waveformCache = new Map();
// Decorative, deterministic bars while real peak data is unavailable.
const placeholderPeaks = Array.from({ length: 60 }, (_, i) =>
  .18 + .64 * Math.abs(Math.sin(i * 1.73) * Math.cos(i * .37)));

async function recordingWaveform(src) {
  if (!waveformCache.has(src)) {
    const request = (async () => {
      const response = await fetch(src);
      if (!response.ok) throw new Error('Recording unavailable');
      const decoder = new OfflineAudioContext(1, 1, 8000);
      const audio = await decoder.decodeAudioData(await response.arrayBuffer());
      const peaks = Array(120).fill(0);
      for (let channel = 0; channel < audio.numberOfChannels; channel++) {
        const samples = audio.getChannelData(channel);
        for (let i = 0; i < samples.length; i++) {
          const bin = Math.floor(i * peaks.length / samples.length);
          peaks[bin] = Math.max(peaks[bin], Math.abs(samples[i]));
        }
      }
      const maximum = Math.max(...peaks) || 1;
      return { duration: audio.duration, peaks: peaks.map(peak => peak / maximum) };
    })();
    waveformCache.set(src, request);
    request.catch(() => waveformCache.delete(src));
  }
  return waveformCache.get(src);
}

function getWaveform(url) {
  if (!url) return Promise.reject(new Error('Waveform unavailable'));
  if (!waveformCache.has(url)) {
    const request = fetch(url, { cache: 'force-cache' })
      .then(response => {
        if (!response.ok) throw new Error('Waveform unavailable');
        return response.json();
      })
      .then(payload => {
        if (!Array.isArray(payload?.peaks) || !payload.peaks.length) {
          throw new Error('Waveform unavailable');
        }
        return {
          duration: Number.isFinite(Number(payload.duration)) && Number(payload.duration) > 0
            ? Number(payload.duration) : 0,
          peaks: payload.peaks.map(value => Math.max(0, Math.min(1, Number(value) || 0))),
        };
      });
    waveformCache.set(url, request);
    request.catch(() => waveformCache.delete(url));
  }
  return waveformCache.get(url);
}

function formatTime(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function ContenderWaveformPlayer({
  audioRef,
  onClaim,
  onRelease,
  src,
  waveform,
  title,
  artist,
}) {
  const elementRef = useRef(null);
  const containerRef = useRef(null);
  const playIntent = useRef(false);
  const playAttempt = useRef(0);
  const pendingSeek = useRef(null);
  const [peaks, setPeaks] = useState(null);
  const recoverWaveform = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState('');

  const setAudioElement = useCallback(element => {
    elementRef.current = element;
    audioRef?.(element);
  }, [audioRef]);

  useEffect(() => {
    let mounted = true;
    setPeaks(null);
    let recovered = false;
    const load = (recover = false) => getWaveform(waveform?.url).catch(error => {
      if (!recover) throw error;
      return recordingWaveform(src);
    }).then(result => {
      if (mounted) {
        setPeaks(result.peaks);
        setMediaDuration(result.duration);
      }
    }).catch(() => { /* Keep decorative bars; playback errors are reported separately. */ });
    recoverWaveform.current = () => {
      if (!recovered) { recovered = true; load(true); }
    };
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, {rootMargin: '300px'}) : null;
    if (observer && containerRef.current) observer.observe(containerRef.current);
    else load();
    return () => { mounted = false; recoverWaveform.current = null; observer?.disconnect(); };
  }, [waveform?.url, src]);

  useEffect(() => {
    const audio = elementRef.current;
    setCurrentTime(0);
    setMediaDuration(0);
    setPlaying(false);
    setPlaybackError('');
    // No media source is attached until the visitor explicitly presses Play.
    return () => {
      playAttempt.current += 1;
      playIntent.current = false;
      pendingSeek.current = null;
      if (audio) {
        audio.pause();
        onRelease?.(audio);
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, [onRelease, src]);

  const duration = mediaDuration || (Number.isFinite(Number(waveform?.duration))
    ? Number(waveform.duration) : 0);
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const claim = audio => {
    if (!audio) return;
    onClaim?.(audio);
  };

  const togglePlayback = () => {
    const audio = elementRef.current;
    if (!audio || !src) return;
    setPlaybackError('');
    if (playIntent.current || !audio.paused) {
      playAttempt.current += 1;
      playIntent.current = false;
      pendingSeek.current = null;
      audio.pause();
      onRelease?.(audio);
      return;
    }

    if (!peaks) recoverWaveform.current?.();
    playIntent.current = true;
    const attempt = ++playAttempt.current;
    claim(audio);
    if (!audio.getAttribute('src')) audio.src = src;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(error => {
        if (error?.name === 'AbortError') return; // Switching audio owners intentionally cancels pending playback.
        if (playAttempt.current === attempt && playIntent.current) {
          playIntent.current = false;
          setPlaybackError('Playback could not start. Please try again.');
          onRelease?.(audio);
        }
      });
    }
  };

  const seekTo = value => {
    const audio = elementRef.current;
    if (!audio || !duration) return;
    const nextTime = Math.max(0, Math.min(duration, Number(value) || 0));
    setCurrentTime(nextTime);
    if (audio.readyState >= 1 && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(nextTime, audio.duration);
      pendingSeek.current = null;
    } else {
      pendingSeek.current = nextTime;
      if (audio.getAttribute('src') && audio.paused && audio.networkState !== 2) {
        audio.preload = 'metadata';
        audio.load();
      }
    }
  };

  const onMetadata = event => {
    const audio = event.currentTarget;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setMediaDuration(audio.duration);
    }
    if (pendingSeek.current !== null) {
      const target = pendingSeek.current;
      pendingSeek.current = null;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.min(target, audio.duration);
        setCurrentTime(audio.currentTime);
      }
    }
  };

  const visiblePeaks = peaks || placeholderPeaks;

  return (
    <div className="contender-wave-player" ref={containerRef}>
      <audio
        ref={setAudioElement}
        preload="none"
        aria-hidden="true"
        onLoadedMetadata={onMetadata}
        onDurationChange={onMetadata}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime || 0)}
        onPlay={event => {
          const audio = event.currentTarget;
          if (audio.paused) return;
          if (!playIntent.current) {
            playIntent.current = true;
            claim(audio);
          }
          setPlaying(true);
        }}
        onPlaying={event => {
          const audio = event.currentTarget;
          if (!audio.paused && playIntent.current) {
            setPlaying(true);
          }
        }}
        onPause={() => {
          setPlaying(false);
          playIntent.current = false;
          playAttempt.current += 1;
          onRelease?.(elementRef.current);
        }}
        onEnded={() => {
          setPlaying(false);
          playIntent.current = false;
          setCurrentTime(elementRef.current?.currentTime || 0);
          onRelease?.(elementRef.current);
        }}
        onError={() => {
          if (playIntent.current) {
            setPlaybackError('This recording could not be played.');
            playIntent.current = false;
            setPlaying(false);
            onRelease?.(elementRef.current);
          }
        }}
      />
      <button
        className={`contender-wave-player__toggle${playing ? ' is-playing' : ''}`}
        type="button"
        onClick={togglePlayback}
        disabled={!src}
        aria-label={`${playing ? 'Pause' : 'Play'} ${title} by ${artist}`}
      >
        <span className="contender-wave-player__icon" aria-hidden="true" />
      </button>
      <div className="contender-wave-player__track">
        <div className="contender-wave-player__times" aria-label="Elapsed time and duration" aria-live="off">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
        <div className={`contender-wave-player__wave${peaks ? '' : ' is-placeholder'}`}>
          {<div
            className="contender-wave-player__bars"
            aria-hidden="true"
            style={{ '--wave-bin-count': visiblePeaks.length }}
          >
            {visiblePeaks.map((height, index) => (
              <i
                key={index}
                className={index / visiblePeaks.length <= progress ? 'is-played' : ''}
                style={{ '--peak-height': `${Math.max(8, height * 100)}%` }}
              />
            ))}
          </div>}
          <input
            className="contender-wave-player__seek"
            type="range"
            min="0"
            max={duration || 1}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={event => seekTo(event.target.value)}
            disabled={!duration || !src}
            aria-label={`${artist} — ${title} playback position`}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
          />
        </div>
        {playbackError && <span className="contender-wave-player__notice" role="status">{playbackError}</span>}
      </div>
    </div>
  );
}

export default memo(ContenderWaveformPlayer);
