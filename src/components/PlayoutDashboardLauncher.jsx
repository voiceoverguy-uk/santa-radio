import {useEffect,useRef} from 'react';
export default function PlayoutDashboardLauncher({ownerToken}){
 const pending=useRef(null);
 useEffect(()=>{function receive(e){const p=pending.current;if(!p||e.origin!==location.origin||e.source!==p.tab||e.data?.type!=='playout-auth-ready'||e.data.nonce!==p.nonce)return;p.tab.postMessage({type:'playout-auth',nonce:p.nonce,token:ownerToken},location.origin);pending.current=null;}window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[ownerToken]);
 function open(){const nonce=crypto.randomUUID();pending.current={nonce,tab:window.open('/playout-centre#handoff='+nonce,'_blank')};}
 return <section><h2>PLAYOUT Centre</h2><p>Control the broadcast graphics, preview changes, build a sequence and manage repeating promotions.</p><button onClick={open}>Open PLAYOUT Centre</button><p>The centre opens in its own tab. Taking graphics to Program updates the broadcast overlay.</p><a href="/santa-radio-youtube-overlay-transparent" target="_blank" rel="noreferrer">Open broadcast output</a></section>;
}
