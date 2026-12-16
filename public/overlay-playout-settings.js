import {graphicEffects} from './overlay-graphic-effects.js';
import {normalizeBannerMotion} from './overlay-banner-motion.js';
import {rehearsalAdverts,rehearsalActivities,rehearsalPromotions} from './overlay-playout-catalogue.js';
export const timedLayers=['runner','adverts','activities','sleigh','subscribe','promos','nowplaying','graphics'];
export function defaultPlayoutSettings(){return Object.fromEntries(timedLayers.map(key=>[key,{intervalSeconds:0,selectedId:key==='adverts'?rehearsalAdverts[0].id:key==='activities'?rehearsalActivities[0].id:'tracker',enabledIds:key==='adverts'?rehearsalAdverts.map(a=>a.id):key==='activities'?rehearsalActivities.map(a=>a.id):key==='promos'?rehearsalPromotions.map(a=>a.id):[],custom:[],direction:'right',trigger:'',durationSeconds:key==='nowplaying'?10:15}]));}
export function normalizePlayoutSettings(value={},nested=false){
 const result=defaultPlayoutSettings();
 for(const key of timedLayers){const v=value[key]||{};const r=result[key];
  if(v.intervalSeconds!==undefined&&(!Number.isInteger(v.intervalSeconds)||v.intervalSeconds<0||v.intervalSeconds>86400))throw Error('Frequency must be between 0 and 86400 seconds.');
  if(v.durationSeconds!==undefined&&(!Number.isInteger(v.durationSeconds)||v.durationSeconds<5||v.durationSeconds>120))throw Error('Choose a duration from 5 to 120 seconds.');
  r.intervalSeconds=v.intervalSeconds??r.intervalSeconds;r.durationSeconds=v.durationSeconds??r.durationSeconds;
  if(v.direction!==undefined&&!['left','right','random'].includes(v.direction))throw Error('Choose left, right or random.');r.direction=v.direction||r.direction;
  r.startMode=v.startMode==='scheduled'?'scheduled':'immediate';r.scheduleToken=typeof v.scheduleToken==='string'?v.scheduleToken.slice(0,80):'';r.scheduledAt=Number.isFinite(v.scheduledAt)&&v.scheduledAt>=0?v.scheduledAt:0;
  r.saveToken=typeof v.saveToken==='string'?v.saveToken.slice(0,80):'';
  r.trigger=typeof v.trigger==='string'?v.trigger.slice(0,80):'';
  if(key==='subscribe'||key==='sleigh'){r.scale=v.scale??1;if(!Number.isFinite(r.scale)||r.scale<.25||r.scale>(key==='subscribe'?3:1))throw Error('Choose a valid artwork size (Subscribe: 25%–300%).');r.artwork=null;if(v.artwork){if(!/^[a-f0-9-]{36}$/.test(v.artwork.assetId||'')||typeof v.artwork.name!=='string'||v.artwork.name.length>150)throw Error('Choose valid subscribe artwork.');r.artwork={assetId:v.artwork.assetId,name:v.artwork.name};}}
  if(key==='sleigh'){r.position=v.position==='custom'?'custom':'default';r.x=Math.round(Math.max(0,Math.min(1920,Number(v.x)||510)));r.y=Math.round(Math.max(0,Math.min(1080,Number(v.y)||128)));}
  if(key==='subscribe'){r.position=v.position??'bottom';if(!['top','middle','bottom','custom'].includes(r.position))throw Error('Choose a subscribe position.');r.x=Math.round(Math.max(0,Math.min(1920,Number(v.x)||0)));r.y=Math.round(Math.max(0,Math.min(1080,Number(v.y)||0)));}
  if(key==='nowplaying'){Object.assign(r,normalizeBannerMotion(v));r.scale=v.scale??1;r.position=v.position??'bottom';if(!Number.isFinite(r.scale)||r.scale<.4||r.scale>1||!['top','middle','bottom','custom'].includes(r.position))throw Error('Choose a Now playing size and position.');if(r.position==='custom'){r.x=v.x??192;r.y=v.y??600;if(!Number.isFinite(r.x)||!Number.isFinite(r.y)||r.x<0||r.x>1920||r.y<0||r.y>1080)throw Error('Choose valid Now playing coordinates.');r.x=Math.round(r.x);r.y=Math.round(r.y);}}
  if(key==='graphics'){
   r.name=typeof v.name==='string'?v.name.trim().slice(0,60):'';
   r.effectSpeed=['fit','slow','normal','fast'].includes(v.effectSpeed)?v.effectSpeed:'fit';
   r.stopToken=typeof v.stopToken==='string'?v.stopToken.slice(0,80):'';
   r.entries=[];
   if(!nested&&v.entries!==undefined){if(!Array.isArray(v.entries)||v.entries.length>100)throw Error('Save up to 100 graphics.');const seen=new Set();r.entries=v.entries.map(entry=>{const c=normalizePlayoutSettings({graphics:entry},true).graphics;if(!c.artwork||seen.has(c.artwork.assetId))throw Error('Choose a unique saved graphic.');seen.add(c.artwork.assetId);delete c.entries;return {...c,scheduled:!!entry.scheduled,trigger:'',startMode:'scheduled'};});}

   r.onScreenEffect=v.onScreenEffect??'none';if(!graphicEffects.some(([id])=>id===r.onScreenEffect))throw Error('Choose a valid on-screen animation.');
   r.position=v.position==='custom'?'custom':'center';
   Object.assign(r,normalizeBannerMotion(v));r.artwork=null;
   if(v.artwork){if(!/^[a-f0-9-]{36}$/.test(v.artwork.assetId||'')||typeof v.artwork.name!=='string'||v.artwork.name.length>150)throw Error('Choose a saved graphic.');r.artwork={assetId:v.artwork.assetId,name:v.artwork.name};}
   for(const [field,fallback,min,max] of [['scale',1,.001,2],['x',480,0,1920],['y',270,0,1080],['headlineX',50,0,100],['headlineY',50,0,100],['headlineSize',48,12,160]]){r[field]=v[field]??fallback;if(!Number.isFinite(r[field])||r[field]<min||r[field]>max)throw Error('Choose a valid graphic size or position.');}
   r.flipX=!!v.flipX;r.flipY=!!v.flipY;r.headline=v.headline??'';if(typeof r.headline!=='string'||r.headline.length>120)throw Error('Keep the headline under 120 characters.');
   r.headlineColor=v.headlineColor??'#ffffff';if(!/^#[0-9a-f]{6}$/i.test(r.headlineColor))throw Error('Choose a headline colour.');
  }
  if(key==='runner'){r.speed=v.speed??1;if(![.5,.75,1,1.5,2].includes(r.speed))throw Error('Choose a Santa runner speed.');}
  if(key==='sleigh'){r.flightSeconds=v.flightSeconds??15;if(![6,10,15,25,40].includes(r.flightSeconds))throw Error('Choose a flyover speed.');}
  if(key==='activities'&&v.custom){if(!Array.isArray(v.custom)||v.custom.length>30)throw Error('Save up to 30 custom activities.');r.custom=v.custom.map(a=>{
   if(typeof a.id!=='string'||!a.id.startsWith('custom-')||a.id.length>80||!['choice','quiz','conversation','share'].includes(a.kind)||typeof a.question!=='string'||!a.question.trim()||a.question.length>120||typeof a.text!=='string'||a.text.length>240)throw Error('Add an activity title (up to 120 characters) and message (up to 240).');
   if(['choice','quiz'].includes(a.kind)&&(!Array.isArray(a.options)||a.options.length!==2||a.options.some(o=>typeof o!=='string'||!o.trim()||o.length>40)))throw Error('Add two answers, up to 40 characters each.');
   if(a.title!==undefined&&(typeof a.title!=='string'||a.title.length>60))throw Error('Keep the activity name under 60 characters.');
   return {id:a.id,title:a.title?.trim()||a.question.trim(),kind:a.kind,question:a.question.trim(),text:a.text,options:['choice','quiz'].includes(a.kind)?a.options.map(o=>o.trim()):[],correctIndex:a.correctIndex===1?1:0,prefix:'ANSWER'};
  });}
  if(key==='adverts'&&v.custom){if(!Array.isArray(v.custom)||v.custom.length>30)throw Error('Use up to 30 uploaded adverts.');r.custom=v.custom.map(a=>{
   if(!/^[a-f0-9-]{36}$/.test(a.assetId||'')||a.id!=='custom-ad-'+a.assetId||typeof a.title!=='string'||!a.title.trim()||a.title.length>150||![a.width,a.height].every(n=>Number.isInteger(n)&&n>0)||a.width*a.height>40000000)throw Error('Choose a valid uploaded advert image.');
   return {id:a.id,assetId:a.assetId,title:a.title.trim(),width:a.width,height:a.height};
  });}
  const ids=key==='adverts'?[...rehearsalAdverts,...r.custom].map(a=>a.id):key==='activities'?[...rehearsalActivities,...r.custom].map(a=>a.id):rehearsalPromotions.map(a=>a.id);
  r.selectedId=(ids.includes(v.selectedId)||key==='adverts'&&v.selectedId==='all-adverts'||key==='promos'&&v.selectedId==='all-promotions'||key==='activities'&&v.selectedId==='all-activities')?v.selectedId:r.selectedId;
  if(Array.isArray(v.enabledIds))r.enabledIds=[...new Set(v.enabledIds.filter(id=>ids.includes(id)))];
 }
 return result;
}
export function timedSources(scene,settings=normalizePlayoutSettings(scene.playout)){
 return timedLayers.flatMap(key=>{
  const config=settings[key];
  if(key!=='graphics')return [{key,clockKey:key,config,enabled:!!scene.layers[key]}];
  return [{key,clockKey:key,config:{...config,testEffect:!!scene.playout?.graphics?.testEffect,intervalSeconds:config.entries.length?0:config.intervalSeconds},enabled:!!scene.layers[key]&&!!config.artwork},...config.entries.map(item=>({key,clockKey:'graphics:'+item.artwork.assetId,config:{...item,selectedId:item.artwork.assetId,startMode:'scheduled',trigger:''},enabled:!!scene.layers.graphics&&item.scheduled&&!!item.name&&item.intervalSeconds>0}))];
 });
}
export function graphicEventAllowed(event,scene){
 if(event.key!=='graphics')return true;
 const config=scene.playout?.graphics,item=config?.entries?.find(e=>e.artwork?.assetId===event.config.artwork?.assetId);
 if(item&&(item.stopToken||'')!==(event.config.stopToken||''))return false;
 return event.manual||!!item?.scheduled||(!config?.entries?.length&&config?.intervalSeconds>0);
}
// One scheduler per monitor. Unrelated edits do not reset another layer's clock.
export function createPlayoutScheduler(){
 const clocks=new Map();
 return {tick(scene,now){const settings=normalizePlayoutSettings(scene.playout),events=[];
  for(const {key,clockKey,config,enabled} of timedSources(scene,settings)){const old=clocks.get(clockKey);const signature=JSON.stringify([config.selectedId,config.direction,config.trigger,config.scheduleToken,config.durationSeconds,config.speed,config.flightSeconds,config.scale,config.artwork,key==='activities'?config.custom.find(item=>item.id===config.selectedId):key==='adverts'?config.custom.find(item=>item.id===config.selectedId)?.assetId:null]);
   const effectiveSignature=key==='graphics'?JSON.stringify([config.trigger,config.scheduleToken,config.artwork?.assetId]):signature;const changed=!old||effectiveSignature!==old.signature;const saved=!!config.saveToken&&config.saveToken!==old?.saveToken;const start=enabled&&!saved&&(!old?.enabled||changed);const frequencyChanged=!old||old.interval!==config.intervalSeconds;let due=old?.due??Infinity,index=old?.index??0;
   if(!enabled||!config.intervalSeconds)due=Infinity;else if(start||frequencyChanged)due=(start&&config.startMode==='scheduled'&&!config.trigger?config.scheduledAt||now:now)+config.intervalSeconds*1000;
   if(start&&(config.startMode!=='scheduled'||config.trigger)||enabled&&now>=due){let id=config.selectedId;
    if(!(start&&(config.startMode!=='scheduled'||config.trigger))&&['adverts','activities','promos'].includes(key)){if(!config.enabledIds.length){due=now+config.intervalSeconds*1000;clocks.set(clockKey,{saveToken:config.saveToken,enabled,signature:effectiveSignature,interval:config.intervalSeconds,due,index});continue;}id=config.enabledIds[index%config.enabledIds.length];index++;}
    if(start&&(config.startMode!=='scheduled'||config.trigger))index=Math.max(0,config.enabledIds.indexOf(id)+1);
    events.push({key,id:key==='graphics'?config.artwork?.assetId:id,clockKey,config,manual:!!(start&&(config.startMode!=='scheduled'||config.trigger))});due=config.intervalSeconds?now+config.intervalSeconds*1000:Infinity;
   }
   clocks.set(clockKey,{saveToken:config.saveToken,enabled,signature:effectiveSignature,interval:config.intervalSeconds,due,index});
  }return events;}, status(){return Object.fromEntries([...clocks].map(([key,c])=>[key,{nextAt:Number.isFinite(c.due)?c.due:null}]));}
 };
}
