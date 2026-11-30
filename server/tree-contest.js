import express from 'express';
import sharp from 'sharp';
import { randomUUID, randomInt, timingSafeEqual } from 'node:crypto';
import { sendTreeEntryCode } from './tree-submission-email.js';
import { put, del, issueSignedToken, presignUrl } from '@vercel/blob';
import { databasePool } from './contenders-database.js';
import { createHmac } from 'node:crypto';
import { requestLimit } from './contenders-store.js';
import { validOwnerToken } from './studio-owner-handler.js';
import { trustedAddress } from './santa-name-security.js';
import { getClerkProxyHost } from './middlewares/clerkProxyMiddleware.js';
import { normalizeVotingEmail } from './contender-consent.js';
import { syncTreeSubscriber } from './tree-subscriber.js';
import { liveVotingConfigured, requestVotingCode, confirmVotingCode } from './tree-voting.js';
import { COMPETITION, votingStatus } from '../src/lib/treeContest.js';
import { EXAMPLE_TREES } from '../src/lib/treeExamples.js';
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const digest=value=>{if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)fail('Verification is temporarily unavailable.',503);return createHmac('sha256',process.env.SESSION_SECRET).update(`trees:${value}`).digest('hex');};
const text=(value,max)=>{if(typeof value!=='string'||!value.trim()||value.trim().length>max||/[\x00-\x1f]/.test(value))fail('Check your name and tree title.');return value.trim();};
const uuid=value=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value||'');
export async function optimiseTreePhoto(data) {
 if(typeof data!=='string'||data.length>2800000||!/^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(data))fail('Choose a JPEG, PNG or WebP photo.');
 const bytes=Buffer.from(data.split(',')[1],'base64');
 if(!bytes.length||bytes.length>2*1024*1024)fail('Please use a smaller photo.');
 try {
  const img=sharp(bytes,{limitInputPixels:25000000,animated:false});
  const meta=await img.metadata();
  if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)fail('Choose a still photo.');
  const output=await img.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer();
  if(output.length>1500000)fail('Please choose a simpler or smaller photo.');
  return output;
 } catch(error){if(error.status)throw error;fail('We couldn’t read that photo. Please choose another JPEG, PNG or WebP.');}
}
async function settings(pool) {
 const row=(await pool.query('SELECT settings FROM tree_contest_settings WHERE competition=$1',[COMPETITION])).rows[0];
 if(!row)fail('The tree competition is being prepared. Please come back soon.',503);
 return row.settings;
}
export async function treeList(staff=false,pool=databasePool()) {
 const config=await settings(pool);
 const result=await pool.query(`SELECT e.id,e.artist,e.title,e.location,e.approved,e.rejected${staff?',e.email,e.created_at':''},
  (SELECT count(*)::integer FROM tree_contest_ballots b WHERE b.competition=e.competition AND b.entry_id=e.id AND b.state='confirmed') AS total
  FROM tree_contest_entries e WHERE e.competition=$1 AND e.email_verified=true ${staff?'':'AND e.approved=true AND e.rejected=false'} ORDER BY e.created_at DESC LIMIT 1000`,[COMPETITION]);
 return {settings:config,newsletterEnabled:Boolean((config.brevoListId || process.env.TREE_BREVO_LIST_ID) && process.env.BREVO_API_KEY),status:liveVotingConfigured()?votingStatus(config):'closed',entries:result.rows.map(e=>({...e,total:staff?e.total:undefined,artwork:`/api/tree-contest?media=${e.id}`}))};
}
export function createTreeHandler({pool=databasePool,allowed=validOwnerToken,limit=requestLimit}={}) {
 return async(req,res)=>{
 res.set('Cache-Control','private, no-store').set('X-Robots-Tag','noindex');
 try {
  const staff=req.query.staff==='1'||req.method==='PATCH';
  if(!['GET','POST','PATCH'].includes(req.method))return res.status(405).json({error:'Method not allowed.'});
  if(staff&&!allowed(req))return res.status(401).json({error:'Unlock the owner dashboard first.'});
  if(req.method!=='GET') {
   let origin;try{origin=new URL(req.headers.origin);}catch{}
   if(!origin||origin.host!==getClerkProxyHost(req)||req.headers['sec-fetch-site']==='cross-site')fail('Please use the Santa Radio website.',403);
   await limit(digest(`write:${trustedAddress(req)}:${Math.floor(Date.now()/3600000)}`),30);
   await limit(digest(`global:${Math.floor(Date.now()/3600000)}`),1000);
  }
  const db=pool();
  if(req.method==='GET'&&req.query.media) {
   if(!uuid(req.query.media))fail('Photo not found.',404);
   const row=(await db.query('SELECT artwork,approved,rejected FROM tree_contest_entries WHERE competition=$1 AND id=$2',[COMPETITION,req.query.media])).rows[0];
   if(!row||(!(row.approved&&!row.rejected)&&!allowed(req)))fail('Photo not found.',404);
   const token=process.env.TREE_BLOB_READ_WRITE_TOKEN||process.env.BLOB_READ_WRITE_TOKEN;
   const signed=await issueSignedToken({pathname:row.artwork,operations:['get'],validUntil:Date.now()+60000,token});
   const url=(await presignUrl(signed,{pathname:row.artwork,operation:'get',access:'private'})).presignedUrl;
   const response=await fetch(url,{signal:AbortSignal.timeout(10000)});
   if(!response.ok)fail('Photo temporarily unavailable.',503);
   res.set('Content-Type','image/webp').set('X-Content-Type-Options','nosniff');
   return res.send(Buffer.from(await response.arrayBuffer()));
  }
  if(req.method==='GET')return res.json(await treeList(staff,db));
  const b=req.body||{};
  if(req.method==='PATCH') {
   if(b.action==='examples') {
    const ids=b.ids;
    if(!Array.isArray(ids)||!ids.length||ids.length>EXAMPLE_TREES.length||typeof b.visible!=='boolean'||ids.some(id=>!EXAMPLE_TREES.some(e=>e.id===id)))fail('Choose valid AI examples.');
    const client=await db.connect();
    try {
     await client.query('BEGIN');
     const config=(await client.query('SELECT settings FROM tree_contest_settings WHERE competition=$1 FOR UPDATE',[COMPETITION])).rows[0]?.settings;
     if(!config)fail('Competition settings are unavailable.',503);
     const hidden=new Set(Array.isArray(config.hiddenExampleIds)?config.hiddenExampleIds:[]);
     for(const id of ids){if(b.visible)hidden.delete(id);else hidden.add(id);}
     await client.query("UPDATE tree_contest_settings SET settings=jsonb_set(settings,'{hiddenExampleIds}',$2::jsonb) WHERE competition=$1",[COMPETITION,JSON.stringify([...hidden])]);
     await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
   }else if(b.action==='settings') {
    const s=b.settings;
    if(!s||!['closed','scheduled'].includes(s.availability)||typeof s.submissionsOpen!=='boolean'||
     ![s.opensAt,s.closesAt,s.submissionCutoff].every(d=>typeof d==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(d)&&Number.isFinite(Date.parse(d)))||
     Date.parse(s.opensAt)>=Date.parse(s.closesAt)||Date.parse(s.submissionCutoff)>Date.parse(s.closesAt))fail('Check the competition dates, including timezone.');
    await db.query(`UPDATE tree_contest_settings SET settings=settings || $2::jsonb WHERE competition=$1`,[COMPETITION,JSON.stringify({availability:s.availability,submissionsOpen:s.submissionsOpen,opensAt:s.opensAt,closesAt:s.closesAt,submissionCutoff:s.submissionCutoff})]);
   } else if(['approve','reject','winner'].includes(b.action)&&uuid(b.id)) {
    const client=await db.connect();
    try {
     await client.query('BEGIN');
     const s=(await client.query('SELECT settings FROM tree_contest_settings WHERE competition=$1 FOR UPDATE',[COMPETITION])).rows[0].settings;
     if(b.action==='winner') {
      if(votingStatus(s)==='open'||Date.now()<Date.parse(s.closesAt))fail('Choose the winner after voting closes.',409);
      const e=await client.query('SELECT id FROM tree_contest_entries WHERE competition=$1 AND id=$2 AND approved AND NOT rejected',[COMPETITION,b.id]);
      if(!e.rowCount)fail('Choose an approved tree.');
      await client.query("UPDATE tree_contest_settings SET settings=jsonb_set(settings,'{winnerId}',to_jsonb($2::text)) WHERE competition=$1",[COMPETITION,b.id]);
     } else {
      const updated=await client.query('UPDATE tree_contest_entries SET approved=$3,rejected=$4 WHERE competition=$1 AND id=$2 AND email_verified=true',[COMPETITION,b.id,b.action==='approve',b.action==='reject']);
      if(!updated.rowCount)fail('Tree not found.',404);
      if(s.winnerId===b.id&&b.action==='reject')await client.query("UPDATE tree_contest_settings SET settings=jsonb_set(settings,'{winnerId}','null') WHERE competition=$1",[COMPETITION]);
     }
     await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
   }else fail('Choose a valid dashboard action.');
   return res.json(await treeList(true,db));
  }
  if(b.website)fail('Please try again.');
  if(b.action==='verify-entry') {
   if(!uuid(b.id)||!/^\d{6}$/.test(b.code||''))fail('Enter the six-digit code from your email.');
   const client=await db.connect();let failure;
   try {await client.query('BEGIN');
    const entry=(await client.query('SELECT email_code_hash,email_verified,email_code_attempts,email_code_expires>now() AS fresh FROM tree_contest_entries WHERE competition=$1 AND id=$2 FOR UPDATE',[COMPETITION,b.id])).rows[0];
    if(!entry||!entry.fresh||entry.email_code_attempts>=5)failure='Your code has expired or reached its attempt limit. Please submit your tree again.';
    else if(!timingSafeEqual(Buffer.from(entry.email_code_hash),Buffer.from(digest(`entry-code:${b.id}:${b.code}`)))) {
     await client.query('UPDATE tree_contest_entries SET email_code_attempts=email_code_attempts+1 WHERE competition=$1 AND id=$2',[COMPETITION,b.id]);failure='That code doesn’t match. Please try again.';
    }else await client.query('UPDATE tree_contest_entries SET email_verified=true WHERE competition=$1 AND id=$2',[COMPETITION,b.id]);
    await client.query('COMMIT');
   }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
   if(failure)fail(failure);
   return res.json({message:'Tree cheers! Your email is verified. Our elves will review your tree before it appears.'});
  }
  if(b.action==='submit') {
   if(!liveVotingConfigured())fail('Tree entries are being prepared. Please come back soon.',503);
   const config=await settings(db);
   if(!config.submissionsOpen||Date.now()>=Date.parse(config.submissionCutoff))fail('Tree entries are currently closed.',409);
   const artist=text(b.name,80),title=text(b.title,100),email=normalizeVotingEmail(b.email);
   const location=b.location?text(b.location,100):'';
   if(!email||b.permission!==true)fail('Enter your email and agree to the photo permissions.');
   await limit(digest(`submit:${email}:${Math.floor(Date.now()/3600000)}`),3);
   const photo=await optimiseTreePhoto(b.photo),id=randomUUID(),pathname=`tree-mendous-2026/${id}.webp`;
   const token=process.env.TREE_BLOB_READ_WRITE_TOKEN||process.env.BLOB_READ_WRITE_TOKEN;
   if(!token&&!process.env.BLOB_STORE_ID)fail('Photo uploads are temporarily unavailable.',503);
   const code=String(randomInt(0,1000000)).padStart(6,'0');
   await put(pathname,photo,{access:'private',contentType:'image/webp',addRandomSuffix:false,allowOverwrite:false,token});
   try{await db.query(`INSERT INTO tree_contest_entries(competition,id,artist,title,email,artwork,location,email_code_hash,email_code_expires) VALUES($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '15 minutes')`,[COMPETITION,id,artist,title,email,pathname,location,digest(`entry-code:${id}:${code}`)]);}
   catch(error){await del(pathname,{token}).catch(()=>{});throw error;}
   await sendTreeEntryCode({email,code,id});
   return res.status(201).json({id,message:'Check your inbox. Enter the six-digit code to send your tree to our approval queue.'});
  }
  if(!liveVotingConfigured())fail('Voting is currently closed.',409);
  if(b.action==='request-code'&&uuid(b.entryId))return res.json(await requestVotingCode({email:b.email,entryId:b.entryId,digest,limit},db));
  if(b.action==='confirm-code') {const result=await confirmVotingCode({id:b.verificationId,code:b.code,digest},db);let subscribed=null;
   if(b.marketingOptIn===true) {
    try { await db.query(`INSERT INTO tree_contest_consents(competition,voter_key,source,wording) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[COMPETITION,result.voterKey,'christmas-tree-competition-vote','Email me Santa Radio news. Optional; unsubscribe at any time.']);
    const config=await settings(db);
    subscribed=await syncTreeSubscriber(b.email,result.voterKey,digest,fetch,{BREVO_API_KEY:process.env.BREVO_API_KEY,TREE_BREVO_LIST_ID:config.brevoListId || process.env.TREE_BREVO_LIST_ID});
    }catch{subscribed=false;}
   }
   return res.json({state:result.state,subscribed});}
  fail('Choose a tree and enter your email.');
 }catch(error){return res.status([400,403,404,409,429].includes(error.status)?error.status:503).json({error:error.status?error.message:'The tree competition is temporarily unavailable. Please try again later.'});}
 };
}
const app=express();app.disable('x-powered-by');
app.use(express.json({limit:'3mb',inflate:false}));app.use(createTreeHandler());
app.use((error,_req,res,_next)=>res.status(error.status===413?413:400).json({error:'Please choose a smaller photo and try again.'}));
export default app;
