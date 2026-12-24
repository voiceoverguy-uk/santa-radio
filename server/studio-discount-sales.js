import { liveStripeClient } from './studio-live-stripe.js';
import { LIVE_STUDIO_OFFER } from './studio-live-config.js';
import { DAD_OFFER } from './dad-live-config.js';
import { databasePool } from './name-request-store.js';

const empty = () => ({ kids:{uses:0,pence:0}, dad:{uses:0,pence:0} });
const id = value => typeof value === 'string' ? value : value?.id;

// Associate sales by promotion ID, not display text. Stripe allows a retired
// code to be reused for another campaign, including a different percentage.
export async function discountSales(stripe, schedules) {
  const campaigns = new Map();
  const history = new Map();
  const byOffer = {};
  for (const row of schedules) {
    byOffer[row.id] = empty();
    if (row.promotion) campaigns.set(row.promotion,byOffer[row.id]);
  }
  const codes = new Map();
  const options = {timeout:8000,maxNetworkRetries:0};
  for await (const promo of stripe.promotionCodes.list({limit:100},options)) {
    codes.set(promo.id,promo.code);
  }
  const sessions = stripe.checkout.sessions.list({
    status:'complete',limit:100,expand:['data.total_details.breakdown'],
  },options);
  for await (const session of sessions) {
    const offer = session.metadata?.offer;
    const group = offer === LIVE_STUDIO_OFFER ? 'kids' : offer === DAD_OFFER ? 'dad' : null;
    if (!group || !session.livemode || session.status !== 'complete' || session.payment_status !== 'paid'
      || session.currency !== 'gbp' || !(session.total_details?.amount_discount > 0)) continue;
    const promo = id(session.discounts?.[0]?.promotion_code)
      || id(session.total_details.breakdown?.discounts?.[0]?.discount?.promotion_code);
    if (!promo) continue; // Direct coupons have no manually entered code.
    if (!Number.isSafeInteger(session.amount_total) || session.amount_total < 0) throw Error('Invalid payment amount');
    let totals = campaigns.get(promo);
    if (!totals) {
      const code = codes.get(promo);
      if (!code) throw Error('Unresolved promotion');
      if (!history.has(code)) history.set(code,{code,...empty()});
      totals = history.get(code);
    }
    totals[group].uses++;
    totals[group].pence += session.amount_total;
  }
  return {byOffer,history:[...history.values()].sort((a,b)=>a.code.localeCompare(b.code))};
}

export async function salesReport() {
  const {rows} = await databasePool().query('SELECT id,promotion FROM santa_studio_discounts');
  return discountSales(await liveStripeClient(),rows);
}
