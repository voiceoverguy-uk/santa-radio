const start = Date.parse('2026-12-24T00:00:00Z');
const end = Date.parse('2026-12-25T00:00:00Z');

// Never accept a promotion ID, percentage or price from a browser.
export async function evePromotion(client, referred, now) {
  if (!referred || now < start || now >= end) return null;
  const {rows:[row]} = await client.query(`SELECT promotion FROM santa_studio_discounts
    WHERE code='NICELIST10' AND percent=10 AND NOT cancelled AND NOT failed
      AND starts <= now() AND ends > now() AND promotion IS NOT NULL LIMIT 1`);
  return row?.promotion || null;
}

export function checkoutOptions(promotion, now) {
  if (!promotion) return {allow_promotion_codes:true};
  // Stripe requires a minimum 30-minute lifetime for a new session.
  return {discounts:[{promotion_code:promotion}],
    expires_at:end/1000 + (end - now < 1860000 ? 1860 : 0)};
}

export function eveApplied(session) {
  const promo = session?.metadata?.eve_promotion;
  return typeof promo === 'string' && /^promo_[a-zA-Z0-9]+$/.test(promo) &&
    session.currency === 'gbp' && session.amount_subtotal === 500 && session.amount_total === 450 &&
    session.total_details?.amount_discount === 50;
}

export function replaceSession(session, promotion) {
  if (session.status !== 'open') return false;
  if (session.metadata?.eve_promotion) return session.metadata.eve_promotion !== promotion || !eveApplied(session);
  // Preserve an equal or better discount already entered by the customer.
  return !!promotion && !(session.total_details?.amount_discount >= 50);
}

export async function expireOpenSession(stripe, session) {
  try { return await stripe.checkout.sessions.expire(session.id); }
  catch (error) {
    const latest = await stripe.checkout.sessions.retrieve(session.id);
    if (latest.status === 'open') throw error;
    return latest;
  }
}
