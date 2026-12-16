import {normalizePlayoutSettings,timedLayers,timedSources,graphicEventAllowed} from '../public/overlay-playout-settings.js';
import {effectivePlayout} from '../src/lib/overlayPlayout.js';
const rotating=['adverts','activities','promos'];
export function advanceRuntime(state,now=Date.now()){
 const scene=effectivePlayout(state,now).scene,settings=normalizePlayoutSettings(scene.playout);
 const runtime=state.runtime||{clocks:{},pending:[],active:null};
 if(runtime.active&&(!scene.layers[runtime.active.key]||runtime.active.endsAt<=now||!graphicEventAllowed(runtime.active,scene)))runtime.active=null;
 runtime.pending=runtime.pending.filter(e=>scene.layers[e.key]&&graphicEventAllowed(e,scene)&&(e.key==='graphics'||e.manual||settings[e.key].intervalSeconds>0&&(!rotating.includes(e.key)||settings[e.key].enabledIds.includes(e.id))));
 for(const {key,clockKey,config,enabled} of timedSources(scene,settings)){const old=runtime.clocks[clockKey];const signature=JSON.stringify([config.selectedId,config.direction,config.trigger,config.scheduleToken,config.durationSeconds,config.speed,config.flightSeconds,config.scale,config.artwork,key==='activities'?config.custom.find(item=>item.id===config.selectedId):key==='adverts'?config.custom.find(item=>item.id===config.selectedId)?.assetId:null]);
 const effectiveSignature=key==='graphics'?JSON.stringify([config.trigger,config.scheduleToken,config.artwork?.assetId]):signature;const changed=!old||effectiveSignature!==old.signature;const saved=!!config.saveToken&&config.saveToken!==old?.saveToken;const start=enabled&&!saved&&(!old?.enabled||changed);const interval=config.intervalSeconds*1000;let due=old?.due??null,index=old?.index??0;
 if(!enabled||!interval)due=null;else if(start||old?.interval!==interval)due=(start&&config.startMode==='scheduled'&&!config.trigger?config.scheduledAt||now:now)+interval;
 const immediate=!!(start&&(config.startMode!=='scheduled'||config.trigger));
 if(immediate||enabled&&due!==null&&now>=due){let id=config.selectedId;if(!immediate&&rotating.includes(key)){id=config.enabledIds.length?config.enabledIds[index%config.enabledIds.length]:null;index++;}if(immediate)index=Math.max(0,config.enabledIds.indexOf(id)+1);
 if(id){const event={key,id:key==='graphics'?config.artwork?.assetId:id,clockKey,config,manual:immediate};runtime.pending=runtime.pending.filter(e=>(e.clockKey||e.key)!==clockKey);if(immediate&&config.trigger){runtime.active=null;runtime.pending.unshift(event);}else runtime.pending.push(event);}due=interval?now+interval:null;
 }
 runtime.clocks[clockKey]={saveToken:config.saveToken,enabled,signature:effectiveSignature,interval,due,index};
 }
 if(!runtime.active&&runtime.pending.length){const event=runtime.pending.shift();const duration=({runner:16/(event.config.speed??1),sleigh:event.config.flightSeconds??15,promos:12,subscribe:event.config.durationSeconds}[event.key]||event.config.durationSeconds)*1000;runtime.active={...event,eventId:event.key+':'+now,startedAt:now,endsAt:now+duration};}
 state.runtime=runtime;return {scene,active:runtime.active,status:Object.fromEntries([...timedLayers,...settings.graphics.entries.map(e=>'graphics:'+e.artwork.assetId)].map(key=>[key,{active:(runtime.active?.clockKey===key||runtime.active?.key===key),queued:runtime.pending.some(e=>(e.clockKey===key||e.key===key)),itemId:(runtime.active?.clockKey===key||runtime.active?.key===key)?runtime.active.id:runtime.pending.find(e=>(e.clockKey===key||e.key===key))?.id,nextAt:runtime.clocks[key]?.due}]))};
}
