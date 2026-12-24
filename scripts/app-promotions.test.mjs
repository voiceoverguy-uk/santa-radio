import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import sharp from 'sharp';
import { promotionFields,preparePromotionImage,publicPromotion,addPromotion,editPromotion,publishPromotion,promotionLibrary,promotionImage } from '../server/app-promotions.js';
import { createAppPromotionsHandler } from '../api/app-promotions.js';
test('promotion links allow only owned website and App Store HTTPS destinations',()=>{
 const good={title:'Christmas',label:'Christmas offer',linkURL:'https://www.santaradio.co.uk/'};
 assert.equal(promotionFields(good).title,'Christmas');
 for(const linkURL of ['javascript:alert(1)','http://www.santaradio.co.uk/','https://evil.test','https://www.santaradio.co.uk.evil.test','https://a:b@www.santaradio.co.uk/','https://www.santaradio.co.uk:444/'])assert.throws(()=>promotionFields({...good,linkURL}));
 assert.throws(()=>promotionFields({...good,label:''}));
});
test('images are decoded, bounded, stripped of metadata and normalised',async()=>{
 const png=await sharp({create:{width:1920,height:800,channels:3,background:'#123321'}}).png().toBuffer();
 const image=await preparePromotionImage(png);assert.equal(image.width,1920);assert.equal(image.height,800);assert(image.data.length<=1048576);
 assert.equal((await sharp(image.data).metadata()).format,'jpeg');
 await assert.rejects(()=>preparePromotionImage(Buffer.from('<svg>bad</svg>')));
 const portrait=await sharp({create:{width:800,height:1920,channels:3,background:'red'}}).png().toBuffer();
 await assert.rejects(()=>preparePromotionImage(portrait),/1920/);
 await assert.rejects(()=>preparePromotionImage(Buffer.alloc(4*1024*1024+1)),/4 MB/);
});
test('anonymous clients cannot read drafts or write, and errors stay uncached',async()=>{
 const calls=[];
 const handler=createAppPromotionsHandler({authorize:req=>req.headers.authorization==='Bearer test',library:async()=>({items:[],live:{revision:0}}),publicConfig:async app=>({version:1,mode:'default',app}),image:async(id,owner)=>{calls.push(owner);if(!owner)throw Object.assign(Error('Image not found'),{status:404});return Buffer.from('jpeg');},publish:async b=>calls.push(b.action)});
 const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{
  assert.equal((await fetch(base+'?view=manage')).status,401);
  assert.equal((await fetch(base,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"action":"off"}'})).status,401);
  assert.equal((await fetch(base,{method:'PATCH',headers:{Authorization:'Bearer test',Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'})).status,403);
  const draft=await fetch(base+'?image=x');assert.equal(draft.status,404);assert.match(draft.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(base+'?view=manage',{headers:{Authorization:'Bearer test'}})).status,200);
  const pub=await fetch(base+'?app=santaRadio');assert.equal((await pub.json()).mode,'default');assert.match(pub.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(base,{method:'PATCH',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:'{"action":"off"}'})).status,200);
  assert(calls.includes('off'));
 }finally{await new Promise(r=>server.close(r));}
});
// Optional real PostgreSQL-compatible engine for isolated release verification.
if(process.env.PROMOTION_PGLITE_MODULE) test('library, publication snapshots, draft privacy, switching and stale-write protection',async t=>{
 let now=Date.parse('2026-12-20T10:00Z');
 t.mock.method(Date,'now',()=>now);
 const {PGlite}=await import(process.env.PROMOTION_PGLITE_MODULE);const db=new PGlite();
 const pool={query:async(sql,args)=>{const r=await db.query(sql,args);return {...r,rowCount:r.affectedRows??r.rows.length};},connect:async()=>({...pool,release(){}})};
 try{
  const schema=await readFile(new URL('../database/app-promotions.sql',import.meta.url),'utf8');await db.exec(schema);await db.exec(schema);
  assert.equal((await publicPromotion('santaRadio',pool)).mode,'default');
  const image=await sharp({create:{width:960,height:400,channels:3,background:'green'}}).png().toBuffer();
  const fields={title:'First',label:'First offer',linkURL:'https://www.santaradio.co.uk/'};
  const a=await addPromotion(image,fields,pool);const b=await addPromotion(image,{...fields,title:'Second'},pool);
  assert.equal((await promotionLibrary(pool)).items.length,3);
  await assert.rejects(()=>promotionImage(a.id,false,pool),/not found/);
  assert((await promotionImage(a.id,true,pool)).length>0);
  const legacy={mode:'promotion',id:a.id,...fields,santaRadio:true,christmasRadio:false,width:960,height:400};
  await db.query('UPDATE santa_app_promotion_live SET campaign=$1',[JSON.stringify(legacy)]);
  assert.equal((await publicPromotion('fireplaceRadio',pool)).label,'First offer');
  assert.equal((await publicPromotion('christmasRadio',pool)).mode,'off');
  await assert.rejects(()=>publicPromotion('unknown',pool),/Unknown app/);
  await publishPromotion({action:'publish',id:a.id,revision:1,liveRevision:0,targets:['santaRadio','christmasRadio']},pool);
  assert.equal((await publicPromotion('santaRadio',pool)).label,'First offer');
  assert.equal((await publicPromotion('christmasRadio',pool)).mode,'promotion');
  await editPromotion({...fields,id:a.id,revision:1,label:'Changed draft'},pool);
  assert.equal((await publicPromotion('santaRadio',pool)).label,'First offer');
  await assert.rejects(()=>publishPromotion({action:'publish',id:a.id,revision:1,liveRevision:1,targets:['santaRadio','christmasRadio']},pool),/changed/);
  await assert.rejects(()=>publishPromotion({action:'off',liveRevision:0},pool),/changed/);
  await publishPromotion({action:'publish',id:b.id,revision:1,liveRevision:1,targets:['santaRadio']},pool);
  assert.equal((await publicPromotion('christmasRadio',pool)).label,'First offer');
  assert.equal((await promotionLibrary(pool)).live.apps.fireplaceRadio.id,a.id);
  await publishPromotion({action:'publish',id:a.id,revision:2,liveRevision:2,targets:['santaRadio','christmasRadio']},pool);
  assert.equal((await publicPromotion('santaRadio',pool)).label,'Changed draft');
  await publishPromotion({action:'off',targets:['santaRadio'],liveRevision:3},pool);assert.equal((await publicPromotion('santaRadio',pool)).mode,'off');
  await publishPromotion({action:'default',targets:['santaRadio'],liveRevision:4},pool);assert.equal((await publicPromotion('santaRadio',pool)).mode,'default');
  assert.equal((await promotionLibrary(pool)).items.length,3);
  for(const targets of [[],undefined,['unknown'],['santaRadio','bad']])
   await assert.rejects(()=>publishPromotion({action:'off',targets,liveRevision:5},pool),/Select at least/);
  await publishPromotion({action:'publish',targets:['fireplaceRadio'],id:b.id,revision:1,liveRevision:5},pool);
  const selections=(await promotionLibrary(pool)).live.apps;
  assert.equal(selections.santaRadio.mode,'default');
  assert.equal(selections.christmasRadio.id,a.id);
  assert.equal(selections.fireplaceRadio.id,b.id);
  assert.ok((await publicPromotion('fireplaceRadio',pool)).imageURL.endsWith(b.id));
  await publishPromotion({action:'off',targets:['fireplaceRadio'],liveRevision:6},pool);
  assert.equal((await publicPromotion('fireplaceRadio',pool)).mode,'off');
  assert.equal((await publicPromotion('christmasRadio',pool)).label,'Changed draft');
  await publishPromotion({action:'default',targets:['fireplaceRadio'],liveRevision:7},pool);
  assert.equal((await publicPromotion('fireplaceRadio',pool)).mode,'default');
  assert.equal((await publicPromotion('christmasRadio',pool)).label,'Changed draft');
  const targets=['santaRadio','christmasRadio','fireplaceRadio'];
  const slot={action:'schedule',targets,liveRevision:8,id:b.id,revision:1,start:'2026-12-25T08:00',end:'2026-12-31T23:59'};
  await assert.rejects(()=>publishPromotion({...slot,end:slot.start},pool),/valid GMT/);
  await publishPromotion(slot,pool);
  slot.liveRevision++;
  await assert.rejects(()=>publishPromotion({...slot,start:'2026-12-24T13:00'},pool),/clash/);
  for(const app of targets)assert.equal((await promotionLibrary(pool)).live.schedules[app].length,2);
  const original={start:'2026-12-24T12:00',end:'2026-12-24T14:00'};
  const extended={start:'2026-12-24T11:58',end:'2026-12-24T14:03'};
  const move={...slot,id:'bb202612-2400-4000-8000-000000000026',original,...extended};
  await assert.rejects(()=>publishPromotion({...move,end:slot.end},pool),/clash/);
  await assert.rejects(()=>publishPromotion({...move,original:extended},pool),/original booking/);
  await publishPromotion(move,pool);
  slot.liveRevision++;
  const moved=(await promotionLibrary(pool)).live.schedules;
  for(const app of targets){
   assert.equal(moved[app].length,2);
   assert.equal(moved[app][0].start,extended.start);
   assert.equal(moved[app][0].end,extended.end);
   assert.equal(moved[app][0].banner.id,move.id);
  }
  await publishPromotion({...move,original:extended,...original,liveRevision:slot.liveRevision},pool);
  slot.liveRevision++;
  const eve={...slot,workAround:true,start:'2026-12-24T02:00',end:'2026-12-25T00:00'};
  await publishPromotion(eve,pool);
  await assert.rejects(()=>publishPromotion(eve,pool),/changed/);
  slot.liveRevision++;
  await assert.rejects(()=>publishPromotion({...eve,liveRevision:slot.liveRevision},pool),/No free time/);
  const saved=(await promotionLibrary(pool)).live.schedules;
  for(const app of targets)assert.deepEqual(saved[app].map(s=>[s.start,s.end]),[
   [eve.start,'2026-12-24T12:00'],['2026-12-24T12:00','2026-12-24T14:00'],
   ['2026-12-24T14:00',eve.end],[slot.start,slot.end]
  ]);
  now=Date.parse('2026-12-24T02:22Z');
  const update={...move,liveRevision:slot.liveRevision,end:'2026-12-24T14:02'};
  await assert.rejects(()=>publishPromotion(update,pool),/clash/);
  await assert.rejects(()=>publishPromotion({...update,adjustNeighbours:true,end:eve.end},pool),/clash/);
  await publishPromotion({...update,adjustNeighbours:true},pool);
  slot.liveRevision++;
  const adjusted=(await promotionLibrary(pool)).live.schedules;
  for(const app of targets)assert.deepEqual(adjusted[app].map(s=>[s.start,s.end,s.banner.id]),[
   [eve.start,update.start,b.id],[update.start,update.end,move.id],
   [update.end,eve.end,b.id],[slot.start,slot.end,b.id]
  ]);
  for(const time of ['11:57','14:02','23:59']){
   now=Date.parse('2026-12-24T'+time+'Z');
   for(const app of targets)assert.ok((await publicPromotion(app,pool)).imageURL.endsWith(b.id));
  }
  now=Date.parse(eve.end+'Z');
  assert.equal((await publicPromotion('christmasRadio',pool)).label,'Changed draft');
  now=Date.parse('2026-12-24T12:00Z');
  for(const app of targets)assert.match((await publicPromotion(app,pool)).label,/Kamara/);
  now=Date.parse('2026-12-25T08:00Z');
  for(const app of targets)assert.ok((await publicPromotion(app,pool)).imageURL.endsWith(b.id));
  await publishPromotion({...slot,action:'cancel',targets:['santaRadio']},pool);
  assert.equal((await publicPromotion('santaRadio',pool)).mode,'default');
  assert.ok((await publicPromotion('christmasRadio',pool)).imageURL.endsWith(b.id));
  now=Date.parse('2026-12-31T23:59Z');
  assert.equal((await publicPromotion('christmasRadio',pool)).label,'Changed draft');
 }finally{await db.close();}
});

test('Kammy takes over all three apps only during the GMT show',async t=>{
 const pool={query:async()=>({rows:[{campaign:{mode:'default'}}]})};
 for(const [time,active] of [['11:59:59',false],['12:00:00',true],['13:59:59',true],['14:00:00',false]]) {
  t.mock.method(Date,'now',()=>Date.parse('2026-12-24T'+time+'Z'));
  for(const app of ['santaRadio','christmasRadio','fireplaceRadio']) {
   const result=await publicPromotion(app,pool);
   assert.equal(result.mode,active?'promotion':'default');
   if(active){
    const id=new URL(result.imageURL).searchParams.get('image');
    assert.equal(id,'bb202612-2400-4000-8000-000000000026');
    const meta=await sharp(await promotionImage(id,false,pool)).metadata();
    assert.deepEqual([meta.width,meta.height,meta.format],[1920,800,'jpeg']);
   }
  }
  t.mock.restoreAll();
 }
});
