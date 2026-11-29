import { santaVideosMiddleware } from './server/santa-videos.js';
import artistBackgrounds from './server/artist-backgrounds.js';
import appPromotions from './api/app-promotions.js';
import nameChart from './server/name-chart.js';
import messageDemos from './server/message-demos.js';
import nameRecordingUploads from './server/name-recording-uploads.js';
import messageAccount from './server/message-account.js';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import radioMetadata from './server/radio-metadata.js';
import radioTopTen from './server/radio-top-ten.js';
import santaMessage from './server/santa-message.js';
import studioMessage from './server/santa-studio-message.js';
import santaMobile from './server/mobile/handler.js';
import workshopUsage from './server/santa-workshop-usage.js';
import santaNames from './server/santa-names.js';
import { namesDemoMiddleware } from './server/names-demo/handler.js';
import santaNameCount from './server/santa-name-count.js';
import santaNamePreview from './server/santa-name-preview.js';
import workshopCatalogue from './server/santa-workshop-catalogue.js';
import workshopAccess, { workshopDocumentHeaders } from './server/santa-workshop-access.js';
import { STUDIO_PATH, isStudioPath } from './src/lib/studioRoute.js';
import { resolvePublicRequest } from './src/seo/routes.js';
import santaGreeting from './server/santa-greeting.js';
import nameRequests from './server/name-requests.js';
import christmasContenders from './server/christmas-contenders.js';
import treeContest from './server/tree-contest.js';
import { CLERK_PROXY_PATH, clerkProxyMiddleware } from './server/middlewares/clerkProxyMiddleware.js';
import { trackerPageHtml, isTrackerPreview } from './server/tracker-html.js';
import artworkFeedPlugin from './scripts/artwork-feed-plugin.mjs';
import publicPagesPlugin from './server/public-pages-plugin.js';
import { publicRequestUrl } from './src/seo/requestUrl.js';
import { santaAudioRecipeVersion } from './scripts/santa-audio-recipe.mjs';
import stripeWebhook from './server/stripe-webhook.js';
import studioPaidAccess from './server/santa-studio-purchase.js';
import studioCheckout from './server/santa-studio-checkout.js';
import studioReturn from './api/santa-studio-return.js';
import studioEmailRetry from './api/santa-studio-email-retry.js';
import messageAccess from './server/santa-message-access.js';
import { browserSecurity } from './server/browser-security.js';
import { createAuditionMiddleware } from './server/studio-reverb-audition.js';
import { createFreeBellsAudition } from './server/free-bells-audition.js';

const trackerMetadataPlugin = {
  name: 'tracker-page-metadata',
  transformIndexHtml(html, context) {
    const pathname = publicRequestUrl(context.originalUrl || context.path, 'http://server').pathname;
    return trackerPageHtml(html, pathname);
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (isTrackerPreview(publicRequestUrl(req.url, 'http://server').pathname)) res.setHeader('X-Robots-Tag', 'noindex, follow');
      next();
    });
  },
};

