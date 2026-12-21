import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { countdownDay, countdownDays, countdownCandidates, countdownLabel, originalCountdown } from '../src/lib/countdownArtwork.js';
import { fallbackArtwork } from '../src/data/artistArtwork.js';
import { songArtworkCandidates } from '../src/data/songArtwork.js';
import { createCatalogueArtwork } from '../server/catalogue-artwork.js';
import { mergeArtworkFeed, readArtworkOverrides } from '../server/catalogue-artwork-store.js';
import { buildArtworkFeed } from '../server/artwork-feed.js';
import * as mapping from '../src/data/artistArtwork.js';

test('annual local dates, artist precedence and Santa fallback',()=>{
 for(const year of [2026,2027,2028]) {
   for(const day of countdownDays) assert.equal(countdownDay(new Date(year,11,day,0)),day);
   for(const date of [new Date(year,11,17,23,59),new Date(year,11,26),new Date(year,10,18)]) assert.equal(countdownDay(date),null);
 }
 assert.equal(countdownLabel(24),'Only 1 sleep to go!');
 assert.equal(countdownLabel(25),'Merry Christmas!');
 const path = originalCountdown(18);
 const custom = {18:'/example.webp'};
 const song = songArtworkCandidates({artist:'Bing Crosby'});
 assert.notEqual(song[0],fallbackArtwork);
 assert.equal(countdownCandidates(song,fallbackArtwork,18,custom)[0],song[0]);
 const gap = songArtworkCandidates({artist:'Santa’s Little Helpers'});
 assert.deepEqual(countdownCandidates(gap,fallbackArtwork,18,custom),[custom[18],path,fallbackArtwork]);
 assert.deepEqual(countdownCandidates(gap,fallbackArtwork,null,custom),[fallbackArtwork]);
});
test('mobile receives eight versioned originals and only requested date changes', async()=>{
 const base=await buildArtworkFeed(mapping);
 assert.equal(Object.keys(base.countdown).length,8);
 for(const d of countdownDays) assert.equal(base.countdown[d].path,originalCountdown(d));
 const overrides=await readArtworkOverrides({query:async sql=>({rows:sql.includes('santa_countdown_artwork')?[{day:20,hash:'a'.repeat(64)}]:[]})});
 const custom=mergeArtworkFeed(base,overrides);
 assert.notEqual(base.version,custom.version);
 assert.equal(custom.countdown[20].version,'a'.repeat(64));
 assert.deepEqual(custom.countdown[21],base.countdown[21]);
 assert.deepEqual(custom.fallback,base.fallback);
 assert.deepEqual(custom.artists,base.artists);
});
test('only the owner may replace and restore valid countdown dates',async t=>{
 const saved=[];
 const server=createServer(createCatalogueArtwork({owner:req=>req.headers.authorization==='Bearer owner',
   encode:async s=>s,setCountdown:async(day,image)=>{saved.push([day,image]);return image;}}));
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const post=(data,authorization='Bearer owner')=>fetch(origin,{method:'POST',headers:{origin,authorization,'Content-Type':'application/json'},body:JSON.stringify({scope:'countdown',...data})});
 assert.equal((await post({day:24,reset:true},'invalid')).status,401);
 assert.equal((await post({day:26,jpeg:'example'})).status,400);
 assert.equal((await post({day:18})).status,400);
 assert.equal((await post({day:18,jpeg:'example'})).status,200);
 assert.equal((await post({day:18,reset:true})).status,200);
 assert.deepEqual(saved,[[18,'example'],[18,null]]);
});
