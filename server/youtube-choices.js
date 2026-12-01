import {randomUUID} from 'node:crypto';
import {databasePool} from './name-request-store.js';
export const choiceQuestions=[
 {id:'tree',question:'Your perfect Christmas tree?',options:['REAL','ARTIFICIAL']},
 {id:'drink',question:'Your cosy Christmas drink?',options:['COCOA','TEA']},
 {id:'treat',question:'Your favourite festive treat?',options:['MINCE PIES','GINGERBREAD']},
 {id:'snow',question:'Your perfect Christmas weather?',options:['SNOW','SUNSHINE']},
 {id:'film',question:'Christmas film night: which wins?',options:['ELF','HOME ALONE']},
 {id:'decorations',question:'Christmas lights: which do you love?',options:['WHITE','COLOURFUL']},
];
const videoId=env=>env.YOUTUBE_LIVE_VIDEO_ID||'mMrHniQJNCM';
export const normalizeChoice=text=>String(text).normalize('NFKC').toUpperCase().replace(/[.!?,🎄☃️❄️]/gu,'').trim().replace(/\s+/g,' ');
export function matchChoice(text,options){return options.findIndex(option=>normalizeChoice(option)===normalizeChoice(text));}
// Called inside the chat-ingestion transaction: votes never enter the AI wish queue.
export async function collectChoiceVotes(db,video,items,now=new Date()){
 if(!items.length)return;
 const rounds=await db.query(`SELECT * FROM santa_youtube_choice_rounds WHERE video_id=$1 AND NOT cancelled AND result IS NULL AND reveal_at>$2 AND started_at<=$2 ORDER BY started_at DESC LIMIT 1`,[video,now]);
 const round=rounds.rows[0];if(!round)return;
 for(const item of [...items].sort((a,b)=>Date.parse(a.published_at)-Date.parse(b.published_at))){
  const stamp=Date.parse(item.published_at),index=matchChoice(item.message,round.options);
  if(index<0||stamp<+new Date(round.started_at)||stamp>=+new Date(round.closes_at))continue;
  await db.query(`UPDATE santa_youtube_messages SET choice_round_id=$2,status='dismissed',revision=revision+1 WHERE id=$1 AND status='pending' AND revision=0`,[item.id,round.id]);
  if(item.author_id)await db.query(`INSERT INTO santa_youtube_choice_votes(round_id,author_id,message_id,option_index) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[round.id,item.author_id,item.id,index]);
 }
}
async function counts(db,id){const r=await db.query(`SELECT v.option_index,count(*)::integer AS votes FROM santa_youtube_choice_votes v JOIN santa_youtube_messages m ON m.id=v.message_id WHERE v.round_id=$1 AND m.status<>'removed' GROUP BY v.option_index`,[id]);return [0,1].map(i=>r.rows.find(r=>r.option_index===i)?.votes||0);}
function publicRound(r,votes){return {id:r.id,question:r.question,options:r.options,startedAt:r.started_at,closesAt:r.closes_at,revealAt:r.reveal_at,cancelled:r.cancelled,result:r.result,votes};}
export async function choiceReport({db=databasePool(),env=process.env,now=new Date(),owner=false}={}){
 const r=await db.query('SELECT * FROM santa_youtube_choice_rounds WHERE video_id=$1 ORDER BY started_at DESC LIMIT 1',[videoId(env)]);
 const round=r.rows[0];const output={serverTime:now.toISOString(),round:round?publicRound(round,owner?await counts(db,round.id):undefined):null};
 if(owner){const s=await db.query('SELECT * FROM santa_youtube_choice_settings WHERE id=1');const settings=s.rows[0];const health=await db.query('SELECT synced_at,chat_id,notice FROM santa_youtube_state WHERE video_id=$1',[videoId(env)]);output.settings=settings?{automatic:settings.automatic,intervalMinutes:settings.interval_minutes,enabledIds:settings.enabled_ids}:{automatic:false,intervalMinutes:15,enabledIds:choiceQuestions.map(q=>q.id)};output.questions=choiceQuestions;output.collecting=!!health.rows[0]?.chat_id&&!health.rows[0]?.notice&&+now-+new Date(health.rows[0].synced_at)<120000;}
 return output;
}
export async function choiceAction(body,{db=databasePool(),env=process.env,now=new Date()}={}){
 if(!['tick','settings','start','cancel'].includes(body?.action))throw Error('Choose a Christmas choices action.');
 const client=await db.connect();
 try{await client.query('BEGIN');await client.query('INSERT INTO santa_youtube_choice_settings(id) VALUES(1) ON CONFLICT DO NOTHING');
 let settings=(await client.query('SELECT * FROM santa_youtube_choice_settings WHERE id=1 FOR UPDATE')).rows[0];
 const video=videoId(env);
 await client.query("DELETE FROM santa_youtube_choice_rounds WHERE started_at<$1::timestamptz-interval '7 days'",[now]);
 let round=(await client.query('SELECT * FROM santa_youtube_choice_rounds WHERE video_id=$1 ORDER BY started_at DESC LIMIT 1',[video])).rows[0];
 if(round&&!round.cancelled&&!round.result&&+now-+new Date(round.reveal_at)>900000){await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);round.cancelled=true;}
 if(body.action==='settings'){
  if(typeof body.automatic!=='boolean'||![10,15,20,30,60].includes(body.intervalMinutes)||!Array.isArray(body.enabledIds)||!body.enabledIds.length||body.enabledIds.some(id=>!choiceQuestions.some(q=>q.id===id)))throw Error('Choose an interval and at least one question.');
  await client.query('UPDATE santa_youtube_choice_settings SET automatic=$1,interval_minutes=$2,enabled_ids=$3,next_at=$4 WHERE id=1',[body.automatic,body.intervalMinutes,JSON.stringify([...new Set(body.enabledIds)]),now]);
  // Off is an immediate stop, including the currently displayed round.
  if(!body.automatic&&round)await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);
 }else if(body.action==='cancel'){
  if(round)await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);
  await client.query("UPDATE santa_youtube_choice_settings SET next_at=$1::timestamptz+(interval_minutes*interval '1 minute') WHERE id=1",[now]);
 }else{
  if(round&&!round.cancelled&&!round.result&&+now>=+new Date(round.reveal_at)){
   const votes=await counts(client,round.id);round.result={votes,total:votes[0]+votes[1]};
   // Start the reveal when collection has actually been processed; don't miss it on a slow request.
   await client.query('UPDATE santa_youtube_choice_rounds SET result=$2,reveal_at=$3 WHERE id=$1',[round.id,JSON.stringify(round.result),now]);round.reveal_at=now;
  }
  const active=round&&!round.cancelled&&(!round.result||+now<+new Date(round.reveal_at)+15000);
  const due=body.action==='start'||(settings.automatic&&+now>=+new Date(settings.next_at));
  if(due&&!active){
   const health=(await client.query('SELECT chat_id,synced_at,notice FROM santa_youtube_state WHERE video_id=$1',[video])).rows[0];
   const healthy=health?.chat_id&&!health.notice&&+now-+new Date(health.synced_at)<120000;
   if(!healthy&&body.action==='start')throw Error('Refresh YouTube first: a live chat collected within the last two minutes is needed.');
   if(healthy){
    const available=choiceQuestions.filter(q=>settings.enabled_ids.includes(q.id));
    const candidates=available.filter(q=>q.id!==round?.question_id);const pool=candidates.length?candidates:available;
    const question=body.action==='start'?choiceQuestions.find(q=>q.id===body.id):pool[Math.floor(Math.random()*pool.length)];
    if(!question)throw Error('Choose a question.');
    await client.query(`INSERT INTO santa_youtube_choice_rounds(id,video_id,question_id,question,options,started_at,closes_at,reveal_at) VALUES($1,$2,$3,$4,$5,$6,$6::timestamptz+interval '3 minutes',$6::timestamptz+interval '4 minutes 15 seconds')`,[randomUUID(),video,question.id,question.question,JSON.stringify(question.options),now]);
    await client.query("UPDATE santa_youtube_choice_settings SET next_at=$1::timestamptz+(interval_minutes*interval '1 minute') WHERE id=1",[now]);
   }
  }else if(body.action==='start'&&active)throw Error('A round is already running. Stop it before starting another.');
 }
 await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 return choiceReport({db,env,now,owner:true});
}
