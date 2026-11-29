import test from 'node:test';
import assert from 'node:assert/strict';
import {ensureTreeBrevoList} from './setup-tree-brevo.mjs';
const account={email:'santa@santaradio.co.uk',organization_id:'6831e32b06b5622c3d0624c9'};
function pool(settings={}){const queries=[];return {queries,connect:async()=>({query:async(sql,args)=>{queries.push({sql,args});return {rows:sql.startsWith('SELECT')?[{settings}]:[]};},release(){}})};}
test('creates one empty list and saves its ID, with no email or contact writes',async()=>{
 const calls=[],db=pool();const id=await ensureTreeBrevoList({key:'test',pool:db,fetcher:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.endsWith('/account')?account:options.method==='POST'?{id:25}:{count:0,lists:[]}};}});
 assert.equal(id,25);const writes=calls.filter(c=>c.options.method==='POST');assert.equal(writes.length,1);assert.equal(writes[0].url,'https://api.brevo.com/v3/contacts/lists');assert.deepEqual(JSON.parse(writes[0].options.body),{name:'Tree-mendous Effort!',folderId:1});assert.equal(db.queries.find(q=>q.sql.startsWith('UPDATE')).args[1],25);
});
test('reuses the existing named list after a previous interrupted setup',async()=>{
 let writes=0;const id=await ensureTreeBrevoList({key:'test',pool:pool(),fetcher:async(url,options)=>{if(options.method==='POST')writes++;return {ok:true,json:async()=>url.endsWith('/account')?account:{count:1,lists:[{id:25,name:'Tree-mendous Effort!',folderId:1}]}};}});assert.equal(id,25);assert.equal(writes,0);
});
test('refuses a different account before creating anything',async()=>{
 const db=pool();await assert.rejects(ensureTreeBrevoList({key:'test',pool:db,fetcher:async()=>({ok:true,json:async()=>({...account,email:'other@example.com'})})}),/does not match/);assert.equal(db.queries.length,0);
});
