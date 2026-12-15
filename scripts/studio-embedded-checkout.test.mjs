import test from 'node:test';
import assert from 'node:assert/strict';
import { DECEMBER_KIDS_PRICE_ID, DECEMBER_PINNED_MARKER, verifiedLiveSession } from '../server/studio-live-stripe.js';
import { KIDS_PRICE_CHANGE } from '../src/lib/kidsMessagePricing.js';
import { startLiveCheckout as startAt } from '../server/studio-live-checkout.js';
import { digest } from '../server/studio-live-store.js';
const startLiveCheckout = options => startAt({ now: () => KIDS_PRICE_CHANGE - 1, ...options });
const claim = 'fixture-claim', hash = digest(claim);
const config = { origin: 'https://www.santaradio.co.uk', offer: 'fixture', priceId: 'price_fixture', productId: 'prod_fixture', publishableKey: 'pk_live_fixture' };
function fixture(existing, spent = false) {
  const calls = [];
  const pool = {connect:async()=>({release(){},query:async(sql,args)=>{
    calls.push({sql,args});
    if(sql.includes('cardinality(a.operations)=2')) return {rows:spent ? [{checkout_session_id:existing.id}] : []};
    if(sql.includes('SELECT enabled')) return {rows:[{enabled:true}]};
    if(sql.includes('SELECT checkout_session_id')) return {rows:[{checkout_session_id:existing?.id,generation:0}]};
    return {rows:[]};
  }})};
  const stripe = {prices:{retrieve:async()=>({id:config.priceId,livemode:true,active:true,type:'one_time',currency:'gbp',unit_amount:650,
    product:{id:config.productId,livemode:true,active:true}})},checkout:{sessions:{retrieve:async()=>existing,create:async(params,options)=>{
      calls.push({params,options});return {id:'cs_live_fixture',livemode:true,metadata:params.metadata,ui_mode:params.ui_mode,client_secret:'cs_live_fixture_secret_fixture',url:params.ui_mode?null:'https://checkout.stripe.com/c/pay/fixture'};
    }}}};
  return {pool,stripe,calls};
}
test('embedded checkout pins the offer, uses secure return and never creates hosted redirect URLs',async()=>{
 const {pool,stripe,calls}=fixture();
 const result=await startLiveCheckout({claim,config,pool,stripe});
 assert.deepEqual(result,{sessionId:'cs_live_fixture',clientSecret:'cs_live_fixture_secret_fixture',amount:650});
 const {params,options}=calls.find(c=>c.params);
 assert.equal(params.ui_mode,'embedded');
 assert.equal(params.return_url,`${config.origin}/bespoke-personalised-message-from-santa?checkout=return`);
 assert.equal(params.success_url,undefined); assert.equal(params.cancel_url,undefined);
 assert.equal(params.allow_promotion_codes,true);
 assert.equal(params.custom_fields[0].key,'purchaser_first_name');
 assert.equal(params.custom_fields[0].optional,false);
 assert.equal(params.custom_fields[0].text.maximum_length,80);
 assert.deepEqual(params.line_items,[{price:config.priceId,quantity:1}]);
 assert.equal(params.metadata.access_claim_sha256,hash);
 assert.equal(options.idempotencyKey,`studio-live:${hash}:0`);
});
test('refresh reuses an open embedded checkout without making another session',async()=>{
 const existing={id:'cs_live_existing',status:'open',livemode:true,metadata:{offer:config.offer,access_claim_sha256:hash},ui_mode:'embedded',client_secret:'cs_live_existing_secret_fixture'};
 const {pool,stripe,calls}=fixture(existing);
 const result=await startLiveCheckout({claim,config,pool,stripe});
 assert.equal(result.clientSecret,existing.client_secret);assert(!calls.some(c=>c.params));
});
test('completed checkout returns to server verification rather than collecting payment again',async()=>{
 const {pool,stripe,calls}=fixture({id:'cs_live_existing',status:'complete',livemode:true,metadata:{offer:config.offer,access_claim_sha256:hash}});
 assert.deepEqual(await startLiveCheckout({claim,config,pool,stripe}),{sessionId:'cs_live_existing',pending:true});
 assert(!calls.some(c=>c.params));
});
test('existing hosted checkout is resumed without expiring an in-flight payment',async()=>{
 const {pool,stripe,calls}=fixture({id:'cs_live_existing',status:'open',livemode:true,metadata:{offer:config.offer,access_claim_sha256:hash},url:'https://checkout.stripe.com/c/pay/existing'});
 assert.equal((await startLiveCheckout({claim,config,pool,stripe})).url,'https://checkout.stripe.com/c/pay/existing');
 assert(!calls.some(c=>c.params));
});
test('without a publishable key new checkout remains hosted',async()=>{
 const {pool,stripe,calls}=fixture();
 const result=await startLiveCheckout({claim,config:{...config,publishableKey:null},pool,stripe});
 assert(result.url.startsWith('https://checkout.stripe.com/'));
 const {params}=calls.find(c=>c.params);assert.equal(params.ui_mode,undefined);assert(params.success_url);assert(params.cancel_url);
});

