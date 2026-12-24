import { randomUUID } from 'node:crypto';
import { databasePool } from './name-request-store.js';
import { liveStudioConfig, LIVE_STUDIO_PRODUCT } from './studio-live-config.js';
import { liveStudioConfig as dadConfig } from './dad-live-config.js';
import { liveStripeClient } from './studio-live-stripe.js';
import { transaction } from './studio-live-store.js';

const london = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/London', dateStyle:'short', timeStyle:'short', hourCycle:'h23',
});
// Reject both missing and repeated wall-clock times at UK clock changes.
export function ukDate(input) {
  if (typeof input !== 'string' || !/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(input)) return null;
  const utc = Date.parse(input + ':00Z');
  if (!Number.isFinite(utc)) return null;
  const matches = [new Date(utc), new Date(utc - 3600000)]
    .filter(date => london.format(date) === input.replace('T',' '));
  return matches.length === 1 ? matches[0] : null;
}

export async function discountDashboard(req, res, db = databasePool(), getStripe = () => liveStripeClient(liveStudioConfig())) {
  const reject = error => res.status(400).json({error});
  if (req.method === 'PATCH') {
    const { action, id, percent, starts, ends } = req.body || {};
    if (action === 'cancel') {
      const result = await db.query('UPDATE santa_studio_discounts SET cancelled=true WHERE id=$1 AND NOT cancelled AND starts>now() AND promotion IS NULL RETURNING id',[id]);
      if (!result.rows.length) return reject('Only upcoming offers can be cancelled. Refresh the schedule.');
    } else if (action === 'schedule') {
      const title = String(req.body.title || '').trim();
      const code = String(req.body.code || '').trim().toUpperCase();
      const start = ukDate(starts), end = ukDate(ends);
      if (!title || title.length > 40 || !/^[A-Z0-9]{3,30}$/.test(code)) return reject('Enter a title and a code of 3–30 letters or numbers.');
      if (!Number.isInteger(percent) || percent < 1 || percent > 90) return reject('Choose a whole percentage between 1 and 90.');
      if (!start || !end || start <= Date.now() || end <= start) return reject('Choose future UK times in order, avoiding the hour when clocks change.');
      const stripe = await getStripe();
      const existing = await stripe.promotionCodes.list({code,active:true,limit:1});
      if (existing.data.length) return reject('This code is already active in Stripe. Choose another code.');
      try {
        await db.query('INSERT INTO santa_studio_discounts (id,title,code,percent,starts,ends) VALUES ($1,$2,$3,$4,$5,$6)',
          [randomUUID(),title,code,percent,start,end]);
      } catch (error) {
        if (error.code === '23P01') return reject('Those dates overlap another Studio offer.');
        throw error;
      }
    } else return reject('Unknown schedule action.');
  } else if (req.method !== 'GET') return res.status(405).end();
  const {rows} = await db.query(`SELECT id,title,code,percent,starts,ends,
    CASE WHEN cancelled THEN 'Cancelled' WHEN ends<=now() THEN 'Ended'
         WHEN starts>now() THEN 'Scheduled' WHEN promotion IS NOT NULL THEN 'Live'
         WHEN failed THEN 'Retrying' ELSE 'Starting' END AS status
    FROM santa_studio_discounts ORDER BY cancelled, ends<=now(), starts`);
  return res.json({offers:rows});
}

export async function issueDiscount(stripe, row, products) {
  const key = 'studio-' + row.id;
  const expiry = Math.floor(new Date(row.ends).getTime()/1000);
  // Retry safely even after Stripe's idempotency retention window.
  const existing = await stripe.promotionCodes.list({code:row.code,active:true,limit:1});
  let promo = existing.data[0];
  if (!promo) {
    const coupon = await stripe.coupons.create({
      name:row.title, percent_off:row.percent, duration:'once',
      applies_to:{products}, redeem_by:expiry,
    }, {idempotencyKey:key+'-coupon'});
    promo = await stripe.promotionCodes.create({
      code:row.code, coupon:coupon.id, expires_at:expiry, metadata:{studio_schedule:row.id},
      restrictions:{first_time_transaction:false},
    }, {idempotencyKey:key+'-promotion'});
  }
  if (!promo.active || promo.metadata?.studio_schedule !== row.id || promo.expires_at !== expiry ||
      promo.code !== row.code || promo.restrictions?.first_time_transaction !== false) throw Error('Stripe code conflict');
  return promo.id;
}

export async function runSchedule(db = databasePool(), issue = async row => {
  const stripe = await liveStripeClient(liveStudioConfig());
  return issueDiscount(stripe,row,[LIVE_STUDIO_PRODUCT,dadConfig().productId]);
}) {
  return transaction(db, async client => {
    const {rows:[row]} = await client.query(`SELECT * FROM santa_studio_discounts
      WHERE NOT cancelled AND promotion IS NULL AND starts<=now() AND ends>now()
      FOR UPDATE SKIP LOCKED`);
    if (!row) return true;
    let promo;
    try { promo = await issue(row); }
    catch (error) {
      console.error('Studio discount activation failed',row.id,error.code);
      await client.query('UPDATE santa_studio_discounts SET failed=true WHERE id=$1',[row.id]);
      return false;
    }
    await client.query('UPDATE santa_studio_discounts SET promotion=$2,failed=false WHERE id=$1',[row.id,promo]);
    return true;
  });
}

export async function currentDiscount(db = databasePool()) {
  const {rows:[row]} = await db.query(`SELECT title,code,percent,starts,ends,promotion FROM santa_studio_discounts
    WHERE NOT cancelled AND ends>now() ORDER BY starts LIMIT 1`);
  const next = row && new Date(row.starts).getTime();
  if (!row || next>Date.now() || !row.promotion) return {active:false,next};
  return {active:true,title:row.title,code:row.code,percent:row.percent,end:new Date(row.ends).getTime()};
}
