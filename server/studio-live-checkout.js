import { evePromotion, checkoutOptions, replaceSession, expireOpenSession, eveApplied } from './eve-checkout.js';
import { kidsMessageAmount, NEW_KIDS_AMOUNT, priceLabel } from '../src/lib/kidsMessagePricing.js';
import express from 'express';
import { STUDIO_PATH } from '../src/lib/studioRoute.js';
import { randomBytes } from 'node:crypto';
import { databasePool } from './name-request-store.js';
import { liveStudioConfig, sameLiveOrigin, liveHeaders } from './studio-live-config.js';
import { DECEMBER_PINNED_MARKER, liveStripeClient, verifyLiveOffer } from './studio-live-stripe.js';
import { studioLiveReadiness } from './studio-live-readiness.js';
import { digest, transaction, consumeLiveAttempt } from './studio-live-store.js';
import { LIVE_CHECKOUT_COOKIE, LIVE_PENDING_COOKIE, cookieOptions, liveCheckoutClaim, signLiveClaim } from './studio-live-access.js';

export async function startLiveCheckout(options) {
  return startCheckout(options, false);
}

// Only the approved-owner handler may call this. Public checkout never accepts
// a canary flag, and the owner handler derives one stable claim server-side.
export async function startOwnerCanary(options) {
  return startCheckout(options, true);
}

async function startCheckout({ claim, config, stripe, pool = databasePool(), now = Date.now, referred = false }, ownerCanary) {
  const hash = digest(claim);
  const embedded = !ownerCanary && !!config.publishableKey;
  return transaction(pool, async client => {
    // Serialise creation against the operator's durable emergency switch:
    // after its disabling UPDATE commits, no new checkout can start.
    const sales = await client.query("SELECT enabled FROM public.santa_studio_live_sales_settings WHERE key='public' FOR SHARE");
    if (!ownerCanary && sales.rows[0]?.enabled !== true) throw new Error('STUDIO_LIVE_SALES_DISABLED');
    await client.query('INSERT INTO public.santa_studio_live_attempts(claim_sha256) VALUES($1) ON CONFLICT DO NOTHING', [hash]);
    const { rows: [attempt] } = await client.query(`SELECT checkout_session_id,generation FROM public.santa_studio_live_attempts
      WHERE claim_sha256=$1 FOR UPDATE`, [hash]);
    const amount = kidsMessageAmount(now());
    const useDecemberPrice = amount === NEW_KIDS_AMOUNT;
    const promotion = await evePromotion(client, referred && !ownerCanary, now());
    let session;
    if (attempt.checkout_session_id) {
      session = await stripe.checkout.sessions.retrieve(attempt.checkout_session_id);
      if (session.id !== attempt.checkout_session_id || session.livemode !== true
        || session.metadata?.offer !== config.offer || session.metadata?.access_claim_sha256 !== hash) {
        throw new Error('STUDIO_LIVE_CHECKOUT_MISMATCH');
      }
      if (replaceSession(session, promotion) || (session.status === 'open' && useDecemberPrice && ![DECEMBER_PINNED_MARKER, 'dec-2026'].includes(session.metadata.kids_price))) {
        session = await expireOpenSession(stripe, session);
      }
      if (session.status === 'complete') {
        const spent = await client.query(`SELECT p.checkout_session_id
          FROM public.santa_studio_live_purchases p
          JOIN public.santa_studio_creation_allowances a ON a.access_key=$2
          WHERE p.checkout_session_id=$1 AND p.claim_sha256=$3 AND cardinality(a.operations)=2`,
          [session.id, digest(`studio-purchase:${session.id}`), hash]);
        if (!spent.rows.length) return { sessionId: session.id, pending: true };
      }
      if (!['open', 'expired', 'complete'].includes(session.status)) throw new Error('STUDIO_LIVE_CHECKOUT_STATUS_INVALID');
    }
    if (!session || session.status === 'expired' || session.status === 'complete') {
      const price = await verifyLiveOffer(stripe, config, amount);
      const generation = attempt.generation + (session ? 1 : 0);
      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        ...checkoutOptions(promotion, now()),
        custom_fields: [{ key: 'purchaser_first_name', label: { type: 'custom', custom: 'Your first name (adult purchasing)' }, type: 'text', optional: false, text: { minimum_length: 1, maximum_length: 80 } }],
        line_items: [{ price: price.id, quantity: 1 }],
        ...(embedded ? {
          ui_mode: 'embedded',
          branding_settings: { display_name: 'Santa Radio', background_color: '#ffffff',
            button_color: '#9B111E', font_family: 'inter', border_style: 'rounded' },
          return_url: `${config.origin}${STUDIO_PATH}?checkout=return`,
        } : {
          success_url: `${config.origin}${STUDIO_PATH}?checkout=return`,
          cancel_url: `${config.origin}/?studioCheckout=cancelled#santa-studio-promotion`,
        }),
        metadata: { ...(promotion ? { eve_promotion: promotion } : {}), offer: config.offer, access_claim_sha256: hash, ...(useDecemberPrice ? { kids_price: DECEMBER_PINNED_MARKER } : {}) },
        // Stripe applies eligible promotion codes; the price and quantity stay pinned.
        custom_text: { submit: { message: `${priceLabel(amount)} before any eligible promotion includes two successful message creations, each with personalised gifts for one child. Download your MP3 and gifts before leaving Studio. Your email link preserves remaining allowance, not recordings.` } },
      }, { idempotencyKey: `studio-live:${hash}:${generation}${useDecemberPrice ? ':500-pinned' : ''}${promotion ? ':' + promotion : ''}` });
      if (promotion && !eveApplied(session)) throw new Error('STUDIO_PROMOTION_NOT_APPLIED');
      if (session.livemode !== true || session.metadata?.access_claim_sha256 !== hash
        || session.metadata?.offer !== config.offer) throw new Error('STUDIO_LIVE_CHECKOUT_MISMATCH');
      await client.query(`UPDATE public.santa_studio_live_attempts SET checkout_session_id=$2,generation=$3
        WHERE claim_sha256=$1`, [hash, session.id, generation]);
    }
    if (['embedded', 'embedded_page'].includes(session.ui_mode)) {
      if (!embedded || typeof session.client_secret !== 'string' || !session.client_secret.startsWith(`${session.id}_secret_`)) {
        throw new Error('STUDIO_EMBEDDED_SESSION_INVALID');
      }
      return { sessionId: session.id, clientSecret: session.client_secret, amount: eveApplied(session) ? 450 : amount };
    }
    const url = new URL(session.url);
    if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com' || url.username || url.password) throw new Error('STUDIO_CHECKOUT_URL_INVALID');
    return { sessionId: session.id, url: url.href, amount };
  });
}

