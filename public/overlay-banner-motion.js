export const bannerMotions=[
 {id:'ease',in:'Ease in',out:'Ease out'},
 {id:'burst',in:'Burst in',out:'Burst out'},
 {id:'dissolve',in:'Dissolve in',out:'Dissolve out'},
 {id:'fade',in:'Fade in',out:'Fade out'},
 {id:'left',in:'Slide from left',out:'Slide to left'},
 {id:'right',in:'Slide from right',out:'Slide to right'},
 {id:'up',in:'Slide up from bottom',out:'Slide up to top'},
 {id:'down',in:'Slide down from top',out:'Slide down to bottom'},
 {id:'zoom',in:'Zoom in',out:'Zoom out'},
 {id:'wipe',in:'Wipe in',out:'Wipe out'},
 {id:'cut',in:'Cut in · instant',out:'Cut out · instant'}
];
export function normalizeBannerMotion(b={}){
 const entrance=b.entrance??'up',exit=b.exit??'fade',inDuration=b.inDuration??550,outDuration=b.outDuration??450;
 if(![entrance,exit].every(id=>bannerMotions.some(m=>m.id===id)))throw Error('Choose a valid in and out animation.');
 if(![inDuration,outDuration].every(n=>Number.isInteger(n)&&n>=100&&n<=2000))throw Error('Animation duration must be between 100 and 2000 ms.');
 if(b.animationToken!==undefined&&(typeof b.animationToken!=='string'||b.animationToken.length>80))throw Error('Invalid banner playback request.');
 return {entrance,exit,inDuration,outDuration,animationToken:b.animationToken||''};
}
export function bannerAnimation(id,direction){
 const incoming=direction==='in';
 const rest={opacity:1,transform:'none',filter:'blur(0px)',clipPath:'inset(0% 0% 0% 0%)'};
 let edge={...rest,opacity:0};
 if(id==='ease')edge.transform=`translateY(${incoming?24:-24}px) scale(.98)`;
 if(id==='zoom')edge.transform='scale(.8)';
 if(id==='dissolve')edge.filter='blur(12px)';
 if(id==='left')edge.transform='translateX(-110vw)';
 if(id==='right')edge.transform='translateX(110vw)';
 if(id==='up')edge.transform=`translateY(${incoming?'':'-'}110vh)`;
 if(id==='down')edge.transform=`translateY(${incoming?'-':''}110vh)`;
 if(id==='wipe'){edge.opacity=1;edge.clipPath=incoming?'inset(0% 100% 0% 0%)':'inset(0% 0% 0% 100%)';}
 if(id==='burst')return {frames:incoming?[{...edge,transform:'scale(.55)'},{...rest,transform:'scale(1.06)',offset:.72},rest]:[rest,{...rest,transform:'scale(.96)',offset:.2},{...edge,transform:'scale(1.3)',filter:'blur(5px)'}],easing:'cubic-bezier(.2,.65,.3,1)'};
 return {frames:incoming?[edge,rest]:[rest,edge],easing:id==='fade'||id==='dissolve'?'linear':'cubic-bezier(.22,.61,.36,1)'};
}
// Visibility changes animate once; repeated scene polls and text edits never restart them.
export function createBannerMotion(element,{render,reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,snapshot=()=>{const css=getComputedStyle(element);return {opacity:css.opacity,transform:css.transform,filter:css.filter,clipPath:css.clipPath};}}={}){
 let visible=false,replay='',animation=null,generation=0;
 function play(direction,config,restart=false){
  // Explicit replays start at the selected effect's first frame, not an
  // interrupted exit or the last visible pose of the previous animation.
  const interrupted=animation&&!restart?snapshot():null;
  const version=++generation;
  if(animation){animation.cancel();animation=null;}
  const incoming=direction==='in',id=incoming?config.entrance:config.exit;
  element.hidden=false;element.dataset.motionPhase=incoming?'entering':'exiting';element.dataset.motionEffect=id;
  function finish(){if(version!==generation)return;element.hidden=!incoming;element.dataset.motionPhase=incoming?'visible':'hidden';if(animation){animation.cancel();animation=null;}}
  if(id==='cut'||reducedMotion()){finish();return;}
  const {frames,easing}=bannerAnimation(id,direction);
  if(interrupted)frames[0]=interrupted;
  animation=element.animate(frames,{duration:incoming?config.inDuration:config.outDuration,easing,fill:'both'});
  animation.onfinish=finish;
 }
 return {update(b){const config=normalizeBannerMotion(b),next=!!b.visible;
  if(next){render?.(b);const restart=config.animationToken!==replay;if(!visible||restart)play('in',config,restart);}
  else if(visible)play('out',config);
  visible=next;replay=config.animationToken;
 },settle(){generation++;animation?.cancel();animation=null;element.hidden=!visible;element.dataset.motionPhase=visible?'visible':'hidden';},dispose(){generation++;animation?.cancel();animation=null;element.hidden=true;}};
}
