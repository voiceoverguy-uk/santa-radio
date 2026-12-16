import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultScene,changePlayout,effectivePlayout,validateScene} from '../src/lib/overlayPlayout.js';
const base=()=>({scene:defaultScene(),queue:[],startedAt:null});
test('preview edits cannot change program until taken',()=>{const s=base(),draft=structuredClone(s.scene);draft.banner.visible=true;draft.banner.text='<script>not HTML</script>';assert.equal(s.scene.banner.visible,false);assert.equal(changePlayout(s,{action:'scene',scene:draft}).scene.banner.text,draft.banner.text);});
test('timed cues, next, hold and manual override',()=>{let s=base();const cue=defaultScene();cue.banner.visible=true;s=changePlayout(s,{action:'queue',queue:[{name:'Welcome',seconds:10,scene:cue},{name:'Clear',seconds:5,scene:defaultScene()}]},1000);s=changePlayout(s,{action:'start'},1000);assert.equal(effectivePlayout(s,6000).remaining,5);assert.equal(effectivePlayout(s,11000).index,1);assert.equal(effectivePlayout(s,16000).running,false);assert.equal(effectivePlayout(s,16000).scene.banner.visible,false);assert.equal(effectivePlayout(changePlayout(s,{action:'next'},3000),3000).index,1);const held=changePlayout(s,{action:'stop'},3000);assert.equal(held.startedAt,null);assert.equal(held.scene.banner.visible,true);assert.equal(changePlayout(s,{action:'scene',scene:defaultScene()},3000).startedAt,null);});
test('all out stops sequence and hides all layers including banner',()=>{const s=changePlayout(base(),{action:'clear'});assert.ok(Object.values(s.scene.layers).every(v=>v===false));assert.equal(s.scene.banner.visible,false);});
test('reject malformed scenes and durations',()=>{assert.throws(()=>validateScene({}));const s=defaultScene();s.banner.entrance='invalid';assert.throws(()=>validateScene(s));assert.throws(()=>changePlayout(base(),{action:'queue',queue:[{name:'bad',seconds:0,scene:defaultScene()}]}));});

import {createPlayoutScheduler,normalizePlayoutSettings} from '../public/overlay-playout-settings.js';
test('repeat clocks survive unrelated edits and stop when layer is out',()=>{
 const scheduler=createPlayoutScheduler(),scene=defaultScene();Object.keys(scene.layers).forEach(k=>scene.layers[k]=false);scene.layers.runner=true;scene.playout=normalizePlayoutSettings({runner:{intervalSeconds:20}});
 assert.deepEqual(scheduler.tick(scene,1000).map(e=>e.key),['runner']);
 scene.banner.text='Unrelated change';assert.equal(scheduler.tick(scene,20000).length,0);assert.equal(scheduler.status().runner.nextAt,21000);
 assert.equal(scheduler.tick(scene,21000)[0].key,'runner');scene.layers.runner=false;assert.equal(scheduler.tick(scene,42000).length,0);assert.equal(scheduler.status().runner.nextAt,null);
});
test('advert rotation excludes deselected graphics and empty rotations stay paused',()=>{
 const scheduler=createPlayoutScheduler(),scene=defaultScene();Object.keys(scene.layers).forEach(k=>scene.layers[k]=false);scene.layers.adverts=true;scene.playout=normalizePlayoutSettings({adverts:{intervalSeconds:20,selectedId:'builtin-0',enabledIds:['builtin-2','builtin-4']}});
 assert.equal(scheduler.tick(scene,0)[0].id,'builtin-0');assert.equal(scheduler.tick(scene,20000)[0].id,'builtin-2');assert.equal(scheduler.tick(scene,40000)[0].id,'builtin-4');assert.equal(scheduler.tick(scene,60000)[0].id,'builtin-2');scene.playout.adverts.enabledIds=[];assert.equal(scheduler.tick(scene,80000).length,0);
});
test('custom activities, direction and frequency survive take and cue storage',()=>{
 const scene=defaultScene();scene.playout=normalizePlayoutSettings({sleigh:{direction:'left',intervalSeconds:60},activities:{custom:[{id:'custom-test',kind:'choice',question:'Favourite?',text:'',options:['A','B']}],selectedId:'custom-test',enabledIds:['custom-test']}});
 const taken=changePlayout(base(),{action:'scene',scene});assert.equal(taken.scene.playout.sleigh.direction,'left');assert.equal(taken.scene.playout.activities.custom[0].question,'Favourite?');
 const saved=changePlayout(taken,{action:'queue',queue:[{name:'Test',seconds:10,scene}]});assert.equal(saved.queue[0].scene.playout.activities.selectedId,'custom-test');
 assert.throws(()=>normalizePlayoutSettings({runner:{intervalSeconds:-1}}));assert.throws(()=>normalizePlayoutSettings({activities:{custom:[{id:'custom-test',kind:'choice',question:'Question',text:'',options:['','B']}]}}));
});
test('full-screen image is preserved on take; all-out removes it',()=>{
 const scene=defaultScene();scene.picture={assetId:'12345678-1234-1234-1234-123456789abc',visible:true,name:'Holding slide.webp',fit:'cover'};const taken=changePlayout(base(),{action:'scene',scene});assert.equal(taken.scene.picture.fit,'cover');assert.ok(!changePlayout(taken,{action:'clear'}).scene.picture?.visible);assert.throws(()=>validateScene({...scene,picture:{...scene.picture,assetId:'https://outside.example/file'}}));
});
test('promotion rotation cycles selected items, pauses when cleared, and supports manual pushes',()=>{
 const scheduler=createPlayoutScheduler(),scene=defaultScene();Object.keys(scene.layers).forEach(k=>scene.layers[k]=false);scene.layers.promos=true;scene.playout=normalizePlayoutSettings({promos:{intervalSeconds:20,selectedId:'tracker',enabledIds:['tracker','elf','dad']}});
 assert.equal(scheduler.tick(scene,0)[0].id,'tracker');assert.equal(scheduler.tick(scene,20000)[0].id,'elf');assert.equal(scheduler.tick(scene,40000)[0].id,'dad');assert.equal(scheduler.tick(scene,60000)[0].id,'tracker');
 scene.playout.promos.enabledIds=[];assert.equal(scheduler.tick(scene,80000).length,0);scene.playout.promos.selectedId='kids';scene.playout.promos.trigger='manual-push';assert.equal(scheduler.tick(scene,81000)[0].id,'kids');assert.equal(scheduler.tick(scene,101000).length,0);
 scene.playout.promos.enabledIds=['nice'];assert.equal(scheduler.tick(scene,121000)[0].id,'nice');
 const saved=changePlayout(base(),{action:'scene',scene});assert.deepEqual(saved.scene.playout.promos.enabledIds,['nice']);
});

