import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ukDate, issueDiscount, discountDashboard, currentDiscount } from '../server/studio-discounts.js';
import { discountPrice } from '../src/lib/studioDiscounts.js';

test('UK wall times handle BST and reject clock-change ambiguity',()=>{
  assert.equal(ukDate('2027-11-25T09:00').toISOString(),'2027-11-25T09:00:00.000Z');
  assert.equal(ukDate('2027-07-25T09:00').toISOString(),'2027-07-25T08:00:00.000Z');
  for (const value of ['2027-10-31T01:30','2027-03-28T01:30','2027-02-30T11:00','']) assert.equal(ukDate(value),null);
  assert.equal(discountPrice(50),'£2.50');
  assert.equal(discountPrice(10),'£4.50');
});

test('issue a product-limited, all-customer discount once, never adopt unrelated codes',async()=>{
  const row={id:'bf-2027',title:'Black Friday',code:'HALFPRICE',percent:50,ends:'2027-11-30T00:00Z'};
  let promo, count=0;
  const stripe={coupons:{create:async params=>{
    assert.equal(params.percent_off,50);
    assert.deepEqual(params.applies_to.products,['kids','dad']);
    assert.equal(params.redeem_by,Date.parse(row.ends)/1000);
    count++;
    return {id:'coupon'};
  }},promotionCodes:{
    list:async()=>({data:promo?[promo]:[]}),
    create:async params=>promo={...params,active:true,id:'promo'},
  }};
  for(let i=0;i<2;i++) assert.equal(await issueDiscount(stripe,row,['kids','dad']),'promo');
  assert.equal(count,1);
  assert.equal(promo.restrictions.first_time_transaction,false);
  assert.equal(promo.expires_at,Date.parse(row.ends)/1000);
  promo.metadata={};
  await assert.rejects(issueDiscount(stripe,row,[]),/conflict/);
});

test('scheduled codes are private and cannot be advertised before activation',async()=>{
  const row={starts:new Date(Date.now()+60000),code:'PRIVATE',promotion:null};
  const db={query:async()=>({rows:[row]})};
  assert.equal((await currentDiscount(db)).code,undefined);
  row.starts=new Date(Date.now()-1);
  assert.equal((await currentDiscount(db)).active,false);
});

test('refuse invalid percentages and past start dates before contacting Stripe',async()=>{
  const res={status:n=>{assert.equal(n,400);return res},json:data=>data};
  for(const percent of [0,91,10]){
    const body={action:'schedule',title:'Test',code:'SALE',percent,starts:'2020-01-01T00:00',ends:'2020-01-02T00:00'};
    assert.ok((await discountDashboard({method:'PATCH',body},res,{})).error);
  }
});
