import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { optimiseTreePhoto,createTreeHandler,treeList } from '../server/tree-contest.js';
import { requestVotingCode,confirmVotingCode } from '../server/tree-voting.js';
import { syncTreeSubscriber } from '../server/tree-subscriber.js';
const modulePath=process.env.PGLITE_TEST_MODULE;
const secret='test-only-secret-with-more-than-32-characters';
const digest=value=>createHmac('sha256',secret).update(`trees:${value}`).digest('hex');
const competition='tree-mendous-2026';
test('image processing decodes, bounds dimensions, strips metadata and emits WebP',async()=>{
 const original=await sharp({create:{width:3000,height:2000,channels:3,background:'#19552b'}}).jpeg().withMetadata().toBuffer();
 const output=await optimiseTreePhoto('data:image/jpeg;base64,'+original.toString('base64'));
 const meta=await sharp(output).metadata();assert.equal(meta.format,'webp');assert.equal(meta.width,1600);assert.equal(meta.exif,undefined);assert.ok(output.length<original.length);
 await assert.rejects(optimiseTreePhoto('data:image/webp;base64,'+Buffer.from('not an image').toString('base64')),/read that photo/);
 await assert.rejects(optimiseTreePhoto('data:image/svg+xml;base64,AAAA'),/JPEG/);
});
test('newsletter sync only accepts the verified voter identity, tags the dedicated list and never unblocks a contact',async()=>{
 let payload;const fetcher=async(_url,args)=>{payload=JSON.parse(args.body);return {ok:true};};const env={TREE_BREVO_LIST_ID:'99',BREVO_API_KEY:'test'};
 assert.equal(await syncTreeSubscriber('someone@example.com',digest('tree-voter:other@example.com'),digest,fetcher,env),false);assert.equal(payload,undefined);
 assert.equal(await syncTreeSubscriber('someone@example.com',digest('tree-voter:someone@example.com'),digest,fetcher,env),true);
 assert.deepEqual(payload,{email:'someone@example.com',listIds:[99],updateEnabled:true});
});
test('real SQL: private moderation, entry email verification, atomic duplicate votes and closing checks',{skip:!modulePath},async()=>{
 const {PGlite}=await import(modulePath);const db=new PGlite();const pool={query:async(...args)=>{const r=await db.query(...args);return {...r,rowCount:r.rows.length||r.affectedRows||0};},connect:async()=>({query:pool.query,release(){}})};
 const previous=process.env.SESSION_SECRET;process.env.SESSION_SECRET=secret;
 try {
  await db.exec(await readFile(new URL('../database/tree-contest.sql',import.meta.url),'utf8'));
  const settings={availability:'scheduled',opensAt:new Date(Date.now()-3600000).toISOString(),closesAt:new Date(Date.now()+3600000).toISOString(),submissionCutoff:new Date(Date.now()+1800000).toISOString(),submissionsOpen:true,winnerId:null};
  await pool.query('UPDATE tree_contest_settings SET settings=$1',[settings]);
  const id=randomUUID();
  await pool.query(`INSERT INTO tree_contest_entries(competition,id,artist,title,email,artwork,location,email_code_hash,email_code_expires) VALUES($1,$2,'The Test family','Sparkle','private@example.com','tree.webp','York, UK',$3,now()+interval '15 minutes')`,[competition,id,digest(`entry-code:${id}:123456`)]);
  assert.equal((await treeList(false,pool)).entries.length,0);assert.equal((await treeList(true,pool)).entries.length,0);
  const handler=createTreeHandler({pool:()=>pool,allowed:req=>req.headers.authorization==='owner',limit:async()=>{}});
  async function call(method,body,auth){const req={method,query:{},protocol:'https',headers:{host:'www.santaradio.co.uk',origin:'https://www.santaradio.co.uk',authorization:auth},body};let status=200,payload;const res={set(){return this;},status(s){status=s;return this;},json(p){payload=p;return this;}};await handler(req,res);return {status,payload};}
  assert.equal((await call('PATCH',{action:'approve',id})).status,401);
  assert.equal((await call('PATCH',{action:'approve',id},'owner')).status,404);
  assert.equal((await call('POST',{action:'verify-entry',id,code:'000000'})).status,400);
  assert.equal((await pool.query('SELECT email_code_attempts FROM tree_contest_entries')).rows[0].email_code_attempts,1);
  assert.equal((await call('POST',{action:'verify-entry',id,code:'123456'})).status,200);
  assert.equal((await treeList(true,pool)).entries.length,1);assert.equal((await treeList(false,pool)).entries.length,0);
  assert.equal((await call('PATCH',{action:'approve',id},'owner')).status,200);
  const publicEntry=(await treeList(false,pool)).entries[0];assert.equal(publicEntry.location,'York, UK');assert.equal(publicEntry.email,undefined);assert.equal(publicEntry.total,undefined);
  let delivery;const request=email=>requestVotingCode({email,entryId:id,digest,limit:async()=>{},send:async x=>{delivery=x;}},pool);
  const first=await request('a.b+first@gmail.com');assert.equal((await pool.query('SELECT * FROM tree_contest_ballots')).rowCount,0);
  assert.equal((await confirmVotingCode({id:first.verificationId,code:delivery.code,digest},pool)).state,'success');
  const second=await request('ab+second@googlemail.com');assert.equal((await confirmVotingCode({id:second.verificationId,code:delivery.code,digest},pool)).state,'already-voted');
  assert.equal((await pool.query('SELECT * FROM tree_contest_ballots')).rowCount,1);
  assert.equal((await call('PATCH',{action:'winner',id},'owner')).status,409);
  const third=await request('second@example.com');await call('PATCH',{action:'reject',id},'owner');
  await assert.rejects(confirmVotingCode({id:third.verificationId,code:delivery.code,digest},pool),/available tree/);
  assert.equal((await treeList(false,pool)).entries.length,0);
 }finally{if(previous===undefined)delete process.env.SESSION_SECRET;else process.env.SESSION_SECRET=previous;await db.close();}
});
