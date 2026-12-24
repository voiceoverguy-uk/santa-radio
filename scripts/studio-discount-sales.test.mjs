import test from 'node:test';
import assert from 'node:assert/strict';
import { discountSales } from '../server/studio-discount-sales.js';
import { LIVE_STUDIO_OFFER } from '../server/studio-live-config.js';
import { DAD_OFFER } from '../server/dad-live-config.js';

test('paid Studio sessions split by product, actual total, campaign and reused code', async()=>{
  const kids={livemode:true,status:'complete',payment_status:'paid',currency:'gbp',amount_total:450,
    metadata:{offer:LIVE_STUDIO_OFFER},total_details:{amount_discount:50},discounts:[{promotion_code:'current'}]};
  const dad={...kids,metadata:{offer:DAD_OFFER},discounts:undefined,total_details:{amount_discount:50,
    breakdown:{discounts:[{discount:{promotion_code:'current'}}]}}};
  const stripe={promotionCodes:{list:()=>[{id:'old',code:'NICELIST10'}]},checkout:{sessions:{list:()=>[
    kids,kids,dad,{...kids,amount_total:585,discounts:[{promotion_code:'old'}]},
    {...kids,status:'open'},{...kids,payment_status:'unpaid'},{...kids,livemode:false},
    {...kids,metadata:{}},{...kids,total_details:{amount_discount:0}},{...kids,discounts:[]},
  ]}}};
  const report=await discountSales(stripe,[{id:'eve',promotion:'current'},{id:'next',promotion:null}]);
  assert.deepEqual(report.byOffer.eve,{kids:{uses:2,pence:900},dad:{uses:1,pence:450}});
  assert.equal(report.byOffer.next.kids.uses,0);
  assert.deepEqual(report.history,[{code:'NICELIST10',kids:{uses:1,pence:585},dad:{uses:0,pence:0}}]);
});
