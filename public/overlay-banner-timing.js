// Repeated scene polls and text/position edits must not restart the display timer.
export function createBannerTiming(update,{now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let requested=false,token='',started=0,timer=null,current=null;
 return {update(b){const time=now();if(b.visible&&(!requested||token!==(b.animationToken||'')))started=time;requested=!!b.visible;token=b.animationToken||'';current=b;if(timer!==null)clearTimer(timer);timer=null;
 const duration=b.durationSeconds??10,deadline=Number.isFinite(b.expiresAt)?b.expiresAt:started+duration*1000;
 const visible=requested&&(!duration||time<deadline);update({...b,visible});
 if(visible&&duration)timer=setTimer(()=>{timer=null;update({...current,visible:false});},Math.max(0,deadline-time));
 },dispose(){if(timer!==null)clearTimer(timer);timer=null;}};
}
