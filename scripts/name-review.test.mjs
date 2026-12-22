import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { obviousJunk, filteredRequest } from '../src/lib/requestReview.js';
import { createNameRequestHandler } from '../server/name-requests.js';
import { listNameRequests } from '../server/name-request-store.js';

test('only clear junk is refused and existing paid rows stay visible', async () => {
  const handler = createNameRequestHandler({ now: () => new Date('2026-12-22T12:00Z'),
    limit: async () => {}, save: assert.fail });
  for (const name of ['Instagram','Face Book','tik-tok','YouTube','GOOGLE','aaaaaa','qwerty']) {
    const res = {set(){},status(code){ this.code=code; return this; }, json(body){ this.body=body; }};
    await handler({method:'POST',headers:{},body:{name}},res);
    assert.equal(res.code,400);
    assert.match(res.body.error,/first name/);
    assert.ok(filteredRequest({name,requestSource:'free'}));
    for(const requestSource of ['paid','both']) assert.ok(!filteredRequest({name,requestSource}));
  }
  for (const name of ['Logan and Jasmine','Émile','D’Arcy','Meta','X','Alfie-Lee','李','Googleton'])
    assert.ok(!obviousJunk(name));
});

test('rapid requests are flagged without leaking identities or changing history', {skip:!process.env.PGLITE_TEST_MODULE}, async t => {
  const {PGlite} = await import(process.env.PGLITE_TEST_MODULE);
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(await readFile(new URL('../database/santa-name-requests.sql',import.meta.url),'utf8'));
  const pool={query:(sql,args)=>args ? db.query(sql,args) : db.exec(sql)};
  for (const [i,key] of ['one','two','three','four','five','six'].entries()) {
    await db.query('INSERT INTO santa_name_requests(request_key,name,first_requested_at,last_requested_at) VALUES ($1,$1,now(),now())',[key]);
    await db.query("INSERT INTO santa_name_request_notifications(request_key,recipient_key,source,created_at) VALUES ($1,$2,'free',$3)",[key,i===4?'other':'private-id',new Date(1800000000000+(i===5?120000:i*5000))]);
  }
  const {requests}=await listNameRequests(1,'','outstanding',false,pool);
  assert.deepEqual(requests.filter(r=>r.rapidBatch).map(r=>r.name).sort(),['four','one','three','two']);
  assert.ok(!JSON.stringify(requests).includes('private-id'));
  assert.equal((await listNameRequests(1,'one','outstanding',false,pool)).requests[0].rapidBatch,true);
  assert.equal((await listNameRequests(1,'','completed',false,pool)).total,0);
});
