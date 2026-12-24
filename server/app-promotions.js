import { freeSlots, trimNeighbour } from '../src/lib/bannerSlots.js';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { databasePool } from './name-request-store.js';
export const promotionError = (message,status=400) => Object.assign(new Error(message),{status});
export const validID = value => typeof value==='string' && /^[a-f0-9-]{36}$/.test(value);
export function promotionFields(body) {
 const title=typeof body.title==='string'?body.title.trim():'';
 const label=typeof body.label==='string'?body.label.trim():'';
 let link;try {link=new URL(body.linkURL);}catch{throw promotionError('Enter a valid website link.');}
 if(link.protocol!=='https:' || link.username || link.password || link.port ||
    !['www.santaradio.co.uk','santaradio.co.uk','apps.apple.com','itunes.apple.com'].includes(link.hostname))
   throw promotionError('Use an HTTPS SantaRadio.co.uk or Apple App Store link.');
 if(!title || title.length>100 || !label || label.length>240) throw promotionError('Add a title and a short description (up to 240 characters).');
 return {title,label,linkURL:link.href};
}
export async function preparePromotionImage(buffer) {
 if(!Buffer.isBuffer(buffer)||buffer.length>4*1024*1024||buffer.length<16)throw promotionError('Choose a PNG, JPEG or WebP image up to 4 MB.');
 try {
  const input=sharp(buffer,{limitInputPixels:16000000,failOn:'warning'});
  const meta=await input.metadata();
  if(!['png','jpeg','webp'].includes(meta.format)||(meta.pages||1)!==1)throw Error('format');
  const width=meta.autoOrient?.width || meta.width, height=meta.autoOrient?.height || meta.height;
  if(width<960 || height<400 || Math.abs(width/height-2.4)>0.12)throw promotionError('Use a wide banner around 1920 × 800 pixels (2.4:1). Minimum 960 × 400.');
  const image=await input.rotate().resize({width:1920,height:800,fit:'contain',background:'#06251b',withoutEnlargement:true}).flatten({background:'#06251b'}).jpeg({quality:88}).toBuffer({resolveWithObject:true});
  if(image.data.length>1048576)throw promotionError('The image is too detailed. Please export a smaller JPEG.');
  const thumbnail=await sharp(image.data).resize({width:320}).jpeg({quality:65}).toBuffer();
  return {data:image.data,thumbnail,width:image.info.width,height:image.info.height};
 }catch(e){if(e.status)throw e;throw promotionError('This image could not be read. Please export a PNG, JPEG or WebP and try again.');}
}
const fieldsSQL='id,title,label,link_url AS "linkURL",width,height,revision,created_at AS "createdAt",updated_at AS "updatedAt"';
const apps = ['santaRadio', 'christmasRadio', 'fireplaceRadio'];

// Older rows held one banner with two audience flags. Freeze the previous
// Fireplace selection on the first write so later Santa edits cannot affect it.
function appSelections(campaign) {
 if (campaign?.apps) return campaign.apps;
 const previous = app => {
  if (!campaign || campaign.mode === 'default') return {mode:'default'};
  if (campaign.mode !== 'promotion' || !campaign[app]) return {mode:'off'};
  const {mode,id,title,label,linkURL,width,height} = campaign;
  return {mode,id,title,label,linkURL,width,height};
 };
 return {
  santaRadio: previous('santaRadio'),
  christmasRadio: previous('christmasRadio'),
  fireplaceRadio: previous('santaRadio')
 };
}

const kammy = {
 id:'bb202612-2400-4000-8000-000000000026',builtIn:true, mode:'promotion', title:'Kammy · On air now', revision:1,
 label:'Chris Kamara is on air now on Santa Radio.', width:1920, height:800,
 thumbnail:'/kammy-on-air.jpg', linkURL:'https://www.santaradio.co.uk/kammy-christmas-special'
};
function schedulesFor(stored) {
 const saved=stored?.schedules ?? Object.fromEntries(apps.map(app=>[app,{
  start:'2026-12-24T12:00', end:'2026-12-24T14:00', banner:kammy
 }]));
 return Object.fromEntries(apps.map(app=>[app,[].concat(saved[app]||[])]));
}
function effectiveApps(stored, now=Date.now()) {
 const selections={...appSelections(stored)};
 for(const [app,list] of Object.entries(schedulesFor(stored))) for(const slot of list) {
  if(Date.parse(slot.start+'Z')<=now && now<Date.parse(slot.end+'Z')) selections[app]=slot.banner;
 }
 return selections;
}
function validMinute(value) {
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))return false;
 const time=Date.parse(value+'Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,16)===value;
}

