import { obviousJunk } from '../src/lib/requestReview.js';
import { requestModes, nameRequestsOpen, NAME_REQUESTS_CLOSED } from '../src/lib/nameRequestSeason.js';
import { tidyCompletedRequest } from './name-request-history.js';
import { nameRequestPurchase, requestContact } from './name-request-contact.js';
import { databasePool, dismissNameRequest } from './name-request-store.js';
import express from 'express';
import { validOwnerToken } from './studio-owner-handler.js';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { getAuth } from '@clerk/express';
import { createClerkClient } from '@clerk/backend';
import { staffAuth } from './staff-auth.js';
import { getClerkProxyHost } from './middlewares/clerkProxyMiddleware.js';
import { normaliseRequestedName, normalisePronunciationNote, nameRequestConfirmation } from '../src/lib/santaNameRequests.js';
import { saveNameRequest, listNameRequests, recordNameRequest } from './name-request-store.js';
import { santaNameLibrary } from './santa-name-library.js';
import { consumeNameAccess, privateResponse } from './santa-name-security.js';

const COOKIE = 'santa-name-request-visitor';
const digest = value => createHmac('sha256', process.env.SESSION_SECRET).update(value).digest('hex');
export function approvedAdmin(user) {
  const primary = user?.emailAddresses?.find(email => email.id === user.primaryEmailAddressId);
  return primary?.verification?.status === 'verified' &&
    primary.emailAddress?.toLowerCase() === 'admin@santaradio.co.uk';
}
export async function authorize(req) {
  if (validOwnerToken(req)) return 200;
  const { userId } = getAuth(req);
  if (!userId) return 401;
  const user = await createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }).users.getUser(userId);
  return approvedAdmin(user) ? 200 : 403;
}
function visitor(req, res) {
  if (!process.env.SESSION_SECRET) throw Object.assign(new Error('Request control is not configured'), { code: 'SIGNING_NOT_CONFIGURED' });
  const raw = (req.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  let [id, signature] = (raw || '').split('.');
  const valid = /^[a-f0-9-]{36}$/.test(id || '') && /^[a-f0-9]{64}$/.test(signature || '') &&
    timingSafeEqual(Buffer.from(digest(id)), Buffer.from(signature));
  if (!valid) {
    id = randomUUID();
    const secure = req.secure || req.headers['x-forwarded-proto']?.split(',')[0] === 'https';
    res.append('Set-Cookie', `${COOKIE}=${id}.${digest(id)}; Path=/api/name-requests; HttpOnly; SameSite=Lax; Max-Age=604800${secure ? '; Secure' : ''}`);
  }
  return { visitorKey: digest(`visitor:${id}`), bucketKey: digest(`limit:${id}:${Math.floor(Date.now() / 3600000)}`) };
}
async function requestSetting(mode) {
  const result = mode === undefined
    ? await databasePool().query('SELECT mode FROM santa_name_request_settings WHERE singleton')
    : await databasePool().query('UPDATE santa_name_request_settings SET mode=$1 WHERE singleton RETURNING mode', [mode]);
  if (!requestModes.includes(result.rows[0]?.mode)) throw new Error('Missing name request setting');
  return result.rows[0].mode;
}

const statusRequest = req => req.method === 'GET' && req.query?.view === 'availability';

export function createNameRequestHandler({ setting = requestSetting, purchaseFor = nameRequestPurchase, checkAdmin = authorize, save = saveNameRequest, list = listNameRequests,
  tidy = tidyCompletedRequest, record = recordNameRequest, identify = visitor, library = santaNameLibrary, limit = consumeNameAccess, contactFor = requestContact, dismiss = dismissNameRequest, now = () => new Date() } = {}) {
  return async (req, res) => {
    let stage = 'validation';
    res.set('Cache-Control', 'private, no-store');
    res.set('CDN-Cache-Control', 'no-store');
    res.set('Vercel-CDN-Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    try {
      if (req.method === 'POST' || req.method === 'PATCH') {
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== getClerkProxyHost(req)) return res.status(403).json({ error: 'Please use this website to manage name requests.' });
      }
      if (statusRequest(req) || (req.method === 'PATCH' && req.body?.action === 'set-mode')) {
        const update = req.method === 'PATCH';
        if (update && !validOwnerToken(req)) return res.status(403).json({ error: 'Owner access required.' });
        if (update && !requestModes.includes(req.body.mode)) return res.status(400).json({ error: 'Invalid request mode.' });
        stage = 'availability';
        const mode = await setting(update ? req.body.mode : undefined);
        const paid = mode === 'paid' && !update && ['kids', 'dad'].includes(req.query.studio) && !!(await purchaseFor(req));
        return res.json({ mode, open: nameRequestsOpen(now(), mode, paid) });
      }
      if (req.method === 'POST') {
        stage = 'availability';
        const mode = await setting();
        let purchaseId;
        if (mode === 'paid') {
          purchaseId = req.body?.source === 'paid' && await purchaseFor(req);
          if (!purchaseId) return res.status(403).json({
            error: 'Open your paid Kids’ or Dad’s message link to request a name.',
            code: 'NAME_REQUESTS_PAID_ONLY',
          });
        }
        if (!nameRequestsOpen(now(), mode, !!purchaseId)) return res.status(403).json({
          error: mode === 'off' ? 'New name requests are currently paused.' : NAME_REQUESTS_CLOSED,
          code: 'NAME_REQUESTS_CLOSED',
        });
        stage = 'limits';
        await limit(req, 'request');
        const name = normaliseRequestedName(req.body?.name);
        if (!name) return res.status(400).json({ error: 'Enter a first name using letters, spaces, apostrophes or hyphens (up to 80 characters).' });
        if (obviousJunk(name.name)) return res.status(400).json({
          error: 'Please enter a first name instead of a website, brand or repeated letters.',
        });
        const pronunciation = normalisePronunciationNote(req.body?.pronunciation);
        if (pronunciation === null) return res.status(400).json({ error: 'Pronunciation notes must be plain text, up to 120 characters.' });
        name.pronunciation = pronunciation;
        if (req.body?.requestId !== undefined && (typeof req.body.requestId !== 'string' ||
            !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(req.body.requestId))) {
          return res.status(400).json({ error: 'Invalid request identifier. Please refresh and try again.' });
        }
        if (req.body?.recordingId !== undefined) {
          if (typeof req.body.recordingId !== 'string' ||
              !/^(?:f-[a-f0-9]{64}|[a-z0-9][a-z0-9'-]{0,79})$/.test(req.body.recordingId) ||
              !req.body.requestId) {
            return res.status(400).json({ error: 'Please choose a recorded name before sending a spelling suggestion.' });
          }
          stage = 'hosted-recording';
          // Only accept current hosted identities. Never trust a visitor-supplied
          // audio filename, label or arbitrary URL, and never fetch their spelling.
          const source = (await library.catalogue()).find(item => item.id === req.body.recordingId);
          if (!source || source.source !== 'hosted') {
            return res.status(400).json({ error: 'That recording is no longer in the hosted list. Please choose a recorded name again.' });
          }
          if (normaliseRequestedName(source.name)?.key === name.key) {
            return res.status(400).json({ error: 'This spelling already matches the selected recorded name.' });
          }
          name.sourceRecording = { id: source.id, name: source.name, file: source.file };
        }
        stage = 'visitor-signing';
        const { visitorKey, bucketKey } = identify(req, res);
        if (req.body?.requestId) name.submissionKey = digest(`submission:${req.body.requestId.toLowerCase()}`);
        const contact = await contactFor(req, purchaseId);
        if(contact)name.contact=contact;
        stage = 'save';
        const result = await save(name, visitorKey, bucketKey);
        return res.json({ ...result, saved: true, name: name.name,
          message: name.sourceRecording
            ? 'Your spelling and chosen recording have been sent to Santa’s private list for review. This does not promise a new recording.'
            : name.contact ? 'Your request has been saved. We’ll email you when it’s available. Requests are reviewed manually; a recording is not guaranteed.' : nameRequestConfirmation() });
      }
      if (req.method === 'GET' || req.method === 'PATCH') {
        stage = 'authorization';
        const allowed = await checkAdmin(req);
        if (allowed !== 200) return res.status(allowed).json({ error: allowed === 401 ? 'Sign in to view name requests.' : 'This account is not approved to view name requests.' });
        if (req.method === 'PATCH') {
          if (['delete-history','restore-history'].includes(req.body?.action)) {
            if (!req.headers.origin || req.headers['sec-fetch-site']==='cross-site') return res.status(403).json({error:'Please use the dashboard.'});
            return res.json(await tidy(req.body.id, req.body.action==='restore-history'));
          }
          const name = normaliseRequestedName(req.body?.name);
          if (!name || !['recorded','dismiss','restore'].includes(req.body?.action)) return res.status(400).json({ error: 'Choose a requested name to mark as recorded.' });
          stage = 'record';
          return res.json(req.body.action==='recorded' ? await record(name.key) : await dismiss(name.key,req.body.action==='restore'));
        }
        const url = new URL(req.originalUrl || req.url, 'http://server');
        const page = Math.max(1, Math.min(1000000, parseInt(url.searchParams.get('page'), 10) || 1));
        const q = (url.searchParams.get('q') || '').normalize('NFKC').trim().toLocaleLowerCase('en-GB').slice(0, 80);
        const status = url.searchParams.get('status') || 'outstanding';
        if (!['outstanding', 'completed'].includes(status)) return res.status(400).json({ error: 'Invalid list selection.' });
        const download = url.searchParams.get('download') === 'txt';
        stage = download ? 'export' : 'list';
        const result = await list(page, q, status, download);
        if (!download) return res.json(result);
        const date = value => value ? new Date(value).toISOString() : '';
        const rows = result.requests.map(item => [item.name, item.count, date(item.firstRequestedAt),
          date(item.lastRequestedAt), date(item.recordedAt), (item.pronunciationNotes || []).join(' | '),
          (item.recordingSuggestions || []).map(suggestion =>
            `${suggestion.name} [${suggestion.file}; ${suggestion.id}] (${suggestion.count})`).join(' | '),
          ...(status === 'completed' ? [item.returningRequesters || (item.linkedRequesters ? 0 : 'Unavailable'), date(item.firstCreationAt), item.freeRequesters ?? 0, item.paidRequesters ?? 0] : [])].join('\t'));
        return res.set('Content-Type', 'text/plain; charset=utf-8')
          .set('Content-Disposition', `attachment; filename="santa-name-requests-${status}.txt"`)
          .send(['First name\tRequests\tFirst requested (UTC)\tLatest request (UTC)\tRecorded (UTC)\tPronunciation notes\tSuggested source recordings (counts)' + (status === 'completed' ? '\tReturning requesters\tFirst matching creation (UTC)\tFree requesters\tPaid requesters' : ''), ...rows].join('\r\n') + '\r\n');
      }
      return res.set('Allow', 'GET, POST, PATCH').status(405).json({ error: 'Method not allowed.' });
    } catch (error) {
      if(error.code==='NAME_CONTACT_REQUIRED')return res.status(401).json({error:error.message,code:error.code});
      if (error.status === 429) return res.set('Retry-After', String(error.retryAfter)).status(429).json({ error: error.message, retryAt:error.retryAt });
      if (error.status === 400 || error.status === 404) return res.status(error.status).json({ error: error.message });
      // Never log names, bodies, cookies, connection strings or raw error messages.
      console.error('Name request service unavailable', { stage,
        code: /^[A-Z0-9_]{1,40}$/.test(error.code || '') ? error.code : 'UNEXPECTED' });
      return res.status(503).json({ error: 'Name requests are temporarily unavailable. Please try again later.' });
    }
  };
}
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => { privateResponse(res); next(); });
const auth = staffAuth;
app.use((req, res, next) => ['GET', 'PATCH'].includes(req.method) && !statusRequest(req) && !validOwnerToken(req) ? auth(req, res, next) : next());
app.use(express.json({ limit: '2kb', inflate: false }));
app.use(createNameRequestHandler());
app.use((error, _req, res, _next) => res.status(error.status === 413 ? 413 : 400).json({ error: 'Please send a valid, short name request.' }));
export default app;
