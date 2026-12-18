import {createContext,useContext,useEffect,useState} from 'react';
import {defaults,layoutAt,settingsURL,validSchedule} from '../lib/homeMessage.js';

const HomeLayout=createContext('paid');
export const useHomeLayout=()=>useContext(HomeLayout);

export default function HomeMessageProvider({children}){
  const [layout,setLayout]=useState('paid');
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(ready){
      clearTimeout(window.homeLayoutFallback);
      document.documentElement.classList.remove('layout-pending');
      delete window.homeLayoutRequest;
    }
  },[ready]);
  useEffect(()=>{
    let settings=defaults, offset=0, timer, controller;
    const update=()=>{
      const now=Date.now()+offset;
      setLayout(layoutAt(settings,now));
      clearTimeout(timer);
      timer=setTimeout(update,60010-now%60000);
    };
    async function refresh(event){
      const initial=event===undefined && !controller && window.homeLayoutRequest;
      if(!initial && (document.hidden || (event?.type==='pageshow' && !event.persisted)))return;
      controller?.abort();
      const request=new AbortController();
      controller=request;
      try {
        const early=initial && await initial;
        let data=early?.data;
        if(!data && !request.signal.aborted){
          const r=await fetch(settingsURL,{cache:'no-store',signal:request.signal});
          if(!r.ok)return;
          data=await r.json();
        }
        if(!request.signal.aborted && validSchedule(data) && Number.isFinite(data.now)){
          settings=data;
          offset=data.now-(early?.received ?? Date.now());
          update();
        }
      }catch{/* Keep the last known schedule when offline. */}
      finally { if(!request.signal.aborted)setReady(true); }
    }
    update();
    refresh();
    const poll=setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',refresh);
    return ()=>{
      controller?.abort();
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('pageshow',refresh);
    };
  },[]);
  return <HomeLayout.Provider value={layout}>{children}</HomeLayout.Provider>;
}
