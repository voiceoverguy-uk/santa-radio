import { eveApplied } from './eve-checkout.js';
import { NEW_KIDS_AMOUNT, ORIGINAL_KIDS_AMOUNT } from '../src/lib/kidsMessagePricing.js';
import Stripe from 'stripe';
import { liveStudioConfig } from './studio-live-config.js';

// Boolean-only shape diagnostics. Never returns characters, lengths or prefixes
// beyond the two supported key families.
export function stripeCredentialShape(value) {
  const key = typeof value === 'string' ? value : '';
  const body = key.replace(/^(sk|rk)_live_/, '');
  return {
    present: key.length > 0,
    supportedFamily: /^(sk|rk)_live_/.test(key),
    testMode: /^(sk|rk|pk)_test_/.test(key),
    publishableKey: /^pk_/.test(key),
    surroundingWhitespace: key !== key.trim(),
    internalWhitespace: /\s/.test(key.trim()),
    quotes: /["'`]/.test(key),
    unsupportedCharacters: /[^A-Za-z0-9]/.test(body),
    accepted: /^(sk|rk)_live_[A-Za-z0-9]+$/.test(key),
  };
}

export async function liveStripeClient(config = liveStudioConfig(), env = process.env,
  createClient = (key, options) => new Stripe(key, options)) {
  if (!/^(sk|rk)_live_[A-Za-z0-9]+$/.test(env.STRIPE_LIVE_SECRET_KEY || '')) throw new Error('STUDIO_LIVE_STRIPE_CREDENTIAL_REQUIRED');
  const stripe = createClient(env.STRIPE_LIVE_SECRET_KEY, { apiVersion: '2020-08-27', timeout: 12000, maxNetworkRetries: 1 });
  const [balance, account] = await Promise.all([
    stripeStage('balance', () => stripe.balance.retrieve()),
    stripeStage('account', () => stripe.accounts.retrieve()),
  ]);
  if (balance.livemode !== true) throw new Error('STUDIO_LIVE_KEY_NOT_LIVE');
  if (account.id !== config.accountId) throw new Error('STUDIO_LIVE_ACCOUNT_MISMATCH');
  if (account.charges_enabled !== true) throw new Error('STUDIO_LIVE_CHARGES_DISABLED');
  return stripe;
}

// Labels which Stripe call failed without changing the original error.
export async function stripeStage(stage, work) {
  try { return await work(); } catch (error) {
    if (error && typeof error === 'object') error.studioStage ??= stage;
    throw error;
  }
}

export const DECEMBER_KIDS_PRICE_ID = 'price_1Un4rq8OzIo5fGDT8X05hXZM';
export const DECEMBER_PINNED_MARKER = 'dec-2026-pinned';

const id = value => typeof value === 'string' ? value : value?.id;
export async function verifyLiveOffer(stripe, config, amount = ORIGINAL_KIDS_AMOUNT) {
  if (amount !== ORIGINAL_KIDS_AMOUNT && amount !== NEW_KIDS_AMOUNT) throw new Error('STUDIO_LIVE_PRICE_NOT_VERIFIED');
  const priceId = amount === NEW_KIDS_AMOUNT ? DECEMBER_KIDS_PRICE_ID : config.priceId;
  const price = await stripeStage('price', () => stripe.prices.retrieve(priceId, { expand: ['product'] }));
  const product = price.product;
  if (price.id !== priceId || price.livemode !== true || price.active !== true
    || price.type !== 'one_time' || price.recurring || price.currency !== 'gbp'
    // Recent Stripe SDKs decode decimal fields as Decimal objects. Compare
    // their exact string representation, never rounded floating-point values.
    || price.unit_amount !== amount || price.unit_amount_decimal !== undefined && String(price.unit_amount_decimal) !== String(amount)
    || id(product) !== config.productId || product?.livemode !== true || product?.active !== true) {
    throw new Error('STUDIO_LIVE_PRICE_NOT_VERIFIED');
  }
  return price;
}

// Prefixes are syntactic checks only; mode is proven on every expanded object.
export function verifiedLiveSession(session, config) {
  const lines = session?.line_items, line = lines?.data?.[0], price = line?.price;
  const payment = session?.payment_intent, product = price?.product;
  // This object is retrieved privately from the configured Stripe account by
  // the return/webhook handlers, never accepted from a browser. Stripe owns
  // promotion eligibility and rounding. Validate exact integer-pence totals
  // instead of recomputing percentages or trusting a client-supplied discount.
  const marker = session?.metadata?.kids_price;
  const pinned = marker === DECEMBER_PINNED_MARKER;
  const inline = marker === 'dec-2026';
  const decemberPrice = pinned || inline;
  const amount = decemberPrice ? NEW_KIDS_AMOUNT : ORIGINAL_KIDS_AMOUNT;
  // Older deployments' initiated sessions still reconcile under their original checks.
  const matchesPrice = pinned ? price?.id === DECEMBER_KIDS_PRICE_ID : inline
    ? /^price_[a-zA-Z0-9]+$/.test(price?.id ?? '') && price.id !== config.priceId
    : price?.id === config.priceId;
  const discount = session?.total_details?.amount_discount;
  const total = session?.amount_total;
  const amountsValid = Number.isSafeInteger(discount) && discount >= 0 && discount < amount
    && Number.isSafeInteger(total) && total === amount - discount
    && (discount === 0 || (session.allow_promotion_codes === true || eveApplied(session)) && line?.amount_discount === discount);
  return !!(session?.livemode === true && session.mode === 'payment' && session.status === 'complete'
    && session.payment_status === 'paid' && amountsValid && session.amount_subtotal === amount
    && session.currency === 'gbp' && session.metadata?.offer === config.offer
    && /^[a-f0-9]{64}$/.test(session.metadata?.access_claim_sha256 || '')
    && lines?.has_more === false && lines.data.length === 1 && line?.quantity === 1
    && line.amount_total === total && line.amount_subtotal === amount
    && session.total_details.amount_shipping === 0
    && session.total_details.amount_tax === 0
    && matchesPrice && price?.livemode === true && price.unit_amount === amount
    && price.currency === 'gbp' && price.type === 'one_time' && !price.recurring
    && id(product) === config.productId && product?.livemode === true
    && payment?.id && payment.livemode === true && payment.status === 'succeeded'
    && payment.amount === total && payment.amount_received === total && payment.currency === 'gbp'
    && payment.amount_capturable === 0);
}
