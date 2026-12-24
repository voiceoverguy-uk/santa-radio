import { currentDiscount, runSchedule } from '../server/studio-discounts.js';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'GET') return res.status(405).end();
  try {
    if (process.env.CRON_SECRET && req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET) {
      if (!await runSchedule()) return res.status(503).json({active:false});
    }
    const result = await currentDiscount();
    res.setHeader('Vercel-CDN-Cache-Control','s-maxage=10');
    return res.json(result);
  } catch {
    return res.status(503).json({active:false});
  }
}
