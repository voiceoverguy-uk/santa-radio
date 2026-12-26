import santaVideos from './server/santa-videos.js';
import artistBackgrounds from './server/artist-backgrounds.js';
import appPromotions from './api/app-promotions.js';
import trackerPreviewAccess, { isPreviewPath, previewAuthorized, previewGate, previewHeaders } from './server/tracker-preview-access.js';
import messageTest from './server/message-test.js';
import dadMessage from './api/dad-studio-message.js';
import dadAccess from './api/dad-studio-access.js';
import dadCheckout from './api/dad-studio-checkout.js';
import dadReturn from './api/dad-studio-return.js';
import santaReviews from './server/santa-reviews.js';
import nameChart from './server/name-chart.js';
import catalogueArtwork, { catalogueArtworkRoute } from './server/catalogue-artwork.js';
import messageDemos from './server/message-demos.js';
import nameRecordingUploads from './server/name-recording-uploads.js';
import messageAccount from './server/message-account.js';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath, readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import radioMetadata from './server/radio-metadata.js';
import radioTopTen from './server/radio-top-ten.js';
import santaMessage from './server/santa-message.js';
import studioMessage from './server/santa-studio-message.js';
import santaMobile from './server/mobile/handler.js';
import workshopUsage from './server/santa-workshop-usage.js';
import santaNames from './server/santa-names.js';
import namesDemo from './server/names-demo/handler.js';
import santaNameCount from './server/santa-name-count.js';
import santaNamePreview from './server/santa-name-preview.js';
import workshopCatalogue from './server/santa-workshop-catalogue.js';
import workshopAccess from './server/santa-workshop-access.js';
import santaGreeting from './server/santa-greeting.js';
import nameRequests from './server/name-requests.js';
import christmasContenders from './server/christmas-contenders.js';
import treeContest from './server/tree-contest.js';
import { CLERK_PROXY_PATH, clerkProxyMiddleware } from './server/middlewares/clerkProxyMiddleware.js';
import { trackerPageHtml, isTrackerPreview } from './server/tracker-html.js';
import { artworkHeaders } from './server/artwork-feed.js';
import { resolvePublicRequest } from './src/seo/routes.js';
import { publicRequestUrl } from './src/seo/requestUrl.js';
import { publicPageHtml } from './server/public-html.js';
import stripeWebhook from './server/stripe-webhook.js';
import studioPaidAccess from './server/santa-studio-purchase.js';
import studioCheckout from './server/santa-studio-checkout.js';
import studioReturn from './api/santa-studio-return.js';
import studioEmailRetry from './api/santa-studio-email-retry.js';
import messageAccess from './server/santa-message-access.js';
import { browserSecurity } from './server/browser-security.js';
import { serveStaticVideo } from './server/static-video.js';
import { createAuditionMiddleware, auditionPath } from './server/studio-reverb-audition.js';
import { isStudioPath } from './src/lib/studioRoute.js';

const root = await realpath(fileURLToPath(new URL('./dist', import.meta.url)));
const index = resolve(root, 'index.html');
await stat(index); // Fail clearly if the required production build is missing.
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.pdf': 'application/pdf',
};