const metadataPlugin = {
  name: 'radio-metadata',
  configureServer(server) {
    server.middlewares.use(santaVideosMiddleware({ development: true }));
    server.middlewares.use(browserSecurity);
    // Show current public testimonials in local previews without connecting
    // local review submissions or dashboard actions to production.
    server.middlewares.use('/api/santa-reviews', async (req, res) => {
      const query = new URL(req.url, 'http://localhost').searchParams;
      if (req.method !== 'GET' || query.get('view') !== 'featured') {
        res.writeHead(405); res.end(); return;
      }
      try {
        const offset = Math.max(0, Number.parseInt(query.get('offset'), 10) || 0);
        const response = await fetch(`https://www.santaradio.co.uk/api/santa-reviews?view=featured&offset=${offset}`, { signal: AbortSignal.timeout(10000) });
        res.writeHead(response.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(await response.text());
      } catch {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Public reviews are temporarily unavailable in this preview.' }));
      }
    });
    server.middlewares.use(namesDemoMiddleware);
    server.middlewares.use(createAuditionMiddleware({ development: true }));
    server.middlewares.use(createFreeBellsAudition({ development: true }));
    server.middlewares.use(createFreeBellsAudition({ development: true, studio: true }));
    server.middlewares.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
    server.middlewares.use('/api/santa-message-access', messageAccess);
    server.middlewares.use('/api/stripe/webhook', stripeWebhook);
    server.middlewares.use('/api/santa-studio-access', studioPaidAccess);
    server.middlewares.use('/api/santa-studio-checkout', studioCheckout);
    server.middlewares.use('/api/santa-studio-return', studioReturn);
    server.middlewares.use('/api/santa-studio-email-retry', studioEmailRetry);
    server.middlewares.use(workshopDocumentHeaders);
    server.middlewares.use('/api/santa-workshop-access', workshopAccess);
    server.middlewares.use('/api/name-requests', nameRequests);
    server.middlewares.use('/api/christmas-contenders', christmasContenders);
    server.middlewares.use('/api/tree-contest', treeContest);
    server.middlewares.use('/api/radio-metadata', radioMetadata);
    server.middlewares.use('/api/artist-backgrounds', artistBackgrounds);
    server.middlewares.use('/api/radio-top-ten', radioTopTen);
    server.middlewares.use('/api/name-chart', nameChart);
    server.middlewares.use('/api/santa-mobile', santaMobile);
    server.middlewares.use('/api/message-demos', messageDemos);
    server.middlewares.use('/api/app-promotions', appPromotions);
    server.middlewares.use('/api/name-recording-uploads', nameRecordingUploads);
    server.middlewares.use('/api/my-santa-messages', messageAccount);
    server.middlewares.use('/api/santa-studio-message', studioMessage);
    server.middlewares.use('/api/santa-workshop-usage', workshopUsage);
    server.middlewares.use('/api/santa-message', santaMessage);
    server.middlewares.use('/api/santa-names', santaNames);
    server.middlewares.use('/api/santa-name-count', santaNameCount);
    server.middlewares.use('/api/santa-name-preview', santaNamePreview);
    server.middlewares.use('/api/santa-workshop-catalogue', workshopCatalogue);
    server.middlewares.use('/api/santa-greeting', santaGreeting);
  },
  configurePreviewServer(server) {
    server.middlewares.use(santaVideosMiddleware());
    server.middlewares.use(browserSecurity);
    server.middlewares.use(namesDemoMiddleware);
    server.middlewares.use(createAuditionMiddleware());
    server.middlewares.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
    server.middlewares.use('/api/santa-message-access', messageAccess);
    server.middlewares.use('/api/stripe/webhook', stripeWebhook);
    server.middlewares.use('/api/santa-studio-access', studioPaidAccess);
    server.middlewares.use('/api/santa-studio-checkout', studioCheckout);
    server.middlewares.use('/api/santa-studio-return', studioReturn);
    server.middlewares.use('/api/santa-studio-email-retry', studioEmailRetry);
    server.middlewares.use(workshopDocumentHeaders);
    server.middlewares.use('/api/santa-workshop-access', workshopAccess);
    // Vite's SPA preview fallback otherwise serves the pre-rendered homepage.
    // Serve the standalone noindex Studio preview instead of the homepage.
    server.middlewares.use(async (req, res, next) => {
      if (!isStudioPath(publicRequestUrl(req.url, 'http://server').pathname)) return next();
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
      }
      try {
        const route = resolvePublicRequest(req.url);
        if (route.location) { res.writeHead(route.status, { Location: route.location }); return res.end(); }
        const html = await readFile(new URL(`./dist${STUDIO_PATH}/index.html`, import.meta.url), 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' });
        res.end(req.method === 'HEAD' ? undefined : html);
      } catch { res.writeHead(503); res.end('Build the workshop preview before starting preview mode.'); }
    });
    server.middlewares.use('/api/name-requests', nameRequests);
    server.middlewares.use('/api/christmas-contenders', christmasContenders);
    server.middlewares.use('/api/tree-contest', treeContest);
    server.middlewares.use('/api/radio-metadata', radioMetadata);
    server.middlewares.use('/api/artist-backgrounds', artistBackgrounds);
    server.middlewares.use('/api/radio-top-ten', radioTopTen);
    server.middlewares.use('/api/name-chart', nameChart);
    server.middlewares.use('/api/santa-mobile', santaMobile);
    server.middlewares.use('/api/message-demos', messageDemos);
    server.middlewares.use('/api/app-promotions', appPromotions);
    server.middlewares.use('/api/name-recording-uploads', nameRecordingUploads);
    server.middlewares.use('/api/my-santa-messages', messageAccount);
    server.middlewares.use('/api/santa-studio-message', studioMessage);
    server.middlewares.use('/api/santa-workshop-usage', workshopUsage);
    server.middlewares.use('/api/santa-message', santaMessage);
    server.middlewares.use('/api/santa-names', santaNames);
    server.middlewares.use('/api/santa-name-count', santaNameCount);
    server.middlewares.use('/api/santa-name-preview', santaNamePreview);
    server.middlewares.use('/api/santa-workshop-catalogue', workshopCatalogue);
    server.middlewares.use('/api/santa-greeting', santaGreeting);
  },
};

export default defineConfig(async ({ isSsrBuild }) => ({
  // Gift exporters are intentionally lazy. Prebundle their dependencies so a
  // first download in Preview cannot trigger a reload and discard the session.
  optimizeDeps: { include: ['pdf-lib', '@pdf-lib/fontkit'], exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/core'] },
  define: {
    'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify(process.env.VITE_CLERK_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || ''),
    __SANTA_AUDIO_RECIPE__: JSON.stringify(santaAudioRecipeVersion()),
    __SANTA_NAMES_ASSET_URL__: JSON.stringify(`/names-data/${JSON.parse(
      await readFile(new URL('./server/names-demo/asset-manifest.json', import.meta.url), 'utf8')
    ).filename}`),
  },
  build: isSsrBuild ? {} : { rollupOptions: {
    input: { index: 'index.html', 'dashboard-tools': 'dashboard-tools.html', santaVideos: 'src/santa-videos/client.js' },
    output: { entryFileNames: chunk => chunk.name === 'santaVideos' ? 'assets/santa-videos.js' : 'assets/[name]-[hash].js' },
  } },
  publicDir: isSsrBuild ? false : 'public',
  ssr: {
    // Keep the runtime Tracker renderer self-contained. Vercel's package
    // resolution differs from local Node for some React/CommonJS dependencies.
    noExternal: isSsrBuild ? true : undefined,
    resolve: { externalConditions: ['module-sync', 'node'] },
  },
  plugins: [react(), tailwindcss(), artworkFeedPlugin(), metadataPlugin, publicPagesPlugin()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src/tracker', import.meta.url)) },
  },
  server: {
    host: '0.0.0.0',
    port: 5000,
    allowedHosts: true,
    fs: { deny: ['.env', '.env.*', '**/*.{crt,pem,key}', '**/.git/**', '**/.agents/**', '**/.local/**', '**/attached_assets/**', '**/server/**', '**/scripts/**'] },
  },
}));
