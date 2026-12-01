import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {choiceAction,choiceReport,collectChoiceVotes,matchChoice} from '../server/youtube-choices.js';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);
test('strict choice matching avoids treating wishes as votes',()=>{assert.equal(matchChoice(' real!! ',['REAL','ARTIFICIAL']),0);assert.equal(matchChoice('real or artificial',['REAL','ARTIFICIAL']),-1);assert.equal(matchChoice('I want a real tree',['REAL','ARTIFICIAL']),-1);});
test('rounds count one vote per account, exclude late/deleted votes, hide identities, and freeze results',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 const start=new Date('2026-12-01T00:00Z'),video='mMrHniQJNCM';await db.query('INSERT INTO santa_youtube_state(video_id,chat_id,synced_at) VALUES($1,\'chat\',$2)',[video,start]);
 const opts=now=>({db,env:{},now});let r=await choiceAction({action:'start',id:'tree'},opts(start));assert.equal(r.round.options[0],'REAL');
 await assert.rejects(choiceAction({action:'start',id:'drink'},opts(start)),/already running/);
 const items=[['one','u1','REAL',10],['repeat','u1','ARTIFICIAL',20],['two','u2','ARTIFICIAL',30],['deleted','u3','REAL',40],['late','u4','REAL',181],['early','u5','REAL',-1],['wish','u6','I want a real tree',50]].map(([id,author_id,message,sec])=>({id,author_id,message,published_at:new Date(+start+sec*1000).toISOString()}));
 for(const x of items)await db.query('INSERT INTO santa_youtube_messages(id,video_id,author,author_id,message,published_at) VALUES($1,$2,\'Viewer\',$3,$4,$5)',[x.id,video,x.author_id,x.message,x.published_at]);
 await collectChoiceVotes(db,video,items,new Date(+start+200000));await collectChoiceVotes(db,video,items,new Date(+start+200000));
 await db.query("UPDATE santa_youtube_messages SET status='removed' WHERE id='deleted'");
 r=await choiceReport({...opts(new Date(+start+210000)),owner:true});assert.deepEqual(r.round.votes,[1,1]);
 assert.equal((await db.query("SELECT status FROM santa_youtube_messages WHERE id='one'")).rows[0].status,'dismissed');assert.equal((await db.query("SELECT status FROM santa_youtube_messages WHERE id='wish'")).rows[0].status,'pending');
 const pub=await choiceReport(opts(start));assert.equal(pub.round.votes,undefined);assert.equal(JSON.stringify(pub).includes('u1'),false);
 r=await choiceAction({action:'tick'},opts(new Date(+start+255000)));assert.deepEqual(r.round.result,{votes:[1,1],total:2});
 await choiceAction({action:'settings',automatic:false,intervalMinutes:15,enabledIds:['tree']},opts(new Date(+start+256000)));assert.equal((await choiceReport(opts(start))).round.cancelled,true);
 await assert.rejects(choiceAction({action:'start',id:'drink'},opts(new Date(+start+999000))),/Refresh YouTube/);
 await db.close();
});

