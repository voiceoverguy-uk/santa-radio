import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { databasePool } from './contenders-database.js';
import { liveProduction } from './studio-live-config.js';
const WEEK = 7 * 86400000;
const sign = (body, secret) => createHmac('sha256', secret).update(`studio-picture-style:${body}`).digest('hex');
export function pictureReceipt(identity, now = Date.now(), secret = process.env.SESSION_SECRET, production = liveProduction()) {
  if (!production || !identity || identity.expiresAt !== null || !secret || secret.length < 32) return null;
  const body = `${randomUUID()}.${now + WEEK}`;
  return `${body}.${sign(body, secret)}`;
}
export function verifyPictureReceipt(token, now = Date.now(), secret = process.env.SESSION_SECRET) {
  if (!secret || typeof token !== 'string' || token.length > 200) return null;
  const parts = token.split('.');
  const [id, expires, sig] = parts;
  if (parts.length !== 3 || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id || '')
    || !/^\d{13}$/.test(expires || '') || !/^[a-f0-9]{64}$/.test(sig || '') || Number(expires) <= now || Number(expires) > now + WEEK) return null;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(sign(`${id}.${expires}`, secret))) ? id : null;
}
export async function recordPictureStyle(receipt, style, pool = databasePool()) {
  const id = verifyPictureReceipt(receipt);
  if (!id || !['christmas', 'funny'].includes(style)) return false;
  await pool.query(`INSERT INTO santa_studio_picture_styles(id,style) VALUES($1,$2) ON CONFLICT(id) DO NOTHING`, [id,style]);
  return true;
}
export async function pictureStyleReport(pool = databasePool()) {
  const {rows} = await pool.query(`SELECT count(*) FILTER (WHERE style='christmas')::integer AS christmas,
    count(*) FILTER (WHERE style='funny')::integer AS funny, min(completed_at)::text AS since FROM santa_studio_picture_styles`);
  return rows[0];
}