const clerkProxy = clerkProxyMiddleware();
const unavailableAudition = createAuditionMiddleware();
const server = createServer(async (req, res) => {
  try {
    browserSecurity(req, res);
    let pathname;
    try { pathname = decodeURIComponent(publicRequestUrl(req.url, 'http://server').pathname); }
    catch { res.writeHead(400).end('Invalid path'); return; }
    if (pathname === '/api/tracker-preview-access') return trackerPreviewAccess(req,res);
    if (isPreviewPath(pathname)) {
      previewHeaders(res);
      if (!previewAuthorized(req)) return previewGate(res,{postcards:new URL(req.url,'http://local').searchParams.get('postcards')==='1',year2027:new URL(req.url,'http://local').searchParams.get('year')==='2027',head:req.method==='HEAD'});
    }
    // Opt-in local preview: public aggregates/reviews only, never customer data or credentials.
    if (!process.env.VERCEL && process.env.LOCAL_PUBLIC_DATA === '1' && req.method === 'GET' &&
        (pathname === '/api/santa-name-count' || (pathname === '/api/santa-reviews' && new URL(req.url, 'http://local').searchParams.get('view') === 'featured'))) {
      const upstream = await fetch(new URL(pathname + new URL(req.url, 'http://local').search, 'https://www.santaradio.co.uk'), { signal: AbortSignal.timeout(15000) });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(await upstream.text());
    }
    if (['/message-test','/message-test/','/api/message-test'].includes(pathname)) return messageTest(req,res);
    if (pathname === auditionPath || pathname.startsWith(`${auditionPath}/`)) {
      return unavailableAudition(req, res, () => res.writeHead(404).end('Audition unavailable.'));
    }
    if (pathname === '/api/artist-backgrounds') return artistBackgrounds(req, res);
    if (pathname === '/api/catalogue-artwork') return catalogueArtwork(req, res);
    if (pathname === '/assets/radio-catalogue.js' || pathname === '/artist-artwork/catalogue.json' || /^\/artist-artwork\/upload-[a-f0-9]{64}\.webp$/.test(pathname)) {
      return catalogueArtworkRoute(req, res);
    }
    if (pathname === '/santa-videos' || pathname === '/santa-videos/' || pathname === '/api/santa-videos') return santaVideos(req, res);
    artworkHeaders(req, res, () => {});
    if (res.writableEnded) return;
    if (pathname.startsWith(`${CLERK_PROXY_PATH}/`)) return clerkProxy(req, res, () => res.writeHead(404).end());
    if (pathname === '/api/name-requests') return nameRequests(req, res);
    if (pathname === '/names' || pathname === '/api/names-demo' || pathname.startsWith('/names-data/')) return namesDemo(req, res);
    if (pathname === '/api/christmas-contenders') return christmasContenders(req, res);
    if (pathname === '/api/tree-contest') return treeContest(req, res);
    if (pathname === '/api/stripe/webhook') return stripeWebhook(req, res);
    if (pathname === '/api/dad-studio-message') return dadMessage(req,res);
    if (pathname === '/api/dad-studio-access') return dadAccess(req,res);
    if (pathname === '/api/dad-studio-checkout') return dadCheckout(req,res);
    if (pathname === '/api/dad-studio-return') return dadReturn(req,res);
    if (pathname === '/api/santa-studio-access') return studioPaidAccess(req, res);
    if (pathname === '/api/santa-studio-checkout') return studioCheckout(req, res);
    if (pathname === '/api/santa-studio-return') return studioReturn(req, res);
    if (pathname === '/api/santa-studio-email-retry') return studioEmailRetry(req, res);
    if (pathname === '/api/santa-workshop-access') return workshopAccess(req, res);
    if (pathname === '/api/radio-metadata') return await radioMetadata(req, res);
    if (pathname === '/api/name-chart') return await nameChart(req, res);
    if (pathname === '/api/radio-top-ten') return await radioTopTen(req, res);
    if (pathname === '/api/santa-mobile') return await santaMobile(req, res);
    if (pathname === '/api/message-demos') return messageDemos(req, res);
    if (pathname === '/api/app-promotions') return await appPromotions(req,res);
    if (pathname === '/api/name-recording-uploads') return await nameRecordingUploads(req,res);
    if (pathname === '/api/my-santa-messages') return await messageAccount(req, res);
    if (pathname === '/api/santa-studio-message') return await studioMessage(req, res);
    if (pathname === '/api/santa-reviews') return santaReviews(req, res);
    if (pathname === '/api/santa-workshop-usage') return workshopUsage(req, res);
    if (pathname === '/api/santa-message') return await santaMessage(req, res);
    if (pathname === '/api/santa-message-access') return messageAccess(req, res);
    if (pathname === '/api/santa-names') return await santaNames(req, res);
    if (pathname === '/api/santa-name-count') return await santaNameCount(req, res);
    if (pathname === '/api/santa-name-preview') return await santaNamePreview(req, res);
    if (pathname === '/api/santa-workshop-catalogue') return await workshopCatalogue(req, res);
    if (pathname === '/api/santa-greeting') return await santaGreeting(req, res);
    if (pathname.startsWith('/api/')) { res.writeHead(404).end('Not found'); return; }
    if (pathname === '/server' || pathname.startsWith('/server/')) { res.writeHead(404).end('Not found'); return; }
    if (pathname.split('/').some(part => part.startsWith('.'))) { res.writeHead(404).end('Not found'); return; }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return;
    }
    const shareQuery=new URL(req.url,'https://www.santaradio.co.uk').searchParams;
    if(pathname==='/christmas-contenders' && shareQuery.has('song')) {
      try {
        const { contenderShareEntry, contenderShareHtml } = await import('./server/contender-sharing.js');
        const entry=shareQuery.getAll('song').length===1 ? await contenderShareEntry(shareQuery.get('song')) : null;
        if(!entry){res.writeHead(404,{'Content-Type':'text/plain','X-Robots-Tag':'noindex'}).end('Contender not found.');return;}
        const html=contenderShareHtml(await readFile(resolve(root,'server/pages/christmas-contenders/index.html'),'utf8'),entry);
        res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'public, max-age=0, must-revalidate'}).end(req.method==='HEAD'?undefined:html);return;
      }catch{res.writeHead(503,{'Cache-Control':'no-store'}).end('This contender is temporarily unavailable. Please try again shortly.');return;}
    }
    if (/^\/christmas-artist\/\d{5,}-/.test(pathname)) {
      const { getMusicPage } = await import('./server/music-library.js');
      const entries = await getMusicPage(pathname);
      if (entries) {
        const { render } = await import('./dist/server/entry-server.js');
        const html = publicPageHtml(await readFile(resolve(root, 'server/shell.html'), 'utf8'), render(req.url, entries));
        res.writeHead(200, {'Content-Type': types['.html'], 'Cache-Control':'no-store'});
        res.end(req.method === 'HEAD' ? undefined : html);
        return;
      }
    }
    const route = resolvePublicRequest(req.url);
    const studio = isStudioPath(pathname);
    if (studio) {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    // A dot in a reviewed historical slug (for example Sammy Davis Jr.) is
    // punctuation, not an asset extension. Resolve exact redirects first.
    if (!extname(pathname) || route.location) {
      if (route.location) { res.writeHead(route.status, { Location: route.location }); res.end(); return; }
      if (!studio && (route.noindex || route.status !== 200)) res.setHeader('X-Robots-Tag', 'noindex, follow');
      if (route.status !== 200 || route.noindex || pathname === '/artist' || pathname === '/santa-tracker') {
        const { render } = await import('./dist/server/entry-server.js');
        const body = publicPageHtml(await readFile(resolve(root, 'server/shell.html'), 'utf8'), render(req.url));
        res.writeHead(route.status, { 'Content-Type': types['.html'], 'Cache-Control': studio ? 'private, no-store' : 'no-cache', 'Content-Length': Buffer.byteLength(body) });
        res.end(req.method === 'HEAD' ? undefined : body); return;
      }
    }
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    let info;
    try {
      file = await realpath(file);
      if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      info = await stat(file);
      if (info.isDirectory()) { file = resolve(file, 'index.html'); info = await stat(file); }
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
    }
    if (!info?.isFile()) {
      if (extname(pathname)) { res.writeHead(404).end('Not found'); return; }
      file = index;
      info = await stat(index);
    }
    if (extname(file) === '.mp4') return serveStaticVideo(req, res, file, info);
    if (isTrackerPreview(pathname)) res.setHeader('X-Robots-Tag', 'noindex, follow');
    if (file === index && /^\/santa-tracker(?:\/preview)?\/?$/.test(pathname)) {
      const html = trackerPageHtml(await readFile(index, 'utf8'), pathname);
      res.writeHead(200, {
        'Content-Type': types['.html'], 'Content-Length': Buffer.byteLength(html),
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache',
      });
      res.end(req.method === 'HEAD' ? undefined : html);
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': file.startsWith(resolve(root, 'assets') + sep)
        ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch (error) {
    console.error('Request failed:', error.message);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Unable to serve this request');
  }
});

const port = Number(process.argv.find(arg => arg.startsWith('--port='))?.slice(7) || 5000);
server.listen(port, '0.0.0.0', () => console.log(`Santa Radio production server listening on port ${server.address().port}`));
process.on('SIGTERM', () => server.close());