test('choice controls require owner authentication and reject cross-site writes',async()=>{
 const {createStatisticsHandler}=await import('../server/message-statistics.js');
 for(const [method,allowed,origin,expected] of [['GET',false,undefined,401],['PATCH',false,'https://www.santaradio.co.uk',401],['PATCH',true,'https://evil.example',403]]){
 const res={code:200,set(){return this},status(n){this.code=n;return this},json(body){this.body=body;return this}};
 await createStatisticsHandler({allowed:()=>allowed})({method,query:{view:'youtube-choices'},headers:{host:'www.santaradio.co.uk',origin},body:{action:'start',id:'tree'}},res);assert.equal(res.code,expected);
 }
});
test('quiz hides its answer until reveal and judges correctness rather than majority',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));const start=new Date('2026-12-01T01:00Z');const opts=now=>({db,env:{},now});
 await db.query("INSERT INTO santa_youtube_state(video_id,chat_id,synced_at) VALUES('mMrHniQJNCM','chat',$1)",[start]);await choiceAction({action:'start',id:'quiz-rudolph'},opts(start));const before=await choiceReport(opts(start));assert.equal(before.round.kind,'quiz');assert.equal(before.round.correctIndex,undefined);assert.equal(before.round.result,null);
 const after=await choiceAction({action:'tick'},opts(new Date(+start+255000)));assert.equal(after.round.result.correctIndex,0);assert.equal(after.round.result.total,0);await db.close();
});
test('activity replies require review, stay out of wishes, and can replay safely',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));const start=new Date();const opts=now=>({db,env:{},now});const video='mMrHniQJNCM';
 await db.query("INSERT INTO santa_youtube_state(video_id,chat_id,synced_at) VALUES($1,'chat',$2)",[video,start]);await choiceAction({action:'start',id:'rollcall-country'},opts(start));
 const item={id:'reply',author_id:'viewer',message:'COUNTRY Canada',published_at:new Date(+start+1000).toISOString()};await db.query("INSERT INTO santa_youtube_messages(id,video_id,author,author_id,message,published_at) VALUES('reply',$1,'Viewer','viewer',$2,$3)",[video,item.message,item.published_at]);await collectChoiceVotes(db,video,[item],new Date(+start+2000));
 let report=await choiceReport({...opts(start),owner:true});assert.equal(report.pendingReplies[0].text,'Canada');assert.equal((await db.query("SELECT status FROM santa_youtube_messages WHERE id='reply'")).rows[0].status,'dismissed');
 report=await choiceAction({action:'tick'},opts(new Date(+start+255000)));assert.deepEqual(report.round.result.replies,[]);
 await assert.rejects(choiceAction({action:'reply',id:'reply',status:'approved',text:'www.example.com'},opts(start)),/links/);
 await choiceAction({action:'reply',id:'reply',status:'approved',text:'Canada'},opts(start));report=await choiceReport(opts(start));assert.deepEqual(report.round.result.replies,['Canada']);
 await choiceAction({action:'replay',id:report.round.id},opts(new Date(+start+300000)));report=await choiceReport(opts(start));assert.equal(+new Date(report.round.revealAt),+start+300000);
 await db.query("UPDATE santa_youtube_messages SET status='removed' WHERE id='reply'");assert.deepEqual((await choiceReport(opts(start))).round.result.replies,[]);await db.close();
});
test('spotlight uses approved wishes and disappears when removed; sharing uses curated copy',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));const start=new Date(),opts={db,env:{},now:start};
 await db.query("INSERT INTO santa_youtube_state(video_id,chat_id,synced_at) VALUES('mMrHniQJNCM','chat',$1)",[start]);
 await db.query("INSERT INTO santa_youtube_messages(id,video_id,author,author_id,message,display_text,status,reviewed_at,published_at) VALUES('wish','mMrHniQJNCM','Viewer','viewer','a train','Oliver - a train','approved',now(),now())");
 let r=await choiceAction({action:'start',id:'spotlight-wish'},opts);assert.equal(r.round.result.text,'Oliver - a train');await db.query("UPDATE santa_youtube_messages SET status='removed' WHERE id='wish'");assert.equal((await choiceReport(opts)).round.cancelled,true);
 await choiceAction({action:'cancel'},opts);r=await choiceAction({action:'start',id:'share-magic'},opts);assert.match(r.round.result.text,/Invite someone/);await db.close();
});

test('effect settings and manual commands persist without live chat',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 const opts={db,env:{},now:new Date('2026-12-01T08:30:00Z')};
 let report=await choiceAction({action:'effect-settings',kind:'runner',enabled:false,intervalMinutes:7},opts);
 assert.equal(report.effects.find(e=>e.kind==='runner').enabled,false);
 report=await choiceAction({action:'effect-show',kind:'runner'},opts);
 assert.ok(report.effects.find(e=>e.kind==='runner').command_id);assert.equal(report.round,null);
 const pub=await choiceReport(opts);assert.equal(pub.effects.find(e=>e.kind==='runner').interval_minutes,7);
 await assert.rejects(choiceAction({action:'effect-settings',kind:'runner',enabled:true,intervalMinutes:0},opts),/1–120/);await db.close();
});

test('overlay reload command is public, changes on request and needs no chat',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 const opts={db,env:{}};assert.equal((await choiceReport(opts)).reloadCommand,null);
 const first=await choiceAction({action:'overlay-reload'},opts);assert.ok(first.reloadCommand);
 assert.equal((await choiceReport(opts)).reloadCommand,first.reloadCommand);
 const second=await choiceAction({action:'overlay-reload'},opts);assert.notEqual(second.reloadCommand,first.reloadCommand);assert.equal(second.round,null);await db.close();
});

test('manual promotion commands preserve the selected variant and reject unknown options',async()=>{
 const db=new PGlite();db.connect=async()=>({query:db.query.bind(db),release(){}});await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 const opts={db,env:{},now:new Date('2026-12-01T12:00Z')};
 await choiceAction({action:'effect-show',kind:'promo',variant:'dad'},opts);
 const report=await choiceReport(opts);assert.equal(report.effects.find(x=>x.kind==='promo').command_variant,'dad');
 await assert.rejects(choiceAction({action:'effect-show',kind:'promo',variant:'invalid'},opts),/valid promotion/);
 await db.close();
});