test('fast preparation sets a claim but cannot bypass payment readiness',async()=>{
 const {createLiveCheckoutHandler}=await import('../server/studio-live-checkout.js');
 const {createServer}=await import('node:http');
 let origin, stripeCalls=0,readyCalls=0,startCalls=0;
 const app=createLiveCheckoutHandler({getConfig:()=>({...config,origin,secret:'fixture-only-secret'.repeat(3)}),
  getPool:()=>({}),consume:async()=>true,getStripe:async()=>{stripeCalls++;return {};},
  readiness:async()=>{readyCalls++;throw Error('FIXTURE_NOT_READY');},start:async()=>{startCalls++;}});
 const server=createServer(app);await new Promise(r=>server.listen(0,'127.0.0.1',r));origin=`http://127.0.0.1:${server.address().port}`;
 try {
  const prep=await fetch(`${origin}/?prepare=1`);const body=await prep.json();
  assert.equal(prep.status,200);assert.equal(body.configured,true);assert.equal(body.available,undefined);
  assert.equal(stripeCalls,0);assert.equal(readyCalls,0);assert.match(prep.headers.get('cache-control'),/no-store/);
  const cookie=prep.headers.get('set-cookie').split(';')[0];assert(cookie.startsWith('__Host-santa-studio-claim='));
  const post=await fetch(origin,{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:'{}'});
  assert.equal(post.status,503);assert.equal(readyCalls,1);assert.equal(startCalls,0);
 } finally {server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('a verified exhausted purchase starts a new session with a fresh idempotency generation', async () => {
 const existing={id:'cs_live_existing',status:'complete',livemode:true,metadata:{offer:config.offer,access_claim_sha256:hash}};
 const {pool,stripe,calls}=fixture(existing,true);
 const result=await startLiveCheckout({claim,config,pool,stripe});
 assert.equal(result.sessionId,'cs_live_fixture');
 assert.equal(calls.find(c=>c.params).options.idempotencyKey,`studio-live:${hash}:1`);
 const check=calls.find(c=>c.sql?.includes('cardinality(a.operations)=2'));
 assert.deepEqual(check.args,[existing.id,digest(`studio-purchase:${existing.id}`),hash]);
});

test('at midnight new checkout uses the real £5 price, with promo entry retained', async () => {
 const {pool,stripe,calls}=fixture();
 stripe.prices.retrieve=async id=>{
  assert.equal(id,DECEMBER_KIDS_PRICE_ID);
  return {id,livemode:true,active:true,type:'one_time',currency:'gbp',unit_amount:500,
   product:{id:config.productId,livemode:true,active:true}};
 };
 const result=await startAt({claim,config,pool,stripe,now:()=>KIDS_PRICE_CHANGE});
 assert.equal(result.amount,500);
 const {params,options}=calls.find(c=>c.params);
 assert.deepEqual(params.line_items,[{price:DECEMBER_KIDS_PRICE_ID,quantity:1}]);
 assert.equal(params.metadata.kids_price,DECEMBER_PINNED_MARKER);
 assert.equal(params.allow_promotion_codes,true);
 assert.match(options.idempotencyKey,/:500-pinned$/);
});
test('paid returns accept the old offer and exact new offer, even with Stripe discounts', () => {
 for (const [marker,id,amount] of [[null,'price_fixture',650],['dec-2026','price_inline5',500],[DECEMBER_PINNED_MARKER,DECEMBER_KIDS_PRICE_ID,500]]) {
  for(const discount of [0,amount/2]) {
   const total=amount-discount;
   const session={livemode:true,mode:'payment',status:'complete',payment_status:'paid',currency:'gbp',amount_total:total,
    amount_subtotal:amount,allow_promotion_codes:true,metadata:{offer:config.offer,access_claim_sha256:hash,kids_price:marker},
    total_details:{amount_discount:discount,amount_shipping:0,amount_tax:0},
    line_items:{has_more:false,data:[{quantity:1,amount_total:total,amount_subtotal:amount,amount_discount:discount,
     price:{id,livemode:true,unit_amount:amount,currency:'gbp',type:'one_time',product:{id:config.productId,livemode:true,active:true}}}]},
    payment_intent:{id:'pi_fixture',livemode:true,status:'succeeded',amount:total,amount_received:total,currency:'gbp',amount_capturable:0}};
   assert.equal(verifiedLiveSession(session,config),true);
   if(marker===DECEMBER_PINNED_MARKER){
    session.line_items.data[0].price.id='price_wrong';
    assert.equal(verifiedLiveSession(session,config),false);
   }
  }
 }
});
