import {useRadio} from './RadioProvider.jsx';
import useMessageDemos from '../hooks/useMessageDemos.js';
import {useEffect,useRef,useState} from 'react';
import './BespokeMessageOffers.css';
// Dashboard uploads can supply their own poster. Match existing stills to the exact video.
const examplePosters = {
  '00eefdd5-bd15-41ad-a972-ee1d26b87fe9.RXhhbXBsZSBNZXNzYWdlIGZvciBKb3NpYWg.mp4': '/images/example-josiah.webp',
  '828a348e-1440-47e5-b216-8934f92ddfad.RXhhbXBsZSBNZXNzYWdlIGZvciBDaGFybG90dGU.mp4': '/images/example-charlotte.webp',
  '0140d23b-68f7-460e-8b49-f454b2ba051f.RXhhbXBsZSBNZXNzYWdlIHRvIERhZCBTaW1vbg.mp4': '/images/example-simon.webp',
};
const time = value => `${Math.floor((value || 0)/60)}:${String(Math.floor((value || 0)%60)).padStart(2,'0')}`;
export default function BespokeExamplePlayer({ kind }) {
  const demos = useMessageDemos(kind === 'dad' ? 'dads' : 'kids');
  const [sample] = useState(Math.random);
  const example = demos[Math.floor(sample * demos.length)];
  if (!example) return null;
  return <div className="bespoke-kids-examples">
    <ExampleVideo key={example.id} kind={kind} src={example.src} poster={example.poster || examplePosters[example.id]}
      cues={example.cues} label={example.label || example.name} />
  </div>;
}

function ExampleVideo({ kind, src, label, poster, cues }) {
 const ref=useRef(null),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(0),[error,setError]=useState('');
 const radio=useRadio(),restoreVolume=useRef(null);
 function finishPlayback(){
  restoreVolume.current?.();
  restoreVolume.current=null;
  setPlaying(false);
 }
 useEffect(()=>()=>restoreVolume.current?.(),[]);
 const cue=cues?.some(start=>position>=start&&position<start+4);
 async function toggle(){const video=ref.current;if(!video)return;if(!video.paused){video.pause();return;}setError('');try{await video.play();}catch{setError('Please tap Play to try again.');}}
 return <div className={`bespoke-player ${kind}`}>
  <div className="bespoke-player__stage"><video ref={ref} src={src} poster={poster} preload="metadata" playsInline muted={muted} onPlay={event=>{restoreVolume.current ??= radio?.duckForDemo(event.currentTarget);setPlaying(true);}} onPause={finishPlayback} onEnded={finishPlayback} onError={finishPlayback} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onLoadedMetadata={e=>setDuration(e.currentTarget.duration)} aria-label={label}/><button type="button" className="bespoke-player__expand" aria-label="Expand example video" onClick={()=>{const v=ref.current;const fn=v.requestFullscreen||v.webkitEnterFullscreen;fn?.call(v);}}>⤢</button></div>
    {cues?.length > 0 && <div className={`bespoke-player__hint${cue ? " is-cue" : ""}`} aria-hidden={!cue}>✦ Personalisation Moment ✦</div>}
  <div className="bespoke-player__skin"><img src={`/images/${kind}-player-${playing?'pause':'play'}-v2.webp`} alt=""/><button type="button" className="bespoke-player__play" aria-label={kind==='dad'?(playing?'Pause example video':'Play example video'):`${playing?'Pause':'Play'} ${label}`} onClick={toggle}/><div className="bespoke-player__seek"><img src={`/images/${kind}-player-knob-v1.webp`} alt="" style={{left:`${duration?position/duration*100:0}%`}}/><input aria-label="Seek example video" type="range" min="0" max={duration||1} step="0.1" value={position} onChange={e=>{ref.current.currentTime=Number(e.target.value);setPosition(Number(e.target.value));}}/></div><button type="button" className="bespoke-player__mute" aria-label={muted?'Unmute example video':'Mute example video'} onClick={()=>setMuted(!muted)}>{muted?'×':''}</button></div>
  <div className="bespoke-player__caption"><span>{kind === "kids" ? "Watch an example message for Kids" : label}</span><span>{time(position)} / {time(duration)}</span></div>{error&&<p role="alert">{error}</p>}
 </div>;
}
