import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareOffer, activateOffer, start, end } from '../server/nice-list.js';
test('retire only the original, restrict the replacement to both Studio products and Christmas Eve GMT', async () => {
  const calls = [];
  const stripe = {
    promotionCodes: {
      retrieve: async id => ({ id, active:true, livemode:true, code:'NICELIST10' }),
      update: async (id, body) => calls.push([id,body]),
      create: async (body, options) => { calls.push([body,options]); return {...body, active:true}; }
    },
    coupons: {create: async body => { calls.push(body); return {...body,valid:true}; }}
  };
  const products = ['kids','dad'];
  assert.equal(new Date(start).toISOString(),'2026-12-24T00:00:00.000Z');
  assert.equal(end-start,86400000);
  await prepareOffer(stripe,products,start-1);
  assert.deepEqual(calls[0],['promo_1UaXl08OzIo5fGDTRfMKRlGN',{active:false}]);
  assert.deepEqual(calls[1].applies_to.products,products);
  assert.equal(calls[1].percent_off,10);
  assert.equal(calls[1].redeem_by,end/1000);
  assert.equal(await activateOffer(stripe,start-1),false);
  assert.equal(calls.length,2);
  assert.equal(await activateOffer(stripe,start),true);
  assert.equal(await activateOffer(stripe,end-1),true);
  assert.deepEqual(calls[2],calls[3]);
  assert.deepEqual(calls[2][0],{code:'NICELIST10',coupon:calls[1].id,expires_at:end/1000,restrictions:{first_time_transaction:false}});
  assert.equal(await activateOffer(stripe,end),false);
  assert.equal(calls.length,4);
});