export async function promotionLibrary(pool=databasePool()) {
 const [library,live]=await Promise.all([
  pool.query(`SELECT ${fieldsSQL},thumbnail FROM santa_app_promotions ORDER BY created_at DESC LIMIT 100`),
  pool.query('SELECT campaign,revision,updated_at AS "updatedAt" FROM santa_app_promotion_live WHERE singleton')]);
 const state = live.rows[0] || {revision:0};
 return {items:library.rows.map(({thumbnail,...row})=>({...row,thumbnail:`data:image/jpeg;base64,${Buffer.from(thumbnail).toString('base64')}`})).concat(kammy),live:{schedules:schedulesFor(state.campaign),revision:state.revision,updatedAt:state.updatedAt,apps:effectiveApps(state.campaign)}};
}
export async function addPromotion(buffer,body,pool=databasePool()) {
 const fields=promotionFields(body),image=await preparePromotionImage(buffer);
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  await client.query('SELECT singleton FROM santa_app_promotion_live WHERE singleton FOR UPDATE');
  const count=await client.query('SELECT count(*)::int AS count FROM santa_app_promotions');
  if(count.rows[0].count>=100)throw promotionError('The library has reached 100 banners. Contact support to archive older designs.');
  const id=randomUUID();
  await client.query('INSERT INTO santa_app_promotions(id,title,label,link_url,image_data,thumbnail,width,height) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,fields.title,fields.label,fields.linkURL,image.data,image.thumbnail,image.width,image.height]);
  await client.query('COMMIT');return {id};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function editPromotion(body,pool=databasePool()) {
 if(!validID(body.id)||!Number.isInteger(body.revision))throw promotionError('Select a saved banner.');
 const fields=promotionFields(body);
 const result=await pool.query('UPDATE santa_app_promotions SET title=$1,label=$2,link_url=$3,revision=revision+1,updated_at=now() WHERE id=$4 AND revision=$5 RETURNING id',[fields.title,fields.label,fields.linkURL,body.id,body.revision]);
 if(!result.rowCount)throw promotionError('This banner changed in another window. Reload the library.',409);
}
export async function publishPromotion(body,pool=databasePool()) {
 if(!Number.isInteger(body.liveRevision))throw promotionError('Reload the current live setting.');
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const live=await client.query('SELECT campaign,revision FROM santa_app_promotion_live WHERE singleton FOR UPDATE');
  if(live.rows[0]?.revision!==body.liveRevision)throw promotionError('The live banner changed in another window. Reload before publishing.',409);
  const {targets} = body;
  if (!Array.isArray(targets) || !targets.length || !targets.every(app=>apps.includes(app))) {
   throw promotionError('Select at least one app. Refresh the dashboard if you cannot see all three apps.');
  }
  const selections = appSelections(live.rows[0].campaign);
  let campaign={mode:body.action==='default'?'default':'off'};
  const schedules=schedulesFor(live.rows[0].campaign);
  if(body.action==='schedule' && (!validMinute(body.start)||!validMinute(body.end)||body.end<=body.start||Date.parse(body.end+'Z')<=Date.now()))
   throw promotionError('Choose a valid GMT range ending in the future.');
  if(body.action==='schedule' && body.id===kammy.id) campaign=kammy;
  else if(['publish','schedule'].includes(body.action)) {
   if(!validID(body.id)||!Number.isInteger(body.revision))throw promotionError('Select a saved banner and at least one app.');
   const item=await client.query(`SELECT ${fieldsSQL} FROM santa_app_promotions WHERE id=$1 AND revision=$2 FOR UPDATE`,[body.id,body.revision]);
   if(!item.rows[0])throw promotionError('The saved banner changed. Reload it before publishing.',409);
   const row=item.rows[0];campaign={mode:'promotion',id:row.id,title:row.title,label:row.label,linkURL:row.linkURL,width:row.width,height:row.height};
   await client.query('UPDATE santa_app_promotions SET ever_published=true WHERE id=$1',[row.id]);
  }else if(!['off','default','cancel'].includes(body.action))throw promotionError('Unknown action.');
  const now=Date.now();
  for (const app of new Set(targets)) {
   const list=schedules[app].filter(slot=>Date.parse(slot.end+'Z')>now);
   if(body.action==='schedule'){
    let banner=campaign;
    if(body.original!==undefined){
     if(body.workAround===true)throw promotionError('Edit a booking or create a new schedule separately.');
     const index=list.findIndex(slot=>slot.banner.id===body.id && slot.start===body.original?.start && slot.end===body.original?.end);
     if(index<0)throw promotionError('The original booking was not found on every selected app. Reload and select it again.',409);
     // Moving a booking retains its published design, including any per-app snapshot.
     banner=list.splice(index,1)[0].banner;
     if(body.adjustNeighbours===true){
      for(const [i,slot] of list.entries()){
       const shortened=trimNeighbour(slot,body.original,body.start,body.end,now);
       if(shortened)list[i]=shortened;
      }
     }
    }
    if(body.workAround!==true && list.some(slot=>slot.start<body.end && body.start<slot.end))
     throw promotionError('Time clash. Cancel the existing booking first or choose another time.',409);
    const gaps=freeSlots(list,body.start,body.end,now);
    if(!gaps.length)throw promotionError('No free time on a selected app. Review the schedule.',409);
    for(const gap of gaps)list.push({...gap,banner});
    schedules[app]=list.sort((a,b)=>a.start.localeCompare(b.start));
   }else if(body.action==='cancel'){
    const index=list.findIndex(slot=>slot.start===body.start && slot.end===body.end && slot.banner.id===body.id);
    if(index<0)throw promotionError('Select the exact booking to cancel. Refresh the dashboard if needed.',409);
    list.splice(index,1);
    schedules[app]=list;
   }else{
    selections[app]=campaign;
    schedules[app]=list.filter(slot=>Date.parse(slot.start+'Z')>now);
   }
  }
  await client.query('UPDATE santa_app_promotion_live SET campaign=$1,revision=revision+1,updated_at=now() WHERE singleton',[JSON.stringify({apps:selections,schedules})]);
  await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function publicPromotion(app,pool=databasePool()) {
 if(!apps.includes(app))throw promotionError('Unknown app.');
 const result=await pool.query('SELECT campaign,revision FROM santa_app_promotion_live WHERE singleton');
 const {campaign:stored,revision=0}=result.rows[0]||{};
 const campaign=effectiveApps(stored)[app];
 if(!campaign||campaign.mode==='default')return {version:1,revision,mode:'default'};
 if(campaign.mode==='off')return {version:1,revision,mode:'off'};
 return {version:1,revision,mode:'promotion',label:campaign.label,linkURL:campaign.linkURL,width:campaign.width,height:campaign.height,imageURL:`https://www.santaradio.co.uk/api/app-promotions?image=${campaign.id}`};
}
export async function promotionImage(id,owner,pool=databasePool()) {
 if(id===kammy.id)return readFile(new URL('../public/kammy-on-air.jpg',import.meta.url));
 if(!validID(id))throw promotionError('Image not found.',404);
 const result=await pool.query('SELECT image_data FROM santa_app_promotions WHERE id=$1 AND (ever_published OR $2)',[id,owner]);
 if(!result.rows[0])throw promotionError('Image not found.',404);
 return Buffer.from(result.rows[0].image_data);
}

export async function seedPromotionLibrary(client,buffer,kind='blackFriday') {
 const dash=kind==='santaDash';
 const id=dash?'bb202611-2700-4000-8000-000000000002':'bb202611-2700-4000-8000-000000000001';
 if((await client.query('SELECT id FROM santa_app_promotions WHERE id=$1',[id])).rowCount)return;
 const image=await preparePromotionImage(buffer);
 await client.query('INSERT INTO santa_app_promotions(id,title,label,link_url,image_data,thumbnail,width,height) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',[id,dash?'Santa Dash':'Black Friday · 50% off',dash?'Santa Dash. Rooftops, mince pies and Christmas magic.':'Black Friday. 50% off at SantaRadio.co.uk.',dash?'https://apps.apple.com/app/id1057048397':'https://www.santaradio.co.uk/',image.data,image.thumbnail,image.width,image.height]);
}
