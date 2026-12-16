import {validateCalendar} from './playoutCalendar.js';
import {normalizeCountdown} from '../../public/overlay-countdown.js';
import {normalizeBannerMotion} from '../../public/overlay-banner-motion.js';
import {bannerThemes} from '../../public/overlay-banner-themes.js';
import {normalizePlayoutSettings,timedLayers} from '../../public/overlay-playout-settings.js';
import {saveGraphic} from '../../public/overlay-graphics-library.js';
export const layerNames = {ticker:'Gift Wish Ticker',brand:'North Pole Badge',machine:'Message Machine',countdown:'Christmas Countdown',adverts:'Advert Strip',activities:'Interactive Activities',promos:'App Promotions',runner:'Santa Runner',sleigh:'Sleigh Flyer',subscribe:'Subscribe Banner',nowplaying:'Now Playing',graphics:'Custom Graphics'};
export const defaultScene = () => ({countdown:normalizeCountdown(),layers:Object.fromEntries(Object.keys(layerNames).map(k=>[k,!['nowplaying','graphics'].includes(k)])),banner:{durationSeconds:10,scale:1,theme:'christmas',visible:false,title:'Live from the North Pole',text:'Christmas magic, all day long',fullscreen:false,position:'bottom',...normalizeBannerMotion()}});
export function validateScene(value) {
 if(!value || Object.keys(layerNames).some(k=>!(['nowplaying','graphics'].includes(k)&&value.layers?.[k]===undefined)&&typeof value.layers?.[k]!=='boolean'))throw Error('Choose a visibility setting for every layer.');
 const b=value.banner;if(!b||typeof b.visible!=='boolean'||typeof b.fullscreen!=='boolean'||typeof b.title!=='string'||typeof b.text!=='string'||b.title.length>80||b.text.length>240)throw Error('Keep the banner title under 80 characters and text under 240.');
 if(!['top','middle','bottom','custom'].includes(b.position))throw Error('Choose a banner position.');
 if(b.position==='custom'&&![b.x,b.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1920))throw Error('Choose valid banner coordinates.');
 if(b.position==='custom'&&b.y>1080)throw Error('Banner Y must be within the 1080-pixel output.');
 const durationSeconds=b.durationSeconds??10;if(!Number.isInteger(durationSeconds)||(durationSeconds!==0&&(durationSeconds<5||durationSeconds>120)))throw Error('Choose a banner duration from 5 to 120 seconds, or Until taken out.');
 const scale=b.scale??1;if(!Number.isFinite(scale)||scale<.25||scale>1)throw Error('Choose a banner size between 25% and 100%.');
 const motion=normalizeBannerMotion(b);
 if(b.theme!==undefined&&!bannerThemes.some(t=>t.id===b.theme))throw Error('Choose one of the eight banner styles.');
 const picture=value.picture;
 if(picture&&(!/^[a-f0-9-]{36}$/.test(picture.assetId)||typeof picture.name!=='string'||picture.name.length>150||typeof picture.visible!=='boolean'||!['contain','cover'].includes(picture.fit)))throw Error('Choose a valid local full-screen image.');
 const pictureDuration=picture?.durationSeconds??10;if(!Number.isInteger(pictureDuration)||(pictureDuration!==0&&(pictureDuration<5||pictureDuration>120)))throw Error('Choose an image duration from 5 to 120 seconds, or Until taken out.');
 return {countdown:normalizeCountdown(value.countdown),picture:picture?{assetId:picture.assetId,name:picture.name,visible:picture.visible,fit:picture.fit,durationSeconds:pictureDuration}:null,playout:normalizePlayoutSettings(value.playout),layers:Object.fromEntries(Object.keys(layerNames).map(k=>[k,!!value.layers[k]])),banner:{durationSeconds,scale,theme:b.theme||'christmas',visible:b.visible,fullscreen:b.fullscreen,title:b.title.trim(),text:b.text.trim(),position:b.position,...(b.position==='custom'?{x:Math.round(b.x),y:Math.round(b.y)}:{}),...motion}};
}
export function effectivePlayout(state,now=Date.now()) {
 let scene=state.scene,index=-1,remaining=0;
 if(state.startedAt){let elapsed=(now-Date.parse(state.startedAt))/1000;for(let i=0;i<state.queue.length;i++){if(elapsed<state.queue[i].seconds){scene=state.queue[i].scene;if(scene.banner.visible&&scene.banner.durationSeconds!==0)scene={...scene,banner:{...scene.banner,expiresAt:now-elapsed*1000+(scene.banner.durationSeconds??10)*1000}};index=i;remaining=Math.ceil(state.queue[i].seconds-elapsed);break;}elapsed-=state.queue[i].seconds;}}
 if(scene.banner.visible&&Number.isFinite(scene.banner.expiresAt)&&now>=scene.banner.expiresAt)scene={...scene,banner:{...scene.banner,visible:false}};
 if(scene.picture?.visible&&Number.isFinite(scene.picture.expiresAt)&&now>=scene.picture.expiresAt)scene={...scene,picture:{...scene.picture,visible:false}};
 if(index<0&&state.bannerSchedule?.intervalSeconds>0){
  const interval=state.bannerSchedule.intervalSeconds*1000,anchor=state.bannerSchedule.startedAt;
  const cycle=Math.floor((now-anchor)/interval),start=anchor+cycle*interval;
  if(cycle>=1&&now<start+(scene.banner.durationSeconds||10)*1000)scene={...scene,banner:{...scene.banner,visible:true,animationToken:`scheduled-banner:${start}`,expiresAt:start+(scene.banner.durationSeconds||10)*1000}};
 }
 return {scene,index,remaining,running:index>=0};
}
export function changePlayout(state,body,now=Date.now()) {
 const next=structuredClone(state);const current=effectivePlayout(state,now);
 if(body.action==='preset-save'){
  const name=typeof body.name==='string'?body.name.trim():'';
  if(!name||name.length>60)throw Error('Give the preset a name of up to 60 characters.');
  if(typeof body.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(body.id))throw Error('Choose a valid preset.');
  const presets=next.presets||[],existing=presets.find(p=>p.id===body.id);
  if(!existing&&presets.length>=30)throw Error('Save up to 30 presets.');
  if(presets.some(p=>p.id!==body.id&&p.name.toLowerCase()===name.toLowerCase()))throw Error('A preset already has that name.');
  const scene=validateScene(body.scene),queue=changePlayout({...state,activePreset:null},{action:'queue',queue:body.queue||[]},now).queue;
  const interval=body.bannerIntervalSeconds||0;
  if(!Number.isInteger(interval)||interval<0||interval>86400)throw Error('Choose a valid banner frequency.');
  const preset={id:body.id,name,scene,queue,bannerIntervalSeconds:interval,...(existing?.calendar?{calendar:existing.calendar}:{})};
  next.presets=existing?presets.map(p=>p.id===body.id?preset:p):[...presets,preset];
  return next;
 }else if(body.action==='preset-calendar'){
  const preset=next.presets?.find(p=>p.id===body.id);if(!preset)throw Error('Choose a saved preset first.');
  if(body.name!==undefined){
   const name=typeof body.name==='string'?body.name.trim():'';
   if(!name||name.length>60)throw Error('Give the preset a name of up to 60 characters.');
   if(next.presets.some(p=>p.id!==body.id&&p.name.toLowerCase()===name.toLowerCase()))throw Error('A preset already has that name.');
   preset.name=name;if(next.activePreset?.id===body.id)next.activePreset.name=name;
  }
  if(body.calendar!==undefined)preset.calendar=body.calendar?.enabled===false?{...preset.calendar,enabled:false}:validateCalendar(body.calendar,next.presets,body.id,now);
  if(preset.calendar&&!preset.calendar.enabled&&next.calendarRun?.id===body.id)delete next.calendarRun;
  else if(body.calendar!==undefined&&next.calendarRun?.id===body.id){
   const {endAt,endAction,endPresetId}=preset.calendar;
   Object.assign(next.calendarRun,{endAt,endAction,endPresetId});
  }
  return next;
 }else if(body.action==='preset-reorder'){
  const presets=next.presets||[],ids=body.ids;
  if(!Array.isArray(ids)||ids.length!==presets.length||new Set(ids).size!==ids.length||ids.some(id=>!presets.some(p=>p.id===id)))throw Error('Choose the complete preset order.');
  next.presets=ids.map(id=>presets.find(p=>p.id===id));return next;
 }else if(body.action==='preset-delete'){
  if(next.presets?.some(p=>p.calendar?.enabled&&p.calendar.endAction==='preset'&&p.calendar.endPresetId===body.id))throw Error('Another calendar switches to this preset. Update that calendar before deleting it.');
  if(next.calendarRun?.id===body.id)delete next.calendarRun;
  next.presets=(next.presets||[]).filter(p=>p.id!==body.id);return next;
 }else if(body.action==='preset-apply'){
  const preset=next.presets?.find(p=>p.id===body.id);if(!preset)throw Error('Choose a saved preset first.');
  delete next.calendarRun;
  next.scene=validateScene(preset.scene);next.queue=structuredClone(preset.queue);next.startedAt=null;
  for(const config of Object.values(next.scene.playout)){
   config.trigger='';config.startMode='scheduled';config.scheduledAt=now;config.scheduleToken=String(now);config.saveToken='';
   for(const entry of config.entries||[]){entry.trigger='';entry.startMode='scheduled';entry.scheduledAt=now;entry.scheduleToken=String(now);}
  }
  next.bannerSchedule=preset.bannerIntervalSeconds?{intervalSeconds:preset.bannerIntervalSeconds,startedAt:now}:null;
  if(next.bannerSchedule)next.scene.banner.visible=false;
  else if(next.scene.banner.visible&&next.scene.banner.durationSeconds)next.scene.banner.expiresAt=now+next.scene.banner.durationSeconds*1000;
  if(next.scene.picture?.visible&&next.scene.picture.durationSeconds)next.scene.picture.expiresAt=now+next.scene.picture.durationSeconds*1000;
  next.activePreset={id:preset.id,name:preset.name,modified:false};
  // Restart timers from application, without replaying old runtime events.
  delete next.runtime;
  return next;
 }
 if(next.activePreset)next.activePreset={...next.activePreset,modified:true};
 if(body.action==='scene'){next.scene=validateScene(body.scene);const existingGraphics=normalizePlayoutSettings(current.scene.playout).graphics,candidateGraphics=normalizePlayoutSettings(next.scene.playout).graphics;let mergedGraphics=existingGraphics;for(const item of candidateGraphics.entries)mergedGraphics=saveGraphic(mergedGraphics,item);next.scene.playout={...normalizePlayoutSettings(next.scene.playout),graphics:{...candidateGraphics,entries:mergedGraphics.entries}};if(next.scene.picture?.visible&&next.scene.picture.durationSeconds)next.scene.picture.expiresAt=now+next.scene.picture.durationSeconds*1000;if(next.scene.banner.visible&&next.scene.banner.durationSeconds)next.scene.banner.expiresAt=now+next.scene.banner.durationSeconds*1000;next.startedAt=null;if(!next.scene.banner.visible&&!body.preserveBannerSchedule)next.bannerSchedule=null;}
 else if(body.action==='banner-settings'){const candidate=validateScene({...current.scene,banner:{...body.banner,visible:current.scene.banner.visible,animationToken:current.scene.banner.animationToken,expiresAt:current.scene.banner.expiresAt}});next.scene={...current.scene,banner:{...candidate.banner,expiresAt:current.scene.banner.expiresAt}};next.startedAt=null;}
 else if(body.action==='countdown-settings'){next.scene={...current.scene,countdown:normalizeCountdown(body.countdown)};next.startedAt=null;}
 else if(body.action==='source-settings'){
  const key=body.source;if(!timedLayers.includes(key))throw Error('Choose a source.');const settings=normalizePlayoutSettings(current.scene.playout),config=normalizePlayoutSettings({[key]:body.config})[key];
  if(key==='graphics'){next.scene={...current.scene,playout:{...settings,graphics:saveGraphic(settings.graphics,config)}};return next;}
  if(String(config.selectedId).startsWith('all-'))config.selectedId=settings[key].selectedId;
  next.scene={...current.scene,playout:{...settings,[key]:{...config,intervalSeconds:settings[key].intervalSeconds,trigger:'',startMode:'scheduled',scheduledAt:settings[key].scheduledAt,scheduleToken:settings[key].scheduleToken,saveToken:String(now)}}};next.startedAt=null;
 }
 else if(['graphic-show','graphic-out','graphic-schedule-add','graphic-schedule-remove'].includes(body.action)){
  const settings=normalizePlayoutSettings(current.scene.playout);let graphics=settings.graphics;
  if(body.config)graphics=saveGraphic(graphics,normalizePlayoutSettings({graphics:body.config}).graphics);
  const id=body.assetId||body.config?.artwork?.assetId,item=graphics.entries.find(e=>e.artwork.assetId===id);
  if(!item)throw Error('Choose a saved graphic first.');
  if(body.action==='graphic-schedule-add'){
   if(!item.name.trim())throw Error('Give this graphic a name before adding it to the schedule.');
   const interval=body.config?.intervalSeconds??item.intervalSeconds;if(!Number.isInteger(interval)||interval<1||interval>86400)throw Error('Choose a repeat frequency first.');
   Object.assign(item,{scheduled:true,intervalSeconds:interval,scheduledAt:now,scheduleToken:String(now)+':'+id});
  }
  if(body.action==='graphic-schedule-remove'||body.action==='graphic-out'){
   item.stopToken=String(now)+':'+id;
   if(body.action==='graphic-schedule-remove')item.scheduled=false;
   if(graphics.artwork?.assetId===id)graphics={...graphics,trigger:'',startMode:'scheduled',stopToken:item.stopToken};
   if(next.runtime){next.runtime.pending=next.runtime.pending.filter(e=>e.key!=='graphics'||e.id!==id);if(next.runtime.active?.key==='graphics'&&next.runtime.active.id===id)next.runtime.active=null;}
  }
  if(body.action==='graphic-show')graphics={...item,entries:graphics.entries,trigger:'push:'+now,saveToken:'',startMode:'immediate',intervalSeconds:0};
  next.scene={...current.scene,layers:{...current.scene.layers,...(['graphic-show','graphic-schedule-add'].includes(body.action)?{graphics:true}:{})},playout:{...settings,graphics}};next.startedAt=null;
 }
 else if(body.action==='schedule-add'||body.action==='schedule-remove'){
  const key=body.source;if(!timedLayers.includes(key))throw Error('Choose a source to schedule.');
  const settings=normalizePlayoutSettings(current.scene.playout);let config;
  if(body.action==='schedule-add'){config=normalizePlayoutSettings({[key]:body.config})[key];if(!config.intervalSeconds)throw Error('Choose a repeat frequency first.');if(['adverts','activities','promos'].includes(key)&&!config.enabledIds.length)throw Error('Select at least one rotation item.');config={...config,trigger:'',startMode:'scheduled',scheduledAt:now,scheduleToken:String(now)+':'+key};}
  else config={...settings[key],intervalSeconds:0};
  next.scene={...current.scene,layers:{...current.scene.layers,...(body.action==='schedule-add'?{[key]:true}:{})},playout:{...settings,[key]:config}};next.startedAt=null;
 }
 else if(body.action==='picture-show'){
  if(!body.picture?.assetId)throw Error('Choose an image first.');
  const picture=validateScene({...current.scene,picture:{...body.picture,visible:true}}).picture;
  next.scene={...current.scene,picture:{...picture,expiresAt:picture.durationSeconds?now+picture.durationSeconds*1000:undefined}};next.startedAt=null;
 }
 else if(body.action==='picture-out'){next.scene={...current.scene,picture:current.scene.picture?{...current.scene.picture,visible:false}:null};next.startedAt=null;}
 else if(body.action==='banner-show'){
  const banner=validateScene({...current.scene,banner:{...body.banner,visible:true,fullscreen:false}}).banner;
  next.scene={...current.scene,banner:{...banner,animationToken:`manual-banner:${now}`,expiresAt:banner.durationSeconds?now+banner.durationSeconds*1000:undefined}};next.startedAt=null;
 }
 else if(body.action==='banner-schedule-add'){
  const interval=body.intervalSeconds;
  if(!Number.isInteger(interval)||interval<30||interval>86400)throw Error('Choose a repeat frequency from 30 seconds to 24 hours.');
  const banner=validateScene({...current.scene,banner:body.banner}).banner;
  if(!banner.durationSeconds||banner.durationSeconds>=interval)throw Error('Choose an on-screen duration shorter than the repeat frequency.');
  next.scene={...current.scene,banner:{...banner,visible:current.scene.banner.visible,expiresAt:current.scene.banner.expiresAt}};
  next.bannerSchedule={intervalSeconds:interval,startedAt:now};next.startedAt=null;
 }
 else if(body.action==='banner-schedule-remove'){next.bannerSchedule=null;next.scene={...current.scene,banner:{...current.scene.banner,visible:false}};next.startedAt=null;}
 else if(body.action==='banner-out'){next.bannerSchedule=null;next.scene={...current.scene,banner:{...current.scene.banner,visible:false}};next.startedAt=null;}
 else if(body.action==='clear'){delete next.calendarRun;next.bannerSchedule=null;next.scene=defaultScene();next.scene.playout={...normalizePlayoutSettings(current.scene.playout),graphics:normalizePlayoutSettings(current.scene.playout).graphics};next.scene.banner={...current.scene.banner,visible:false};for(const key of Object.keys(layerNames))next.scene.layers[key]=false;next.startedAt=null;}
 else if(body.action==='queue'){
  if(!Array.isArray(body.queue)||body.queue.length>20)throw Error('Use up to 20 cues.');
  next.queue=body.queue.map(c=>{if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60||!Number.isInteger(c.seconds)||c.seconds<5||c.seconds>3600)throw Error('Each cue needs a name and a duration from 5 to 3600 seconds.');return {name:c.name.trim(),seconds:c.seconds,scene:validateScene(c.scene)};});next.startedAt=null;next.scene=current.scene;
 }else if(body.action==='start'){if(!next.queue.length)throw Error('Add a cue first.');next.startedAt=new Date(now).toISOString();}
 else if(body.action==='stop'){next.scene=current.scene;next.startedAt=null;}
 else if(body.action==='next'){if(!current.running)throw Error('Start the running order first.');const passed=next.queue.slice(0,current.index+1).reduce((n,c)=>n+c.seconds,0);next.startedAt=new Date(now-passed*1000).toISOString();}
 else throw Error('Choose a playout action.');
 return next;
}

// A source push must not be blocked by another source's preview-only selection.
export function previewCycleBlocker(scene,source){
 const cycles={adverts:'all-adverts',activities:'all-activities',promos:'all-promotions'};
 return Object.keys(cycles).find(key=>(!source||source===key)&&scene.layers?.[key]&&scene.playout?.[key]?.selectedId===cycles[key]);
}
