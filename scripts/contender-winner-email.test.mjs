import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {COMPETITION} from '../src/lib/contenders.js';
import {resultsPlayable} from '../src/lib/contenderPlayback.js';
import {previewWinners,sendWinner} from '../server/contender-winner-email.js';
import {winnerRecords} from '../server/contender-winners.js';

test('only marked winners have playback in August',()=>{
  assert.equal(resultsPlayable({winner:true,total:0},Date.parse('2027-08-01')),true);
  assert.equal(resultsPlayable({winner:false,total:333},Date.parse('2027-08-01')),false);
  assert.equal(resultsPlayable({total:20},Date.parse('2027-08-01')),false);
});

test('winner emails require a fresh preview, one approved recipient, and an exclusive claim',
  {skip:!process.env.PGLITE_TEST_MODULE},async t=>{
  const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(await readFile(new URL('../database/contender-winners.sql',import.meta.url),'utf8'));
  await db.exec(`CREATE TABLE christmas_contenders_settings(competition text,settings jsonb); CREATE TABLE christmas_contenders_entries(competition text,id text,mode text,approved boolean,contact_email text);
    INSERT INTO christmas_contenders_entries VALUES
      ('${COMPETITION}','one','live',true,'one@example.org'),
      ('${COMPETITION}','two','live',true,'two@example.org'),
      ('${COMPETITION}','three','live',true,'');
    INSERT INTO christmas_contenders_winners(competition,entry_id,artist,title,confirmed_votes)
      VALUES ('${COMPETITION}','one','A & B','<Christmas>',2),
        ('${COMPETITION}','two','C','New Song',20),
        ('${COMPETITION}','three','D','No email',1);`);
  const preview=async id=>(await previewWinners(db)).recipients.find(r=>r.id===id);
  let calls=0;
  const options={apiKey:'mock',fetchImpl:async(_,req)=>{
    calls++;
    const message=JSON.parse(req.body);
    assert.deepEqual(message.to,[{email:'one@example.org'}]);
    assert.ok(message.htmlContent.includes('&lt;Christmas&gt;'));
    assert.ok(message.textContent.includes('Hi A & B,'));
    return {ok:true,json:async()=>({messageId:'test'})};
  }};
  const one={...await preview('one'),confirmed:true};
  await assert.rejects(sendWinner({...one,confirmed:false},db,options));
  await assert.rejects(sendWinner({...one,previewKey:'changed'},db,options));
  await assert.rejects(sendWinner({...await preview('three'),confirmed:true},db,options));
  assert.equal(calls,0);
  const sends=await Promise.allSettled([sendWinner(one,db,options),sendWinner(one,db,options)]);
  assert.equal(sends.filter(s=>s.value?.state==='sent').length,1);
  assert.equal(calls,1);
  assert.ok((await winnerRecords(db)).winners.find(w=>w.id==='one').emailSentAt);
  assert.equal((await preview('one')).reason,'Already sent');
  const two={...await preview('two'),confirmed:true};
  await db.exec("UPDATE christmas_contenders_winners SET withdrawn_at=now() WHERE entry_id='two'");
  await assert.rejects(sendWinner(two,db,options));
  await db.exec("UPDATE christmas_contenders_winners SET withdrawn_at=NULL WHERE entry_id='two'");
  assert.equal((await sendWinner(two,db,{apiKey:'mock',fetchImpl:async()=>({ok:false,status:400})})).state,'failed');
  assert.equal((await sendWinner(two,db,{apiKey:'mock',fetchImpl:async()=>{throw Error('timeout')}})).state,'unknown');
  await assert.rejects(sendWinner(two,db,options));
  assert.equal(calls,1);
});
