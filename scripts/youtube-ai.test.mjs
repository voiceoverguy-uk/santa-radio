import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {aiAction,aiSeason} from '../server/youtube-ai.js';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);
test('UK seasonal boundaries',()=>{assert.equal(aiSeason(new Date('2026-10-31T23:59Z')),false);assert.equal(aiSeason(new Date('2026-11-01T00:00Z')),true);assert.equal(aiSeason(new Date('2027-01-10T23:59Z')),true);assert.equal(aiSeason(new Date('2027-01-11T00:00Z')),false);});
test('tidies and publishes clear wishes, preserves uncertain and manually handled messages, caches decisions, obeys kill switch',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 const env={SANTA_GAME_OPENAI_API_KEY:'test'};const now=new Date('2026-12-01');
 async function insert(id,text,revision=0){await db.query("INSERT INTO santa_youtube_messages(id,video_id,author,author_id,message,published_at,revision) VALUES($1,'mMrHniQJNCM','Example',$1,$2,now(),$3)",[id,text,revision]);}
 await insert('clear','oliver 6 wants minecraft cubes');await insert('odd','???');await insert('manual','manually returned',1);
 let calls=0;const fetcher=async(url,opts)=>{calls++;const input=JSON.parse(JSON.parse(opts.body).input);return {ok:true,json:async()=>({output:[{content:[{type:'output_text',text:JSON.stringify({results:input.map(r=>({index:r.index,verdict:r.text==='???'?'needs_review':'approve',text:r.text==='???'?'???':'Oliver, 6 - Minecraft cubes',reason:'Test'}))})}]}]})};};
 const opts={db,env,now,fetcher};let result=await aiAction({action:'review'},opts);assert.equal(result.published,1);
 let rows=(await db.query('SELECT * FROM santa_youtube_messages ORDER BY id')).rows;assert.equal(rows[0].display_text,'Oliver, 6 - Minecraft cubes');assert.equal(rows[1].status,'pending');assert.equal(rows[2].status,'pending');
 await aiAction({action:'review'},opts);assert.equal(calls,1);
 await insert('switch','Zoe 5 scooter');await aiAction({action:'review'},{...opts,fetcher:async(...args)=>{await aiAction({action:'toggle',enabled:false},opts);return fetcher(...args);}});
 assert.equal((await db.query("SELECT status FROM santa_youtube_messages WHERE id='switch'")).rows[0].status,'pending');
 await assert.rejects(aiAction({action:'review'},opts));await db.close();
});
test('provider billing errors are distinct from the site limit and rejected calls release the allowance',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));
 await db.query("INSERT INTO santa_youtube_messages(id,video_id,author,message,published_at) VALUES('billing-test','mMrHniQJNCM','Test','Mia 5 doll',now())");
 await assert.rejects(aiAction({action:'review'},{db,env:{SANTA_GAME_OPENAI_API_KEY:'test'},now:new Date('2026-12-01'),fetcher:async()=>({ok:false,status:429,json:async()=>({error:{code:'insufficient_quota'}})})}),error=>error.code==='insufficient_quota'&&error.publicMessage.includes('API credit'));
 assert.equal((await db.query('SELECT calls FROM santa_youtube_ai_budget')).rows[0].calls,0);
 assert.equal((await db.query('SELECT status,ai_claim_until FROM santa_youtube_messages')).rows[0].status,'pending');await db.close();
});
test('AI receives timestamped activity context, reroutes guesses and late replies, and protects wishes and manual edits',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('../database/youtube-live.sql',import.meta.url),'utf8'));const start=new Date();
 await db.query("INSERT INTO santa_youtube_choice_rounds(id,video_id,question_id,question,options,kind,started_at,closes_at,reveal_at) VALUES('quiz','mMrHniQJNCM','quiz-sleigh','What does Santa travel in?','[\"SUBMARINE\",\"SLEIGH\"]','quiz',$1,$1::timestamptz+interval '3 minutes',$1::timestamptz+interval '4 minutes')",[start]);
 for(const [id,text,seconds] of [['guess','on the polar bear',60],['late','Santa travels on a sleigh',240],['wish','Mia 5 wants a polar bear toy',70],['manual','on a train',80],['before','on the polar bear',-60]])await db.query("INSERT INTO santa_youtube_messages(id,video_id,author,message,published_at) VALUES($1,'mMrHniQJNCM','Viewer',$2,$3)",[id,text,new Date(+start+seconds*1000)]);
 await db.query(`UPDATE santa_youtube_messages SET revision=1,ai_suggestion='{"verdict":"needs_review","reason":"Meaning unclear"}' WHERE id='guess'`);
 let calls=0;
 const fetcher=async(url,opts)=>{calls++;const input=JSON.parse(JSON.parse(opts.body).input);assert.equal(input.find(r=>r.text==='on the polar bear'&&r.activities.length)?.activities[0].question,'What does Santa travel in?');assert.equal(input.find(r=>r.text==='Santa travels on a sleigh').activities[0].late,true);assert.equal(input.filter(r=>r.text==='on the polar bear'&&!r.activities.length).length,1);
 await db.query("UPDATE santa_youtube_messages SET revision=revision+1,display_text='Edited by owner' WHERE id='manual'");
 return {ok:true,json:async()=>({output:[{content:[{type:'output_text',text:JSON.stringify({results:input.map(r=>({index:r.index,verdict:r.text.startsWith('Mia')?'approve':r.activities.length?'activity_reply':'needs_review',activityId:r.activities[0]?.id||null,text:r.text.startsWith('Mia')?'Mia, 5 - a polar bear toy':'',reason:'Context checked'}))})}]}]})};};
 await aiAction({action:'review'},{db,env:{SANTA_GAME_OPENAI_API_KEY:'test'},now:new Date('2026-12-01'),fetcher});
 const rows=Object.fromEntries((await db.query('SELECT * FROM santa_youtube_messages')).rows.map(r=>[r.id,r]));assert.equal(rows.guess.status,'dismissed');assert.equal(rows.guess.choice_round_id,'quiz');assert.equal(rows.late.status,'dismissed');assert.equal(rows.wish.status,'approved');assert.equal(rows.manual.status,'pending');assert.equal(rows.manual.display_text,'Edited by owner');assert.equal(rows.before.status,'pending');assert.equal((await db.query('SELECT count(*)::int AS n FROM santa_youtube_choice_votes')).rows[0].n,0);await db.close();
});
