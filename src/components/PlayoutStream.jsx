import {useEffect, useRef, useState} from 'react';
import {observeYouTubePlayback} from '../lib/youtubePlayback.js';

export default function PlayoutStream({label, onStatus, videoId}) {
  const host = useRef(null), playback = useRef(null);
  const [status,setStatus] = useState('connecting'), [attempt,setAttempt] = useState(0);
  useEffect(() => {
    // The API owns this iframe; React owns only the surrounding host.
    const iframe = document.createElement('iframe');
    iframe.className = 'pc-stream';
    iframe.tabIndex = -1;
    iframe.title = `${label} live stream`;
    iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    const params = new URLSearchParams({autoplay: '1', mute: '1', controls: '0', disablekb: '1', playsinline: '1', enablejsapi: '1', origin: location.origin});
    iframe.src = `https://www.youtube.com/embed/${videoId}?${params}`;
    const element = host.current;
    element.append(iframe);
    const stop = observeYouTubePlayback(iframe, state => {setStatus(state);onStatus(state);});
    playback.current = stop;
    return () => { playback.current = null; stop(); element.replaceChildren(); };
  }, [label, onStatus, attempt, videoId]);
  const needsStart = ['blocked','paused','ready'].includes(status);
  const needsRetry = ['error','unknown','ended'].includes(status);
  return <><div className="pc-stream-host" ref={host}/>{(needsStart||needsRetry)&&<button className="pc-stream-retry" aria-label={`${needsRetry?'Retry':'Start'} ${label} stream`} onClick={()=>{if(needsRetry||!playback.current?.play())setAttempt(n=>n+1);}}>{needsRetry?'Retry stream':'▶ Start stream'}</button>}</>;
}