test('custom banner schedules repeat without a controller and stop completely',()=>{
 let s=base();s=changePlayout(s,{action:'banner-schedule-add',banner:s.scene.banner,intervalSeconds:60},1000);
 assert.equal(effectivePlayout(s,60000).scene.banner.visible,false);
 assert.equal(effectivePlayout(s,61000).scene.banner.visible,true);
 assert.equal(effectivePlayout(s,71000).scene.banner.visible,false);
 assert.equal(effectivePlayout(s,121000).scene.banner.visible,true);
 const edited={...s.scene.banner,text:'Updated'};
 s=changePlayout(s,{action:'banner-settings',banner:edited},62000);
 assert.equal(effectivePlayout(s,71000).scene.banner.visible,false);
 assert.equal(s.bannerSchedule.startedAt,1000);
 assert.equal(effectivePlayout(s,121000).scene.banner.text,'Updated');
 const out=changePlayout(s,{action:'banner-out'},122000);
 assert.equal(effectivePlayout(out,181000).scene.banner.visible,false);
 assert.equal(out.bannerSchedule,null);
 assert.equal(changePlayout(s,{action:'banner-schedule-remove'},62000).bannerSchedule,null);
 const off=structuredClone(s.scene);off.banner.visible=false;
 assert.equal(changePlayout(s,{action:'scene',scene:off},62000).bannerSchedule,null);
});
test('show custom banner affects only banner and restarts its duration',()=>{
 const s=base(),shown=changePlayout(s,{action:'banner-show',banner:{...s.scene.banner,text:'Test'}},1000);
 assert.deepEqual(shown.scene.layers,s.scene.layers);
 assert.equal(effectivePlayout(shown,1000).scene.banner.visible,true);
 assert.equal(effectivePlayout(shown,11000).scene.banner.visible,false);
 const replay=changePlayout(shown,{action:'banner-show',banner:shown.scene.banner},5000);
 assert.equal(replay.scene.banner.expiresAt,15000);
 assert.throws(()=>changePlayout(s,{action:'banner-schedule-add',banner:{...s.scene.banner,durationSeconds:0},intervalSeconds:60}));
});
test('full-screen image show and take out preserve other graphics and schedules',()=>{
 const s=base();s.bannerSchedule={intervalSeconds:60,startedAt:1000};
 const picture={assetId:'12345678-1234-1234-1234-123456789abc',name:'Holding slide',fit:'contain',visible:false};
 const shown=changePlayout(s,{action:'picture-show',picture},1000);
 assert.equal(shown.scene.picture.visible,true);assert.deepEqual(shown.scene.layers,s.scene.layers);assert.deepEqual(shown.bannerSchedule,s.bannerSchedule);
 const out=changePlayout(shown,{action:'picture-out'},2000);assert.equal(out.scene.picture.visible,false);assert.deepEqual(out.scene.layers,s.scene.layers);
 assert.throws(()=>changePlayout(s,{action:'picture-show'},1000));
});
test('full-screen image duration expires while underlying graphics remain enabled',()=>{
 const s=base(),picture={assetId:'12345678-1234-1234-1234-123456789abc',name:'Holding slide',fit:'contain',visible:true,durationSeconds:10};
 const shown=changePlayout(s,{action:'picture-show',picture},1000);
 assert.equal(effectivePlayout(shown,10999).scene.picture.visible,true);
 assert.equal(effectivePlayout(shown,11000).scene.picture.visible,false);
 assert.deepEqual(effectivePlayout(shown,11000).scene.layers,s.scene.layers);
 const held=changePlayout(s,{action:'picture-show',picture:{...picture,durationSeconds:0}},1000);
 assert.equal(effectivePlayout(held,999999).scene.picture.visible,true);
});