export function createLiveCheckoutHandler({
  getConfig = () => liveStudioConfig(process.env, { sales: true }), getStripe = liveStripeClient,
  getPool = databasePool, readiness = studioLiveReadiness, consume = consumeLiveAttempt, start = startLiveCheckout,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    liveHeaders(res);
    if (!['GET', 'POST'].includes(req.method)) return res.set('Allow', 'GET, POST').status(405).end();
    try { req.studioConfig = getConfig(); }
    catch { return res.status(503).json({ available: false, error: 'Purchases are currently unavailable. Voucher access is unchanged.' }); }
    if (req.headers.host !== new URL(req.studioConfig.origin).host || req.headers['sec-fetch-site'] === 'cross-site'
      || req.method === 'POST' && !sameLiveOrigin(req, req.studioConfig)) {
      return res.status(403).json({ available: false, error: 'Start Purchase from the Santa Radio website.' });
    }
    if (req.method === 'POST' && !req.is('application/json')) return res.status(415).json({ error: 'Expected JSON.' });
    next();
  });
  app.use(express.json({ limit: '1kb', strict: true, inflate: false }));
  app.use(async (req, res) => {
    const config = req.studioConfig;
    try {
      const pool = getPool();
      // Readiness requests consume a budget too: do not let public polling
      // fan out unlimited upstream Stripe/probe requests.
      if (!await consume(req, config, req.method === 'GET' ? 'readiness' : 'checkout', pool)) {
        return res.set('Retry-After', '900').status(429).json({ available: false, error: 'Please wait before trying again.' });
      }
      if (req.method === 'POST' && (!req.body || Object.keys(req.body).length)) {
        return res.status(400).json({ error: 'Purchase details are set by the server.' });
      }
      let claim = liveCheckoutClaim(req, config);
      if (req.method === 'POST' && !claim) return res.status(409).json({ error: 'Refresh this page before purchasing.' });
      // Bootstrap only sets the signed browser claim. The POST still performs
      // every readiness check before creating or resuming a payment session.
      if (req.method === 'GET' && req.query.prepare === '1') {
        if (!claim) {
          claim = randomBytes(32).toString('base64url');
          res.cookie(LIVE_CHECKOUT_COOKIE, signLiveClaim(claim, config), cookieOptions);
        }
        return res.json({ configured: true, mode: 'live', amount: kidsMessageAmount(), currency: 'gbp',
          checkoutMode: config.publishableKey ? 'embedded' : 'hosted', publishableKey: config.publishableKey || undefined });
      }
      const stripe = await getStripe(config);
      await readiness({ config, stripe, pool });
      if (req.method === 'GET') {
        if (!claim) {
          claim = randomBytes(32).toString('base64url');
          res.cookie(LIVE_CHECKOUT_COOKIE, signLiveClaim(claim, config), cookieOptions);
        }
        return res.json({ available: true, mode: 'live', sandbox: false, amount: kidsMessageAmount(), currency: 'gbp',
          checkoutMode: config.publishableKey ? 'embedded' : 'hosted', publishableKey: config.publishableKey || undefined });
      }
      const result = await start({ claim, config, stripe, pool, referred: req.headers['x-santa-offer'] === 'eve-popup' });
      res.cookie(LIVE_PENDING_COOKIE, result.sessionId, cookieOptions);
      return res.json({ url: result.url, clientSecret: result.clientSecret, amount: result.amount, pending: !!result.pending });
    } catch (error) {
      console.warn('[studio-checkout]', { code: /^[A-Z0-9_]{1,80}$/.test(error?.code || error?.message || '') ? (error.code || error.message) : 'CHECKOUT_UNAVAILABLE' });
      return res.status(503).json({ available: false, error: 'Checkout is temporarily unavailable. Voucher access is unchanged.' });
    }
  });
  app.use((error, _req, res, _next) => res.status(error.status === 413 ? 413 : 400).json({ error: 'Invalid checkout request.' }));
  return app;
}
