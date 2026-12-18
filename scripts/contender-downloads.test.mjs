import test from 'node:test';
import assert from 'node:assert/strict';
import {manageContenders} from '../server/contender-management.js';
import {COMPETITION} from '../src/lib/contenders.js';

test('dashboard downloads use approved media even after voting closes',async()=>{
  const row={audio:'/contenders/sample.mp3',artwork:'/contenders/cover.webp'};
  const pool={query:async(sql,params)=>{
    if(sql.includes('SELECT settings'))return {rows:[]};
    assert.match(sql,/approved/);
    assert.deepEqual(params,[COMPETITION,'sample']);
    return {rows:[row]};
  }};
  const request=kind=>manageContenders({action:'download',id:'sample',kind},pool);
  for(const kind of Object.keys(row))assert.deepEqual(await request(kind),{url:row[kind]});
  await assert.rejects(request('email'),/Choose a song/);
  row.audio='https://example.org/audio.mp3';
  await assert.rejects(request('audio'),/Unsupported media/);
});
