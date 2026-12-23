import test from 'node:test';
import assert from 'node:assert/strict';
import { createListenerService, parseEntries } from '../server/radio-metadata.js';
import { listenerWindow } from '../server/listener-window.js';
import { createListenerClock } from '../src/lib/listener-clock.js';
const text = ['A - First - 3:31 - 2026-12-23 21:16:31','B - Second - 2:49 - 2026-12-23 21:19:48','C - Third - 3:07 - 2026-12-23 21:22:58'].join('\n');
const songs = parseEntries(text);
const now = songs[1].startedAt - 1000;
const data = listenerWindow(songs, {title:'Santa Radio',artist:'Station'}, now);
test('overlap, jingle gap, delayed station ID and local changes without HTTP', async t => {
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  let reads = 0;
  const frames = [];
  const clock = createListenerClock({read:async()=>{reads++;return data}, publish:x=>frames.push(x.current.title),fallback:assert.fail,recover(){}});
  await clock.start();
  t.mock.timers.tick(1000);
  t.mock.timers.tick(169000);
  t.mock.timers.tick(21000);
  assert.deepEqual(frames,['First','Second','Santa Radio','Third']);
  assert.equal(reads,1);
  clock.stop();
  t.mock.timers.tick(600000);
  assert.equal(reads,1);
});
test('reject expired and unordered, cap output and prefer actual live title',()=>{
  assert.equal(listenerWindow(songs,null,songs[2].startedAt+1000),null);
  assert.equal(listenerWindow(songs.toReversed(),null,now),null);
  const list=Array.from({length:31},(_,i)=>({...songs[0],startedAt:now-5000+i*180000}));
  const result=listenerWindow(list,{...list[0],title:'Changed'},now);
  assert.equal(result.current.title,'Changed');
  assert.equal(result.upcoming.length,9);
});
test('only Next9 is requested, including recovery after an outage',async()=>{
  let time=now, available=false;
  const calls=[];
  const get=createListenerService(async url=>{
    calls.push(url.pathname.split('/').pop());
    if(!available)return new Response('',{status:500});
    return new Response(text);
  },()=>time,async()=>({current:null}));
  assert.equal(await get(),null);
  available=true;
  assert.equal((await get()).current.title,'First');
  time+=61000;
  assert.equal((await get()).current.title,'Second');
  assert.deepEqual(calls,Array(3).fill('Next9-timed.txt'));
});
test('late result after leaving cannot publish',async()=>{
  let resolve;
  const clock=createListenerClock({read:()=>new Promise(r=>resolve=r),publish:assert.fail,fallback:assert.fail,recover(){}});
  const pending=clock.start();clock.stop();resolve(data);await pending;
});

import { publicMetadataTTL } from '../server/radio-metadata.js';
test('existing app cache stops before the next song and never extends PLAYOUT',()=>{
  assert.equal(publicMetadataTTL('all',data,now-30000),15);
  assert.equal(publicMetadataTTL('all',data,now-6000),6);
  for(const part of ['current','upcoming']) assert.equal(publicMetadataTTL(part,data,now-30000),1);
});
test('unresponsive transport falls back and retries without an audio operation', async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now});
  let failed=0,reads=0;
  const clock=createListenerClock({read:()=>{reads++;return new Promise(()=>{})},publish:assert.fail,
    fallback:()=>failed++,recover(){}});
  const first=clock.start();
  t.mock.timers.tick(9000);await first;
  assert.equal(failed,1);
  t.mock.timers.tick(60000);assert.equal(reads,2);
  clock.stop();
});
