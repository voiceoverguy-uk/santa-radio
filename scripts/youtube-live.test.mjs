import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createYouTubeService,normalizeYouTubeStats,validateReview,ingestYouTubeMessages} from '../server/youtube-live.js';
import {createStatisticsHandler} from '../server/message-statistics.js';
test('hidden and absent statistics are unavailable rather than fabricated zeroes',()=>{
 const stats=normalizeYouTubeStats({snippet:{title:'Live'},liveStreamingDetails:{actualStartTime:'2026-11-30T10:00:00Z'}},{statistics:{hiddenSubscriberCount:true,subscriberCount:'123',viewCount:'1000'}},Date.now());
 assert.equal(stats.subscribers,null);assert.equal(stats.viewers,null);assert.equal(stats.channelViews,1000);assert.equal(stats.live,true);
 assert.throws(()=>validateReview({id:'1',revision:0,status:'approved',text:' '}),{status:400});
 assert.throws(()=>validateReview({id:'1',revision:0,status:'removed'}),{status:400});
});
test('private queue and sync require owner; cross-site moderation is rejected; public endpoint only calls ticker',async()=>{
 for(const [method,view,allowed,origin,expected] of [['GET','youtube',false,undefined,401],['PATCH','youtube',false,'https://www.santaradio.co.uk',401],['PATCH','youtube',true,'https://evil.example',403],['GET','youtube-ticker',false,undefined,200]]){
  const calls=[];const youtube={ticker:async()=>{calls.push('ticker');return {messages:[]}},report:async()=>{calls.push('report')},sync:async()=>calls.push('sync')};
  const res={code:200,set(){return this},status(n){this.code=n;return this},json(body){this.body=body;return this}};
  await createStatisticsHandler({allowed:()=>allowed,youtube})({method,query:{view},headers:{host:'www.santaradio.co.uk',origin},body:{action:'sync'}},res);
  assert.equal(res.code,expected);assert.deepEqual(calls,expected===200?['ticker']:[]);
 }
});
test('durable collection deduplicates, approvals stay private until approved, stale edits conflict, deletions remove ticker entries',{skip:!process.env.PGLITE_TEST_MODULE},async()=>{
 const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);const db=new PGlite();
 const query=async(sql,args)=>{const result=await db.query(sql,args);return {...result,rowCount:result.affectedRows??result.rows.length}};
 const client={query,release(){}};const pool={query,connect:async()=>client};
 try{
 await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 let calls=0;const item={id:'one',snippet:{type:'textMessageEvent',publishedAt:new Date().toISOString(),authorChannelId:'author',textMessageDetails:{messageText:'James, 5 — excavator'}},authorDetails:{displayName:'Viewer'}};
 const service=createYouTubeService({pool:()=>pool,env:{YOUTUBE_API_KEY:'test'},fetcher:async url=>{calls++;return {ok:true,json:async()=>url.includes('/videos?')?{items:[{snippet:{title:'Live',channelId:'channel'},statistics:{viewCount:'24'},liveStreamingDetails:{activeLiveChatId:'chat',actualStartTime:new Date().toISOString()}}]}:url.includes('/channels?')?{items:[{snippet:{title:'Santa Radio'},statistics:{subscriberCount:'322'}}]}:{items:[item],nextPageToken:'next',pollingIntervalMillis:65000}}}});
 await service.sync();assert.equal(calls,3);await service.sync();assert.equal(calls,3,'shared lease avoids more API requests');
 assert.equal((await service.report()).messages.length,1);assert.equal((await service.ticker()).messages.length,0);
 await service.review({id:'one',revision:0,status:'approved',text:'James — excavator'});
 assert.deepEqual((await service.ticker()).messages,[{id:'one',text:'James — excavator'}]);
 await assert.rejects(service.review({id:'one',revision:0,status:'dismissed'}),{status:409});
 await ingestYouTubeMessages(client,'mMrHniQJNCM',[item]);assert.equal((await service.report({status:'approved'})).messages.length,1);
 await ingestYouTubeMessages(client,'mMrHniQJNCM',[{snippet:{type:'messageDeletedEvent',messageDeletedDetails:{deletedMessageId:'one'}}}]);
 assert.equal((await service.ticker()).messages.length,0);
 await assert.rejects(service.review({id:'one',revision:2,status:'approved',text:'Again'}),{status:409});
 await ingestYouTubeMessages(client,'mMrHniQJNCM',['two','three','other'].map(id=>({...item,id,snippet:{...item.snippet,authorChannelId:id==='other'?'another-author':'author'}})));
 const grouped=await service.report();assert.equal(grouped.messages.length,2);assert.equal(grouped.counts.pending,3);assert.equal(grouped.groupCounts.pending,2);
 assert.equal(grouped.messages.find(m=>m.alternatives.some(a=>a.id==='two')).alternatives.length,2);
 await service.review({id:'two',revision:0,status:'approved',text:'Selected wish',dismissIds:['three','other']});
 assert.deepEqual((await service.ticker()).messages,[{id:'two',text:'Selected wish'}]);
 assert.equal((await service.report()).messages[0].id,'other','another author cannot be dismissed with the group');
 assert.equal((await service.report({status:'dismissed'})).messages[0].id,'three');
 await service.review({id:'three',revision:1,status:'approved',text:'Another wish'});
 const duplicates=await service.report({status:'duplicates'});assert.equal(duplicates.counts.duplicates,1);assert.equal(duplicates.messages[0].messages.length,2);
 await service.review({id:'three',revision:2,status:'dismissed'});
 assert.equal((await service.report({status:'duplicates'})).messages.length,0,'removed extra no longer appears as a ticker duplicate');
 await query("UPDATE santa_youtube_messages SET reviewed_at=now()-interval '25 hours' WHERE id='two'");
 await service.review({id:'two',revision:1,status:'approved',text:'Edited old wish'});
 assert.equal((await service.ticker()).messages.length,0,'editing does not extend the 24-hour approval');
 assert.equal((await service.report({status:'approved'})).messages.length,0,'expired approvals disappear from active approved list');
 await service.review({id:'two',revision:2,status:'pending'});
 await service.review({id:'two',revision:3,status:'approved',text:'Fresh approval'});
 assert.equal((await service.ticker()).messages.length,1,'reapproval starts a fresh 24-hour window');
 await query("UPDATE santa_youtube_state SET next_poll_at=now()-interval '1 second'");
 const failing=createYouTubeService({pool:()=>pool,env:{YOUTUBE_API_KEY:'secret'},fetcher:async()=>({ok:false,json:async()=>({error:{errors:[{reason:'quotaExceeded'}]}})})});
 await failing.sync();assert.match((await failing.report()).notice,/quota/);
 assert.ok(new Date((await failing.report()).nextPollAt)>Date.now()+3500000);
 }finally{await db.close()}
});
