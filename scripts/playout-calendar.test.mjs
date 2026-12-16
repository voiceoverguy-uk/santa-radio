import test from 'node:test';
import assert from 'node:assert/strict';
import {changePlayout,defaultScene} from '../src/lib/overlayPlayout.js';
import {advancePresetCalendar} from '../src/lib/playoutCalendarRuntime.js';
import {calendarInstant,calendarInput} from '../src/lib/playoutCalendar.js';
const now=Date.parse('2026-12-24T12:00:00Z'),start=Date.parse('2026-12-25T00:00:00Z'),end=Date.parse('2026-12-26T00:00:00Z');
const iso=n=>new Date(n).toISOString();
function initial(){let s={scene:defaultScene(),queue:[],startedAt:null};for(const id of ['eve','day','boxing'])s=changePlayout(s,{action:'preset-save',id,name:id,scene:{...defaultScene(),layers:{...defaultScene().layers,ticker:id!=='day'}},queue:[]},now);return s;}
const plan=(s,id='day',extra={})=>changePlayout(s,{action:'preset-calendar',id,calendar:{enabled:true,startAt:iso(start),endAt:iso(end),endAction:'previous',...extra}},now);
test('UK dates convert independently of machine timezone and reject ambiguous/nonexistent times',()=>{
 assert.equal(calendarInstant('2026-12-25T00:00'),'2026-12-25T00:00:00.000Z');
 assert.equal(calendarInstant('2026-07-01T12:00'),'2026-07-01T11:00:00.000Z');
 assert.equal(calendarInput('2026-07-01T11:00:00Z'),'2026-07-01T12:00');
 assert.throws(()=>calendarInstant('2026-03-29T01:30'),/does not exist/);
 assert.throws(()=>calendarInstant('2026-10-25T01:30'),/twice/);
 assert.throws(()=>calendarInstant('2026-02-30T12:00'));
});
test('saving dates leaves output unchanged and starts once at midnight',()=>{
 const s=initial(),p=plan(s);assert.deepEqual(s.scene,p.scene);assert.equal(advancePresetCalendar(p,start-1),p);
 const active=advancePresetCalendar(p,start);assert.equal(active.activePreset.id,'day');assert.equal(active.scene.layers.ticker,false);
 assert.equal(advancePresetCalendar(active,start+2000),active);assert.equal(active.scene.playout.runner.scheduledAt,start);
});
test('returns to previous settings, retaining unrelated preset metadata',()=>{
 let s=changePlayout(initial(),{action:'preset-apply',id:'eve'},now);s=plan(s);s=advancePresetCalendar(s,start);s=advancePresetCalendar(s,end);
 assert.equal(s.activePreset.id,'eve');assert.equal(s.scene.layers.ticker,true);assert.equal(s.presets.length,3);assert.equal(s.calendarRun,undefined);assert.equal(advancePresetCalendar(s,end+1),s);
});
test('end can switch to a specified preset or stop timed graphics only',()=>{
 let s=advancePresetCalendar(plan(initial(),'day',{endAction:'preset',endPresetId:'boxing'}),start);
 assert.equal(advancePresetCalendar(s,end).activePreset.id,'boxing');
 s=advancePresetCalendar(plan(initial(),'eve',{endAction:'stop'}),start);s=advancePresetCalendar(s,end);
 assert.equal(s.scene.layers.ticker,true);assert.equal(s.scene.layers.runner,false);assert.equal(s.scene.banner.visible,false);
});
test('adjacent calendars hand over cleanly; overlap and reversed dates rejected',()=>{
 let s=plan(initial());assert.throws(()=>plan(s,'eve'),/overlap/);
 assert.throws(()=>plan(initial(),'eve',{endAt:iso(start)}),/after/);
 assert.throws(()=>plan(initial(),'eve',{startAt:iso(now)}),/future/);
 s=plan(s,'boxing',{startAt:iso(end),endAt:iso(end+86400000)});
 s=advancePresetCalendar(s,start);s=advancePresetCalendar(s,end);assert.equal(s.activePreset.id,'boxing');
});
test('reconnect enters current window, skips expired windows, and never replays old manual pushes',()=>{
 let s=plan(initial());s=advancePresetCalendar(s,start+300000);assert.equal(s.activePreset.id,'day');assert.equal(s.scene.playout.runner.trigger,'');
 s=advancePresetCalendar(plan(initial()),end+1);assert.equal(s.activePreset,undefined);assert.equal(s.calendarHistory.day,iso(start));
});
test('manual preset switch cancels automatic end; disabled dates cannot trigger',()=>{
 let s=advancePresetCalendar(plan(initial()),start);s=changePlayout(s,{action:'preset-apply',id:'boxing'},start+1);
 assert.equal(advancePresetCalendar(s,end).activePreset.id,'boxing');
 s=plan(initial());s=changePlayout(s,{action:'preset-calendar',id:'day',calendar:{enabled:false}},now);assert.equal(advancePresetCalendar(s,start),s);
});
test('saving preset edits retains calendar; deleting referenced end preset is blocked',()=>{
 let s=plan(initial(),'day',{endAction:'preset',endPresetId:'boxing'});
 assert.throws(()=>changePlayout(s,{action:'preset-delete',id:'boxing'}),/Another calendar/);
 s=changePlayout(s,{action:'preset-save',id:'day',name:'day',scene:defaultScene(),queue:[]},now);assert.equal(s.presets.find(p=>p.id==='day').calendar.startAt,iso(start));
});
test('open-ended base resumes after a shorter override',()=>{
 let s=plan(initial(),'day',{endAt:null});s=plan(s,'boxing',{startAt:iso(end),endAt:iso(end+86400000)});
 s=advancePresetCalendar(s,start);assert.equal(s.activePreset.id,'day');
 s=advancePresetCalendar(s,end);assert.equal(s.activePreset.id,'boxing');
 s=advancePresetCalendar(s,end+86400000);assert.equal(s.activePreset.id,'day');
});
test('broadcast polling persists automatic starts and revision without a controller action',async()=>{
 const {playoutReport}=await import('../server/overlay-playout.js');
 let row={revision:4,state:plan(initial())};const queries=[];
 const db={connect:async()=>({query:async(sql,args)=>{queries.push(sql);if(sql.startsWith('SELECT revision'))return {rows:[structuredClone(row)]};if(sql.startsWith('UPDATE santa_overlay_playout'))row={state:JSON.parse(args[0]),revision:args[1]};return {rows:[]};},release(){}})};
 await playoutReport({db,now:start});assert.equal(row.state.activePreset.id,'day');assert.equal(row.revision,5);
 await playoutReport({db,now:start+2000});assert.equal(row.revision,5);
 await playoutReport({db,now:end});assert.equal(row.revision,6);assert.equal(row.state.calendarRun,undefined);
 assert.ok(queries.some(q=>q.includes('FOR UPDATE')));
});
test('renaming a preset preserves its schedule and output without adding a calendar',()=>{
 const s=changePlayout(initial(),{action:'preset-apply',id:'eve'},now);
 const renamed=changePlayout(s,{action:'preset-calendar',id:'eve',name:'Christmas Eve'},now);
 assert.equal(renamed.activePreset.name,'Christmas Eve');
 assert.equal(renamed.presets.find(p=>p.id==='eve').calendar,undefined);
 assert.deepEqual(renamed.scene,s.scene);
 const scheduled=plan(renamed);
 const updated=changePlayout(scheduled,{action:'preset-calendar',id:'day',name:'Christmas Day'},end+1000);
 assert.deepEqual(updated.presets.find(p=>p.id==='day').calendar,scheduled.presets.find(p=>p.id==='day').calendar);
 assert.throws(()=>changePlayout(updated,{action:'preset-calendar',id:'day',name:'Christmas Eve'},now),/already has/);
});
test('nested overrides resume the date-appropriate parent and finally the original fallback',()=>{
 let s=plan(initial(),'eve',{startAt:iso(start),endAt:iso(end+3*86400000)});
 s=plan(s,'day',{startAt:iso(start+3600000),endAt:iso(end+86400000)});
 s=plan(s,'boxing',{startAt:iso(start+7200000),endAt:iso(end)});
 s=advancePresetCalendar(s,start);assert.equal(s.activePreset.id,'eve');
 s=advancePresetCalendar(s,start+3600000);assert.equal(s.activePreset.id,'day');
 s=advancePresetCalendar(s,start+7200000);assert.equal(s.activePreset.id,'boxing');
 s=advancePresetCalendar(s,end);assert.equal(s.activePreset.id,'day');
 s=advancePresetCalendar(s,end+86400000);assert.equal(s.activePreset.id,'eve');
 s=advancePresetCalendar(s,end+3*86400000);assert.equal(s.activePreset,null);
});
test('reconnect chooses only the shortest window and partial overlaps remain invalid',()=>{
 let s=plan(initial(),'eve',{endAt:iso(end+86400000)});
 s=plan(s,'day',{startAt:iso(start+3600000),endAt:iso(end)});
 assert.throws(()=>plan(s,'boxing',{startAt:iso(start+7200000),endAt:iso(end+2*86400000)}),/overlap/);
 s=advancePresetCalendar(s,start+7200000);assert.equal(s.activePreset.id,'day');
 assert.equal(s.calendarHistory.eve,iso(start));
 s=advancePresetCalendar(s,end);assert.equal(s.activePreset.id,'eve');
 assert.equal(advancePresetCalendar(s,end+1),s);
});
test('saved stop action suppresses parent resumption but draft choices leave state unchanged',()=>{
 let s=plan(initial(),'eve',{endAt:iso(end+86400000)});
 s=plan(s,'day',{startAt:iso(start+3600000),endAt:iso(end),endAction:'stop'});
 const snapshot=structuredClone(s);
 const draft={...s.presets.find(p=>p.id==='day').calendar,endAction:'previous'};
 assert.deepEqual(s,snapshot);assert.equal(draft.endAction,'previous');
 s=advancePresetCalendar(s,start);s=advancePresetCalendar(s,start+3600000);s=advancePresetCalendar(s,end);
 assert.equal(s.calendarRun,undefined);assert.equal(s.scene.layers.runner,false);
 assert.equal(advancePresetCalendar(s,end+1),s);
});
test('saving an active calendar end action takes effect only after the save',()=>{
 let s=advancePresetCalendar(plan(initial()),start);
 assert.equal(s.calendarRun.endAction,'previous');
 const calendar={...s.presets.find(p=>p.id==='day').calendar,endAction:'stop'};
 const updated=changePlayout(s,{action:'preset-calendar',id:'day',calendar},start+1000);
 assert.equal(s.calendarRun.endAction,'previous');
 assert.equal(updated.calendarRun.endAction,'stop');
 assert.deepEqual(updated.scene,s.scene);
 assert.equal(advancePresetCalendar(updated,end).scene.layers.runner,false);
});
