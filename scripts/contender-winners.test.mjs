import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {manageContenders} from '../server/contender-management.js';
import {competitionState} from '../server/contenders-store.js';
import {COMPETITION} from '../src/lib/contenders.js';

test('winner records are manual, reversible and scoped by season', {skip:!process.env.PGLITE_TEST_MODULE},async t=>{
  t.mock.method(Date,'now',()=>Date.parse('2027-08-01'));
  const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);
  const db=new PGlite();
  t.after(()=>db.close());
  const schema=await readFile(new URL('../database/contender-winners.sql',import.meta.url),'utf8');
  await db.exec(schema);
  await db.exec(schema);
  await db.exec(`
    CREATE TABLE christmas_contenders_entries(competition text,id text,artist text,title text,mode text,approved boolean,audio text,artwork text,social_url text);
    CREATE TABLE christmas_contenders_ballots(competition text,entry_id text,mode text,state text);
    CREATE TABLE christmas_contenders_settings(competition text,settings jsonb);
    CREATE TABLE christmas_contenders_notifications(ballot_id text);
    INSERT INTO christmas_contenders_settings VALUES ('${COMPETITION}','{"availability":"closed","closesAt":"2026-12-15T23:59:00Z"}');
    INSERT INTO christmas_contenders_entries VALUES
      ('${COMPETITION}','a','Artist','Song','live',true),
      ('${COMPETITION}','b','Artist','Song','live',true),
      ('${COMPETITION}','test','Demo','Song','demo',true),
      ('${COMPETITION}','hidden','Private','Song','live',false);
    INSERT INTO christmas_contenders_ballots VALUES
      ('${COMPETITION}','a','live','confirmed'), ('${COMPETITION}','a','live','pending');
    INSERT INTO christmas_contenders_winners(competition,entry_id,artist,title,confirmed_votes)
      VALUES ('christmas-contenders-2025','a','Earlier','Song',40);
  `);
  await db.exec("UPDATE christmas_contenders_entries SET audio='/contenders/test.mp3'");
  const save=(winner,id='a',competition=COMPETITION)=>manageContenders({action:'set-winner',competition,id,winner},db);
  const publicEntry=async()=> (await competitionState(db)).entries.find(e=>e.id==='a');
  assert.equal((await publicEntry()).winner,false);
  assert.equal((await publicEntry()).audio,null);
  await assert.rejects(save('true'));
  await assert.rejects(save(true,'test'));
  await assert.rejects(save(true,'hidden'));
  await assert.rejects(save(true,'a','christmas-contenders-2025'));
  const first=await save(true);
  assert.equal(first.winners.length,2);
  assert.equal(first.winners[0].votes,1);
  assert.deepEqual(await save(true),first);
  const entry=await publicEntry();
  assert.equal(entry.winner,true);
  assert.equal(entry.audio,'/contenders/test.mp3');
  assert.equal(entry.total,1);
  assert.ok(!('selectedAt' in entry));
  await save(true,'b');
  await save(false);
  assert.equal((await publicEntry()).winner,false);
  assert.equal((await publicEntry()).audio,null);
  assert.equal((await publicEntry()).total,1);
  await db.exec('DELETE FROM christmas_contenders_entries');
  const history=await manageContenders({action:'winner-records'},db);
  assert.deepEqual(history.winners.map(r=>r.artist),['Artist','Earlier']);
});
