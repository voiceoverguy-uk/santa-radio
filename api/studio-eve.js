import { liveStudioConfig, LIVE_STUDIO_PRODUCT } from '../server/studio-live-config.js';
import { liveStudioConfig as dadConfig } from '../server/dad-live-config.js';
import { liveStripeClient } from '../server/studio-live-stripe.js';
import { start, end, prepareOffer, activateOffer } from '../server/nice-list.js';

let verified = false;
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const now = Date.now();
  const scheduled = !!process.env.CRON_SECRET && req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET;
  if (req.method !== 'GET' || now >= end || now < start && !scheduled) return res.json({ active: false });
  try {
    if (!verified || scheduled) {
      const stripe = await liveStripeClient(liveStudioConfig());
      if (scheduled && now < start) {
        await prepareOffer(stripe, [LIVE_STUDIO_PRODUCT, dadConfig().productId], now);
        return res.json({ active: false, prepared: true });
      }
      verified = await activateOffer(stripe, Date.now());
    }
    res.setHeader('Vercel-CDN-Cache-Control', 's-maxage=30');
    return res.json({ active: verified && Date.now() < end });
  } catch (error) {
    console.error('Studio Eve', error.type, error.code, error.statusCode);
    return res.status(503).json({ active: false });
  }
}
