import { isPreviewPath, previewAuthorized, previewGate, previewHeaders } from '../server/tracker-preview-access.js';
import { readFile } from 'node:fs/promises';
import { resolvePublicRequest } from '../src/seo/routes.js';
import { publicPageHtml } from '../server/public-html.js';
import { isStudioPath, STUDIO_CHECKOUT_PATH } from '../src/lib/studioRoute.js';
// Vercel runs this only for document routes. Existing API/artwork endpoints stay intact.
export default async function handler(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const source = new URL(req.url, 'https://www.santaradio.co.uk');
  const path = source.searchParams.get('__sr_route') || source.pathname;
  source.searchParams.delete('__sr_route');
  const raw = path + (source.searchParams.size ? `?${source.searchParams}` : '');
  if (/^\/christmas-artist\/\d{5,}-/.test(path)) {
    const { getMusicPage } = await import('../server/music-library.js');
    const entries = await getMusicPage(path);
    if (entries) {
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Type','text/html; charset=utf-8');
      if (req.method === 'HEAD') return res.status(200).end();
      const { render } = await import('../dist/server/entry-server.js');
      const template = await readFile(new URL('../dist/server/shell.html', import.meta.url), 'utf8');
      return res.status(200).end(publicPageHtml(template, render(raw, entries)));
    }
  }
  const route = resolvePublicRequest(raw);
  const preview = isPreviewPath(path);
  if (preview) {
    previewHeaders(res);
    if (!previewAuthorized(req)) return previewGate(res,{postcards:source.searchParams.get('postcards')==='1',head:req.method==='HEAD'});
  }
  const studio = isStudioPath(path) || path.replace(/\/$/, '') === STUDIO_CHECKOUT_PATH;
  if (studio) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  if (route.location) { res.setHeader('Location', route.location); return res.status(route.status).end(); }
  if (!studio && (route.noindex || route.status !== 200)) res.setHeader('X-Robots-Tag', route.documentPath ? 'noindex, nofollow' : 'noindex, follow');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const privatePage = Boolean(route.documentPath) || studio || preview;
  res.setHeader('Cache-Control', privatePage ? 'private, no-store' : 'public, max-age=0, must-revalidate');
  if (privatePage) {
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  }
  if (req.method === 'HEAD' && !(path === '/christmas-contenders' && source.searchParams.has('song'))) return res.status(route.status).end();
  const pathname = route.status === 200 ? route.documentPath || decodeURIComponent(path) : '/404';
  if (pathname === '/santa-tracker' || pathname === '/santa-tracker/preview' || pathname === '/styt') {
    // Only the time-sensitive Tracker needs a runtime renderer.
    const { render } = await import('../dist/server/entry-server.js');
    const template = await readFile(new URL('../dist/server/shell.html', import.meta.url), 'utf8');
    res.setHeader('X-Santa-Page-Mode', 'dynamic-tracker');
    return res.status(route.status).end(publicPageHtml(template, render(raw)));
  }
  // Resolution above validates every successful pathname and handles aliases
  // before reading a file. Unknown/malformed requests receive the built 404.
  const file = new URL(`../dist/server/pages${pathname === '/' ? '' : pathname}/index.html`, import.meta.url);
  let html = await readFile(file, 'utf8');
  if (pathname === '/christmas-contenders' && source.searchParams.has('song')) {
    try {
      const { contenderShareEntry, contenderShareHtml } = await import('../server/contender-sharing.js');
      const entry = source.searchParams.getAll('song').length === 1 ? await contenderShareEntry(source.searchParams.get('song')) : null;
      if (!entry) { res.setHeader('X-Robots-Tag','noindex'); return res.status(404).end('Contender not found.'); }
      html = contenderShareHtml(html, entry);
      res.setHeader('X-Santa-Page-Mode', 'contender-share');
      return res.status(200).end(req.method === 'HEAD' ? undefined : html);
    } catch {
      res.setHeader('Cache-Control','no-store');
      return res.status(503).end('This contender is temporarily unavailable. Please try again shortly.');
    }
  }
  res.setHeader('X-Santa-Page-Mode', 'prerendered');
  return res.status(route.status).end(html);
}
