import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,layoutAt,validSchedule} from '../src/lib/homeMessage.js';
import {homeMessage} from '../server/home-message.js';

test('UK annual homepage schedule and overrides',()=>{
  for(const year of [2026,2027]){
    for(const [time,expected] of Object.entries({
      '15T23:59':'free','16T00:00':'paid','18T23:59':'paid','19T00:00':'focus',
      '25T20:59':'focus','25T21:00':'free','26T00:00':'free'
    })){
      const now=Date.parse(year+'-12-'+time+'Z');
      assert.equal(layoutAt(defaults,now),expected);
      for(const mode of ['paid','focus','free'])assert.equal(layoutAt({...defaults,mode},now),mode);
    }
  }
  const summer={...defaults,paid:'06-01T00:00',focus:'06-02T00:00',end:'06-03T00:00'};
  assert.equal(layoutAt(summer,Date.parse('2026-06-01T23:00Z')),'focus');
  for(const invalid of [{mode:'bad'},{paid:'02-30T00:00'},{focus:'12-27T00:00'},{end:'12-25T25:00'}])
    assert.equal(validSchedule({...defaults,...invalid}),false);
});
test('dashboard persistence and stale edits', {skip:!process.env.PGLITE_TEST_MODULE},async()=>{
  const {PGlite}=await import(process.env.PGLITE_TEST_MODULE);
  const {readFile}=await import('node:fs/promises');
  const sql=await readFile('database/message-statistics.sql','utf8');
  const db=new PGlite();
  const res={status(n){this.code=n;return this},json(data){return data}};
  const get=()=>homeMessage({method:'GET'},res,db);
  try{
    await db.exec(sql);
    const first=await get();
    assert.equal(first.mode,'auto');
    const patch={method:'PATCH',body:{...first,mode:'free',paid:'12-15T11:00'}};
    await homeMessage(patch,res,db);
    await db.exec(sql);
    assert.equal((await get()).paid,'12-15T11:00');
    assert.equal((await get()).mode,'free');
    await homeMessage(patch,res,db);
    assert.equal(res.code,409);
    await homeMessage({method:'PATCH',body:{...await get(),mode:'auto'}},res,db);
    assert.equal((await get()).mode,'auto');
  }finally{await db.close()}
});
