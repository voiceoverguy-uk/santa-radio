import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { contenderReminderEmail } from '../server/contender-reminder-email.js';
import { previewContenderReminder,sendContenderReminder,reminderAvailability,REMINDER_INTERVAL_MS } from '../server/contender-reminders.js';
import { COMPETITION } from '../src/lib/contenders.js';
const modulePath=process.env.PGLITE_TEST_MODULE;
const row={id:'test-artist',artist:'The <Artists>',title:'A "Christmas" & Song',contact_name:'<script>alert(1)</script>',contact_email:'artist@example.test',invitation_state:'sent',reminder_state:'ready'};
const settings={availability:'scheduled',opensAt:'2026-01-01T00:00:00Z',closesAt:'2027-01-01T00:00:00Z'};
test('reminder escapes content, uses an artist-specific URL, and previews the exact message',()=>{
 const result=contenderReminderEmail(row,settings.closesAt);
 assert.match(result.textContent,/Audience response and active participation/);
 assert.match(result.textContent,/\?song=test-artist#test-artist/);
 assert.match(result.htmlContent,/&lt;script&gt;/);assert.doesNotMatch(result.htmlContent,/<script>/);
 assert.equal(result.previewKey,contenderReminderEmail(row,settings.closesAt).previewKey);
 assert.notEqual(result.previewKey,contenderReminderEmail({...row,title:'Changed'},settings.closesAt).previewKey);
});
test('eligibility requires a welcome, open voting and a full seven-day gap',()=>{
 const now=Date.parse('2026-11-30T12:00:00Z');
 assert.equal(reminderAvailability(row,settings,now).available,true);
 for(const patch of [{invitation_state:'ready'},{reminder_state:'sending'},{reminder_state:'unknown'},{contact_email:''}])assert.equal(reminderAvailability({...row,...patch},settings,now).available,false);
 assert.equal(reminderAvailability(row,{},now).available,false);
 assert.equal(reminderAvailability(row,{...settings,availability:'closed'},now).available,false);
 const sent={...row,reminder_sent_at:new Date(now-REMINDER_INTERVAL_MS+1).toISOString()};
 assert.equal(reminderAvailability(sent,settings,now).available,false);
 assert.equal(reminderAvailability(sent,settings,now+1).available,true);
});
test('real SQL claims, cooldown, stale previews, retries and uncertain delivery', {skip:!modulePath},async()=>{
 const {PGlite}=await import(modulePath);const db=new PGlite();
 const query=async(...args)=>{const r=await db.query(...args);return {...r,rowCount:r.rows.length||r.affectedRows||0};};
 // A single local connection, serialized as Postgres row locks serialize claims.
 let tail=Promise.resolve();
 const acquire=async()=>{const previous=tail;let release;tail=new Promise(r=>release=r);await previous;return release;};
 const pool={query:async(...args)=>{const release=await acquire();try{return await query(...args);}finally{release();}},connect:async()=>({query,release:await acquire()})};
 let sends=0;
 const send=async()=>{sends++;return {ok:true,json:async()=>({messageId:'mock-provider-id'})};};
 const options={fetchImpl:send,apiKey:'mock-test-key'};
 try {
  for(const file of ['christmas-contenders.sql','contender-contacts.sql','contender-reminders.sql'])await db.exec(await readFile(new URL('../database/'+file,import.meta.url),'utf8'));
  await query('UPDATE christmas_contenders_settings SET settings=$2 WHERE competition=$1',[COMPETITION,settings]);
  await query(`INSERT INTO christmas_contenders_entries(competition,id,mode,approved,artist,title,artwork,audio,contact_name,contact_email,invitation_state) VALUES($1,$2,'live',true,$3,$4,'/a.jpg','/a.mp3',$5,$6,'sent')`,[COMPETITION,row.id,row.artist,row.title,row.contact_name,row.contact_email]);
  const body={id:row.id,email:row.contact_email};
  const preview=await previewContenderReminder(body,pool);assert.equal(sends,0);assert.equal(preview.available,true);
  await assert.rejects(sendContenderReminder({...body,previewKey:'wrong'},pool,options),/changed/);assert.equal(sends,0);
  const message={...body,previewKey:preview.preview.previewKey};
  const results=await Promise.allSettled([sendContenderReminder(message,pool,options),sendContenderReminder(message,pool,options)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(sends,1);
  let saved=(await query('SELECT * FROM christmas_contenders_entries WHERE id=$1',[row.id])).rows[0];assert.equal(saved.reminder_count,1);assert.equal(saved.reminder_state,'sent');assert.ok(saved.reminder_sent_at);
  await assert.rejects(sendContenderReminder(message,pool,options),/seven days/);assert.equal(sends,1);
  await query(`UPDATE christmas_contenders_entries SET reminder_sent_at=now()-interval '8 days' WHERE id=$1`,[row.id]);
  await sendContenderReminder(message,pool,options);assert.equal(sends,2);
  await query(`UPDATE christmas_contenders_entries SET reminder_sent_at=now()-interval '8 days' WHERE id=$1`,[row.id]);
  await assert.rejects(sendContenderReminder(message,pool,{...options,fetchImpl:async()=>({ok:false,status:400})}),/declined/);
  assert.equal((await previewContenderReminder(body,pool)).available,true);
  await assert.rejects(sendContenderReminder(message,pool,{...options,fetchImpl:async()=>{throw Error('timeout');}}),/unconfirmed/);
  saved=(await query('SELECT * FROM christmas_contenders_entries WHERE id=$1',[row.id])).rows[0];assert.equal(saved.reminder_state,'unknown');assert.equal(saved.reminder_count,2);
  await assert.rejects(sendContenderReminder(message,pool,options),/unconfirmed/);assert.equal(sends,2);
 }finally{await db.close();}
});
