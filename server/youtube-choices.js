import {randomUUID} from 'node:crypto';
import {filterYouTubeText} from './youtube-profanity.js';
import {databasePool} from './name-request-store.js';
export const choiceQuestions=[
 {id:'tree',question:'Your perfect Christmas tree?',options:['REAL','ARTIFICIAL']},
 {id:'drink',question:'Your cosy Christmas drink?',options:['COCOA','TEA']},
 {id:'treat',question:'Your favourite festive treat?',options:['MINCE PIES','GINGERBREAD']},
 {id:'snow',question:'Your perfect Christmas weather?',options:['SNOW','SUNSHINE']},
 {id:'film',question:'Christmas film night: which wins?',options:['ELF','HOME ALONE']},
 {id:'decorations',question:'Christmas lights: which do you love?',options:['WHITE','COLOURFUL']},
];
export const activityQuestions=[
 {id:'promo-kids',kind:'promo',question:'Bespoke Santa message for the kids',options:[],text:'kids'},
 {id:'promo-dad',kind:'promo',question:'Bespoke Santa message for Dad',options:[],text:'dad'},
 {id:'promo-elf-name',kind:'promo',question:'My Elf Name website promotion',options:[],text:'elf'},
 {id:'santa-runner',kind:'runner',question:'Santa Dash run across the ticker and back',options:[],text:'Santa Dash'},
 {id:'promo-tracker',kind:'promo',question:'Santa Tracker app promotion',options:[],text:'tracker'},
 {id:'promo-nice',kind:'promo',question:'Naughty or Nice app promotion',options:[],text:'nice'},
 {id:'sleigh-flyover',kind:'sleigh',question:'Merry Christmas sleigh flyover',options:[],text:'Merry Christmas'},
 ...choiceQuestions.map(q=>({...q,kind:'choice'})),
 {id:'quiz-rudolph',kind:'quiz',question:'Which reindeer has a glowing red nose?',options:['RUDOLPH','DASHER'],correctIndex:0},
 {id:'quiz-stockings',kind:'quiz',question:'What do we hang by the fireplace?',options:['UMBRELLAS','STOCKINGS'],correctIndex:1},
 {id:'quiz-elves',kind:'quiz',question:'Who helps Santa make toys?',options:['ELVES','PIRATES'],correctIndex:0},
 {id:'quiz-sleigh',kind:'quiz',question:'What does Santa travel in?',options:['SUBMARINE','SLEIGH'],correctIndex:1},
 {id:'quiz-frosty',kind:'quiz',question:'What is Frosty the Snowman made of?',options:['SNOW','SAND'],correctIndex:0},
 {id:'quiz-grinch',kind:'quiz',question:'What colour is the Grinch?',options:['BLUE','GREEN'],correctIndex:1},
 {id:'rollcall-country',kind:'rollcall',question:'Which country are you watching from?',options:[],prefix:'COUNTRY'},
 {id:'conversation-film',kind:'conversation',question:'What is your favourite Christmas film?',options:[],prefix:'FILM'},
 {id:'conversation-food',kind:'conversation',question:'Your favourite Christmas dinner treat?',options:[],prefix:'FOOD'},
 {id:'conversation-tradition',kind:'conversation',question:'What is your favourite Christmas tradition?',options:[],prefix:'TRADITION'},
 {id:'spotlight-wish',kind:'spotlight',question:'A wish straight from the North Pole',options:[]},
 {id:'spot-elf',kind:'elf',question:'Can you spot our mischievous elf?',options:['ELF']},
 {id:'share-magic',kind:'share',question:'Share a little Christmas magic',options:[],text:'Invite someone to watch the North Pole with you.'},
 {id:'share-return',kind:'share',question:'Come back for more North Pole magic',options:[],text:'Enjoying the stream? Subscribe to Santa Radio.'},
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
  const stamp=Date.parse(item.published_at);if(stamp<+new Date(round.started_at)||stamp>=+new Date(round.closes_at))continue;
  if(['rollcall','conversation'].includes(round.kind)){
   const prefix=activityQuestions.find(q=>q.id===round.question_id)?.prefix;
   const match=prefix&&item.message.match(new RegExp('^'+prefix+'(?:\\s*:\\s*|\\s+)(.{1,160})$','i'));if(!match)continue;
   await db.query("UPDATE santa_youtube_messages SET choice_round_id=$2,status='dismissed',revision=revision+1 WHERE id=$1 AND status='pending' AND revision=0",[item.id,round.id]);
   if(item.author_id)await db.query('INSERT INTO santa_youtube_activity_replies(id,round_id,author_id,original_text) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[item.id,round.id,item.author_id,filterYouTubeText(match[1].trim())]);
   continue;
  }
  if(round.kind==='elf'&&stamp<+new Date(round.started_at)+35000)continue;
  const index=matchChoice(item.message,round.options);if(index<0)continue;
  await db.query(`UPDATE santa_youtube_messages SET choice_round_id=$2,status='dismissed',revision=revision+1 WHERE id=$1 AND status='pending' AND revision=0`,[item.id,round.id]);
  if(item.author_id)await db.query(`INSERT INTO santa_youtube_choice_votes(round_id,author_id,message_id,option_index) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[round.id,item.author_id,item.id,index]);
 }
}
async function counts(db,id){const r=await db.query(`SELECT v.option_index,count(*)::integer AS votes FROM santa_youtube_choice_votes v JOIN santa_youtube_messages m ON m.id=v.message_id WHERE v.round_id=$1 AND m.status<>'removed' GROUP BY v.option_index`,[id]);return [0,1].map(i=>r.rows.find(r=>r.option_index===i)?.votes||0);}
function publicRound(r,votes){return {id:r.id,kind:r.kind,prefix:activityQuestions.find(q=>q.id===r.question_id)?.prefix,question:r.question,options:r.options,startedAt:r.started_at,closesAt:r.closes_at,revealAt:r.reveal_at,cancelled:r.cancelled,result:r.result,votes};}
export async function choiceReport({db=databasePool(),env=process.env,now=new Date(),owner=false}={}){
 const r=await db.query('SELECT * FROM santa_youtube_choice_rounds WHERE video_id=$1 ORDER BY (id=(SELECT active_round_id FROM santa_youtube_choice_settings WHERE id=1)) DESC NULLS LAST,started_at DESC LIMIT 1',[videoId(env)]);
 const round=r.rows[0];
 if(round?.source_message_id){const source=await db.query("SELECT display_text FROM santa_youtube_messages WHERE id=$1 AND status='approved' AND reviewed_at>now()-interval '24 hours'",[round.source_message_id]);if(!source.rows.length)round.cancelled=true;else round.result={...round.result,text:filterYouTubeText(source.rows[0].display_text)};}
 if(round&&['rollcall','conversation'].includes(round.kind)){const replies=await db.query("SELECT a.display_text FROM santa_youtube_activity_replies a JOIN santa_youtube_messages m ON m.id=a.id WHERE a.round_id=$1 AND a.status='approved' AND m.status<>'removed' ORDER BY a.id LIMIT 8",[round.id]);if(round.result)round.result={...round.result,replies:[...new Set(replies.rows.map(r=>filterYouTubeText(r.display_text)))]};}
 const effects=(await db.query('SELECT * FROM santa_youtube_effects ORDER BY kind')).rows;
 const reload=(await db.query('SELECT overlay_reload_id FROM santa_youtube_choice_settings WHERE id=1')).rows[0]?.overlay_reload_id||null;
 const output={reloadCommand:reload,effects,serverTime:now.toISOString(),round:round?publicRound(round,owner?await counts(db,round.id):undefined):null};
 if(owner){const s=await db.query('SELECT * FROM santa_youtube_choice_settings WHERE id=1');const settings=s.rows[0];const health=await db.query('SELECT synced_at,chat_id,notice FROM santa_youtube_state WHERE video_id=$1',[videoId(env)]);output.settings=settings?{automatic:settings.automatic,intervalMinutes:settings.interval_minutes,nextAt:settings.next_at,enabledIds:settings.enabled_ids}:{automatic:false,intervalMinutes:15,enabledIds:choiceQuestions.map(q=>q.id)};output.history=(await db.query('SELECT id,question,kind FROM santa_youtube_choice_rounds WHERE video_id=$1 AND result IS NOT NULL AND NOT cancelled ORDER BY started_at DESC LIMIT 8',[videoId(env)])).rows;output.questions=activityQuestions;output.pendingReplies=(await db.query("SELECT a.id,a.original_text AS text,r.question,r.kind FROM santa_youtube_activity_replies a JOIN santa_youtube_choice_rounds r ON r.id=a.round_id JOIN santa_youtube_messages m ON m.id=a.id WHERE r.video_id=$1 AND a.status='pending' AND m.status<>'removed' ORDER BY r.started_at DESC,a.id LIMIT 30",[videoId(env)])).rows;output.collecting=!!health.rows[0]?.chat_id&&!health.rows[0]?.notice&&+now-+new Date(health.rows[0].synced_at)<120000;}
 return output;
}
export async function choiceAction(body,{db=databasePool(),env=process.env,now=new Date()}={}){
 if(!['tick','settings','start','cancel','reply','replay','effect-settings','effect-show','overlay-reload'].includes(body?.action))throw Error('Choose a Christmas choices action.');
 const client=await db.connect();
 try{await client.query('BEGIN');await client.query('INSERT INTO santa_youtube_choice_settings(id) VALUES(1) ON CONFLICT DO NOTHING');
 let settings=(await client.query('SELECT * FROM santa_youtube_choice_settings WHERE id=1 FOR UPDATE')).rows[0];
 const video=videoId(env);
 await client.query("DELETE FROM santa_youtube_choice_rounds WHERE started_at<$1::timestamptz-interval '7 days'",[now]);
 let round=(await client.query('SELECT * FROM santa_youtube_choice_rounds WHERE video_id=$1 ORDER BY (id=(SELECT active_round_id FROM santa_youtube_choice_settings WHERE id=1)) DESC NULLS LAST,started_at DESC LIMIT 1',[video])).rows[0];
 if(round&&!round.cancelled&&!round.result&&+now-+new Date(round.reveal_at)>900000){await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);round.cancelled=true;}
 if(body.action==='overlay-reload'){
  await client.query('UPDATE santa_youtube_choice_settings SET overlay_reload_id=$1 WHERE id=1',[randomUUID()]);
 }else if(body.action==='effect-settings'||body.action==='effect-show'){
  if(!['runner','sleigh','promo','subscribe'].includes(body.kind))throw Error('Choose a broadcast effect.');
  if(body.action==='effect-settings'){
   if(typeof body.enabled!=='boolean'||!Number.isInteger(body.intervalMinutes)||body.intervalMinutes<1||body.intervalMinutes>120)throw Error('Choose 1–120 minutes.');
   await client.query('UPDATE santa_youtube_effects SET enabled=$2,interval_minutes=$3,anchor_at=$4,command_id=NULL,command_at=NULL WHERE kind=$1',[body.kind,body.enabled,body.intervalMinutes,now]);
  }else {
   const variant=body.kind==='promo'?(body.variant??null):null;
   if(variant!==null&&!['tracker','nice','elf','kids','dad'].includes(variant))throw Error('Choose a valid promotion.');
   await client.query('UPDATE santa_youtube_effects SET command_id=$2,command_at=$3,command_variant=$4 WHERE kind=$1',[body.kind,randomUUID(),now,variant]);
  }
 }else if(body.action==='replay'){
  if(round&&!round.cancelled&&(!round.result||+now<+new Date(round.reveal_at)+15000))throw Error('Stop the current activity before replaying a result.');
  const saved=(await client.query('SELECT id FROM santa_youtube_choice_rounds WHERE id=$1 AND video_id=$2 AND result IS NOT NULL AND NOT cancelled',[body.id,video])).rows[0];if(!saved)throw Error('Choose a completed activity.');
  await client.query('UPDATE santa_youtube_choice_rounds SET reveal_at=$2 WHERE id=$1',[saved.id,now]);
  await client.query("UPDATE santa_youtube_choice_settings SET active_round_id=$1,next_at=$2::timestamptz+(interval_minutes*interval '1 minute') WHERE id=1",[saved.id,now]);
 }else if(body.action==='reply'){
  if(typeof body.id!=='string'||!['approved','dismissed'].includes(body.status)||typeof body.text!=='string'||!body.text.trim()||body.text.length>160)throw Error('Choose a reply and enter up to 160 characters.');
  const text=filterYouTubeText(body.text.trim());if(body.status==='approved'&&(/\[filtered\]|https?:|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s()-]*){7,}/i.test(text)))throw Error('Remove inappropriate words, links and contact details before approving.');
  await client.query("UPDATE santa_youtube_activity_replies a SET status=$2,display_text=$3 FROM santa_youtube_choice_rounds r WHERE a.id=$1 AND a.round_id=r.id AND r.video_id=$4",[body.id,body.status,text,video]);
 }else if(body.action==='settings'){
  if(typeof body.automatic!=='boolean'||![10,15,20,30,60].includes(body.intervalMinutes)||!Array.isArray(body.enabledIds)||!body.enabledIds.length||body.enabledIds.some(id=>!activityQuestions.some(q=>q.id===id)))throw Error('Choose an interval and at least one question.');
  await client.query('UPDATE santa_youtube_choice_settings SET automatic=$1,interval_minutes=$2,enabled_ids=$3,next_at=$4 WHERE id=1',[body.automatic,body.intervalMinutes,JSON.stringify([...new Set(body.enabledIds)]),now]);
  // Off is an immediate stop, including the currently displayed round.
  if(!body.automatic&&round)await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);
 }else if(body.action==='cancel'){
  if(round)await client.query('UPDATE santa_youtube_choice_rounds SET cancelled=true WHERE id=$1',[round.id]);
  await client.query("UPDATE santa_youtube_choice_settings SET next_at=$1::timestamptz+(interval_minutes*interval '1 minute') WHERE id=1",[now]);
 }else{
  if(round&&!round.cancelled&&!round.result&&+now>=+new Date(round.reveal_at)){
   const votes=await counts(client,round.id);round.result={votes,total:votes[0]+votes[1],...(round.kind==='quiz'?{correctIndex:round.correct_index}:{})};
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
    const available=activityQuestions.filter(q=>!['runner','sleigh','promo'].includes(q.kind)&&settings.enabled_ids.includes(q.id));
    if(!available.length&&body.action!=='start'){await client.query('COMMIT');return choiceReport({db,env,now,owner:true});}
    const kinds=[...new Set(available.map(q=>q.kind))];const otherKinds=kinds.filter(k=>k!==round?.kind);const kindPool=otherKinds.length?otherKinds:kinds;const nextKind=kindPool[Math.floor(Math.random()*kindPool.length)];
    const candidates=available.filter(q=>q.kind===nextKind&&q.id!==round?.question_id);const pool=candidates.length?candidates:available.filter(q=>q.kind===nextKind);
    const question=body.action==='start'?activityQuestions.find(q=>q.id===body.id):pool[Math.floor(Math.random()*pool.length)];
    if(!question)throw Error('Choose a question.');
    let sourceId=null,result=null;const short=['spotlight','share','sleigh','promo','runner'].includes(question.kind);const newId=randomUUID();
    if(question.kind==='spotlight'){
     const wishes=await client.query(`SELECT m.id FROM (SELECT id,author_id,reviewed_at FROM santa_youtube_messages WHERE video_id=$1 AND status='approved' AND reviewed_at>now()-interval '24 hours' ORDER BY reviewed_at DESC LIMIT 50) m ORDER BY (SELECT max(r.started_at) FROM santa_youtube_choice_rounds r JOIN santa_youtube_messages shown ON shown.id=r.source_message_id WHERE COALESCE(shown.author_id,shown.id)=COALESCE(m.author_id,m.id)) ASC NULLS FIRST,random() LIMIT 1`,[video]);sourceId=wishes.rows[0]?.id;if(!sourceId)throw Error('There are no current approved wishes to spotlight.');result={text:''};
    }else if(['share','sleigh','promo','runner'].includes(question.kind))result={text:question.text};
    await client.query(`INSERT INTO santa_youtube_choice_rounds(id,video_id,question_id,question,options,started_at,closes_at,reveal_at,kind,correct_index,source_message_id,result) VALUES($1,$2,$3,$4,$5,$6,$6::timestamptz+($7*interval '1 second'),$6::timestamptz+($8*interval '1 second'),$9,$10,$11,$12)`,[newId,video,question.id,question.question,JSON.stringify(question.options),now,short?0:180,short?0:255,question.kind,question.correctIndex??null,sourceId,result?JSON.stringify(result):null]);
    await client.query("UPDATE santa_youtube_choice_settings SET active_round_id=$2,next_at=$1::timestamptz+(interval_minutes*interval '1 minute') WHERE id=1",[now,newId]);
   }
  }else if(body.action==='start'&&active)throw Error('A round is already running. Stop it before starting another.');
 }
 await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 return choiceReport({db,env,now,owner:true});
}
