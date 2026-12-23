export const start = Date.parse('2026-12-24T00:00:00Z');
export const end = Date.parse('2026-12-25T00:00:00Z');
const original = 'promo_1UaXl08OzIo5fGDTRfMKRlGN';
const coupon = 'studio-eve-2026';
const code = 'NICELIST10';

export async function prepareOffer(stripe, products, now) {
  if (now >= end) return false;
  const previous = await stripe.promotionCodes.retrieve(original);
  if (previous.code !== code || !previous.livemode) throw Error('Unexpected original code');
  if (previous.active) await stripe.promotionCodes.update(original, { active: false });
  const discount = await stripe.coupons.create({
    id: coupon, name: 'Christmas Eve · Santa Studio', percent_off: 10, duration: 'once',
    applies_to: { products }, redeem_by: end / 1000,
  }, { idempotencyKey: coupon });
  if (discount.id !== coupon || !discount.valid) throw Error('Coupon unavailable');
  return now >= start;
}

export async function activateOffer(stripe, now) {
  if (now < start || now >= end) return false;
  // Studio pins Stripe API 2020-08-27, which uses the top-level coupon field.
  const promo = await stripe.promotionCodes.create({
    code, coupon, expires_at: end / 1000, restrictions: { first_time_transaction: false },
  }, { idempotencyKey: coupon + '-activate' });
  return promo.active && promo.code === code && promo.expires_at === end / 1000;
}
