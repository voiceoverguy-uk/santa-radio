import {createContext,useContext,useEffect,useState} from 'react';
import {defaults,layoutAt,settingsURL,validSchedule} from '../lib/homeMessage.js';

const HomeLayout=createContext('paid');
export const useHomeLayout=()=>useContext(HomeLayout);

export default function HomeMessageProvider({children}){
  const [layout,setLayout]=useState('paid');
  useEffect(()=>{
    let settings=defaults, offset=0, timer, controller;
    const update=()=>{
      const now=Date.now()+offset;
      setLayout(layoutAt(settings,now));
      clearTimeout(timer);
      timer=setTimeout(update,60010-now%60000);
    };
    async function refresh(){
      if(document.hidden)return;
      controller?.abort();
      const request=new AbortController();
      controller=request;
      try {
        const r=await fetch(settingsURL,{cache:'no-store',signal:request.signal});
        if(!r.ok)return;
        const data=await r.json();
        if(!request.signal.aborted && validSchedule(data) && Number.isFinite(data.now)){
          settings=data;
          offset=data.now-Date.now();
          update();
        }
      }catch{/* Keep the last known schedule when offline. */}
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
