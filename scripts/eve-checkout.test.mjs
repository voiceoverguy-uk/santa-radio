import test from 'node:test';
import assert from 'node:assert/strict';
import {startLiveCheckout as kids} from '../server/studio-live-checkout.js';
import {startLiveCheckout as dad} from '../server/dad-live-checkout.js';
import {verifiedLiveSession as kidsPaid, DECEMBER_KIDS_PRICE_ID} from '../server/studio-live-stripe.js';
import {verifiedLiveSession as dadPaid} from '../server/dad-live-stripe.js';
import {replaceSession, evePromotion} from '../server/eve-checkout.js';

const eve = Date.parse('2026-12-24T13:00Z');
const midnight = Date.parse('2026-12-25T00:00Z');
const promo = 'promo_test';
for (const [product,checkout,verify] of [['kids',kids,kidsPaid],['dad',dad,dadPaid]]) {
  test(product+' checkout pre-applies the server promotion and validates the paid return',async()=>{
    const config = {offer:product,origin:'https://example.test',priceId:'price_test',productId:'prod_test',publishableKey:'pk_live_test'};
    const price={id:product==='kids'?DECEMBER_KIDS_PRICE_ID:config.priceId,livemode:true,active:true,currency:'gbp',unit_amount:500,
      type:'one_time',product:{id:config.productId,active:true,livemode:true}};
    let created,previous,expired=0;
    const pool={connect:async()=>({release(){},query:async sql=>{
      if(sql.includes('SELECT enabled'))return {rows:[{enabled:true}]};
      if(sql.includes('SELECT checkout_session_id'))return {rows:[{generation:0,checkout_session_id:previous?.id}]};
      if(sql.includes('SELECT promotion'))return {rows:[{promotion:promo}]};
      return {rows:[]};
    }})};
    const stripe={prices:{retrieve:async()=>price},checkout:{sessions:{
      retrieve:async()=>previous,expire:async()=>{expired++;return {...previous,status:'expired'};},
      create:async params=>{
        created=params;
        const discount=params.discounts?50:0;
        return {id:'cs_test',livemode:true,metadata:params.metadata,ui_mode:params.ui_mode,client_secret:'cs_test_secret_test',
          url:'https://checkout.stripe.com/test',currency:'gbp',amount_subtotal:500,amount_total:500-discount,total_details:{amount_discount:discount}};
      }
    }}};
    const options={pool,config,stripe,claim:'fixture',now:()=>eve};
    await checkout(options);
    assert.equal(created.allow_promotion_codes,true);
    previous={id:'cs_previous',metadata:created.metadata,livemode:true,status:'open',total_details:{amount_discount:0}};
    const result=await checkout({...options,referred:true});
    assert.equal(expired,1);
    assert.equal(created.allow_promotion_codes,undefined);
    assert.deepEqual(created.discounts,[{promotion_code:promo}]);
    assert.equal(created.expires_at,midnight/1000);
    if(product==='kids')assert.equal(result.amount,450);
    const paid={...created,livemode:true,status:'complete',payment_status:'paid',currency:'gbp',amount_total:450,amount_subtotal:500,
      total_details:{amount_discount:50,amount_shipping:0,amount_tax:0},
      line_items:{has_more:false,data:[{quantity:1,amount_total:450,amount_subtotal:500,amount_discount:50,price}]},
      payment_intent:{id:'pi_test',livemode:true,status:'succeeded',amount:450,amount_received:450,currency:'gbp',amount_capturable:0}};
    assert.equal(verify(paid,config),true);
    assert.equal(verify({...paid,metadata:{...paid.metadata,eve_promotion:undefined}},config),false);
    assert.equal(verify({...paid,amount_total:449},config),false);
    previous={...paid,id:'cs_discounted',status:'open'};
    assert.equal(replaceSession(previous,promo),false);
    await checkout({...options,referred:true,now:()=>midnight});
    assert.equal(expired,2);
    assert.equal(created.allow_promotion_codes,true);
    assert.equal(created.discounts,undefined);
  });
}
test('inactive promotions and ordinary visits cannot enable the offer',async()=>{
  assert.equal(await evePromotion({query:async()=>({rows:[]})},true,eve),null);
  assert.equal(await evePromotion(null,false,eve),null);
  assert.equal(await evePromotion(null,true,midnight),null);
  assert.equal(replaceSession({status:'open',total_details:{amount_discount:100}},promo),false);
  assert.equal(replaceSession({status:'complete'},promo),false);
});
