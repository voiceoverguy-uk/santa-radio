import { pollWhileVisible } from '../lib/visiblePolling.js';
import { useEffect, useRef, useState } from 'react';
import { useCookieConsent } from '../privacy/CookieConsentProvider.jsx';
import ExternalMediaConsent from '../components/ExternalMediaConsent.jsx';
import './YouTubeLive.css';
function shuffleWishes(items){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
export default function YouTubeLive() {
  const {ready,homepageTVAllowed}=useCookieConsent();
  const [feed,setFeed]=useState({videoId:'mMrHniQJNCM',messages:[]});
  const [paused,setPaused]=useState(false);
  const track=useRef(null), group=useRef(null), offset=useRef(0);
  const hasMessages=feed.messages.length>0;
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setPaused(preference.matches);
    update();preference.addEventListener('change',update);
    return()=>preference.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!hasMessages)return;
    const windowElement=track.current?.parentElement;
    if(!windowElement)return;
    const resize=()=>track.current?.style.setProperty('--ticker-width',`${windowElement.clientWidth}px`);
    resize();const observer=new ResizeObserver(resize);observer.observe(windowElement);
    return()=>observer.disconnect();
  },[hasMessages]);
  useEffect(()=>{
    if(paused||!hasMessages)return;
    let frame, previous;
    const move=now=>{
      const width=group.current?.getBoundingClientRect().width || 0;
      if(previous!==undefined&&width){
        offset.current=(offset.current+Math.min(now-previous,100)*.045)%width;
        if(track.current)track.current.style.transform=`translateX(-${offset.current}px)`;
      }
      previous=now;frame=requestAnimationFrame(move);
    };
    frame=requestAnimationFrame(move);
    return()=>cancelAnimationFrame(frame);
  },[paused,hasMessages]);
  useEffect(()=>{
    let alive=true, controller;
    async function refresh(){
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),15000);
      try {
        const response=await fetch('/api/message-statistics?view=youtube-ticker',{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error();const result=await response.json();
        if(alive)setFeed(previous=>{
          const incoming=new Map(result.messages.map(message=>[message.id,message]));
          const retained=previous.messages.filter(message=>incoming.has(message.id)).map(message=>incoming.get(message.id));
          const known=new Set(retained.map(message=>message.id));
          return {...result,messages:previous.messages.length?[...retained,...result.messages.filter(message=>!known.has(message.id)).reverse()]:shuffleWishes(result.messages)};
        });
      } catch {if(alive)setFeed(previous=>({...previous,messages:[]}));}
      finally {clearTimeout(timeout);}
    }
    const stop=pollWhileVisible(refresh,15000);
    return()=>{alive=false;stop();controller?.abort();};
  },[]);
  return <main className="youtube-live-page"><header><p>SANTA RADIO · NORTH POLE TV</p><h1><img className="youtube-live-badge" src="/images/north-pole-live-badge-v1.webp" width="1000" height="667" alt="Watch the North Pole live" fetchPriority="high" /></h1><p>A little Christmas magic, with wishes from our viewers.</p></header>
    <div className="youtube-live-player">{ready&&(homepageTVAllowed?<iframe src={`https://www.youtube.com/embed/${feed.videoId}?playsinline=1`} title="Santa Radio live from the North Pole" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<ExternalMediaConsent provider="YouTube" href={`https://www.youtube.com/watch?v=${feed.videoId}`}/>)}</div>
    {hasMessages&&<section className="youtube-live-ticker" aria-label="Approved viewer wishes">
      <span className="youtube-live-ticker__label">Christmas wishes</span>
      <div className="youtube-live-ticker__window" tabIndex={0} aria-label="Approved Christmas wishes">
        <div className="youtube-live-ticker__track" ref={track}>
          <div className="youtube-live-ticker__group" ref={group}>{feed.messages.map(message=><span className="youtube-live-ticker__wish" key={message.id}>{message.text}<span aria-hidden="true"> ✦ </span></span>)}</div>
          <div className="youtube-live-ticker__group" aria-hidden="true">{feed.messages.map(message=><span className="youtube-live-ticker__wish" key={message.id}>{message.text}<span> ✦ </span></span>)}</div>
        </div>
      </div>
      <button onClick={()=>setPaused(p=>!p)} aria-pressed={paused}>{paused?'Resume':'Pause'}</button>
    </section>}
    <p className="youtube-live-invite">Leave your Christmas wish in the <a href={`https://www.youtube.com/watch?v=${feed.videoId}`} target="_blank" rel="noreferrer">YouTube live chat</a>. Selected messages appear here after review.</p>
  </main>;
}
