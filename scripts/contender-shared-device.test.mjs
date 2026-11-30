import test from 'node:test';
import assert from 'node:assert/strict';
import {createContendersHandler} from '../server/christmas-contenders.js';
test('switching voters expires only the browser cookie and never changes ballots or sends mail',async()=>{
 let calls=0;const forbidden=async()=>{calls++;throw Error('Unexpected ballot or email action');};
 const h=createContendersHandler({digest:()=> 'a'.repeat(64),limit:async()=>{},read:forbidden,vote:forbidden,requestCode:forbidden,confirmCode:forbidden});
 const res={statusCode:200,headers:{},set(){return this;},append(k,v){this.headers[k]=v;return this;},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}};
 const req={method:'POST',protocol:'https',headers:{origin:'https://www.santaradio.co.uk',host:'www.santaradio.co.uk','x-forwarded-proto':'https'},query:{},body:{mode:'live',action:'switch-voter'}};
 await h(req,res);assert.equal(res.statusCode,200);assert.deepEqual(res.body,{state:'new-voter'});assert.match(res.headers['Set-Cookie'],/^contenders-live=; Path=\/api\/christmas-contenders; HttpOnly; SameSite=Lax; Max-Age=0; Secure$/);assert.equal(calls,0);
 await h({...req,headers:{...req.headers,origin:'https://untrusted.example'}},res);assert.equal(res.statusCode,403);assert.equal(calls,0);
});
