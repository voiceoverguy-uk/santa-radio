import { useEffect, useState } from 'react';
import { useCookieConsent } from '../privacy/CookieConsentProvider.jsx';
import ExternalMediaConsent from '../components/ExternalMediaConsent.jsx';
import './YouTubeLive.css';
export default function YouTubeLive() {
  const {ready,homepageTVAllowed}=useCookieConsent();
  const [feed,setFeed]=useState({videoId:'mMrHniQJNCM',messages:[]});
  const [index,setIndex]=useState(0),[paused,setPaused]=useState(false);
  useEffect(()=>{
    let alive=true, timer, controller;
    async function refresh(){
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),15000);
      try {
        const response=await fetch('/api/message-statistics?view=youtube-ticker',{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error();const result=await response.json();
        if(alive)setFeed(result);
      } catch {if(alive)setFeed(previous=>({...previous,messages:[]}));}
      finally {clearTimeout(timeout);if(alive)timer=setTimeout(refresh,15000);}
    }
    refresh();return()=>{alive=false;clearTimeout(timer);controller?.abort();};
  },[]);
  useEffect(()=>{if(paused||feed.messages.length<2)return;const timer=setInterval(()=>setIndex(i=>i+1),8000);return()=>clearInterval(timer);},[paused,feed.messages.length]);
  const current=feed.messages[index%Math.max(1,feed.messages.length)];
  return <main className="youtube-live-page"><header><p>SANTA RADIO · NORTH POLE TV</p><h1><img className="youtube-live-badge" src="/images/north-pole-live-badge-v1.webp" width="1000" height="667" alt="Watch the North Pole live" fetchPriority="high" /></h1><p>A little Christmas magic, with wishes from our viewers.</p></header>
    <div className="youtube-live-player">{ready&&(homepageTVAllowed?<iframe src={`https://www.youtube.com/embed/${feed.videoId}?playsinline=1`} title="Santa Radio live from the North Pole" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<ExternalMediaConsent provider="YouTube" href={`https://www.youtube.com/watch?v=${feed.videoId}`}/>)}</div>
    {current&&<section className="youtube-live-ticker" aria-label="Approved viewer wishes"><span className="youtube-live-ticker__label">Christmas wishes</span><p>{current.text}</p><button onClick={()=>setPaused(p=>!p)} aria-pressed={paused}>{paused?'Resume':'Pause'}</button></section>}
    <p className="youtube-live-invite">Leave your Christmas wish in the <a href={`https://www.youtube.com/watch?v=${feed.videoId}`} target="_blank" rel="noreferrer">YouTube live chat</a>. Selected messages appear here after review.</p>
  </main>;
}
