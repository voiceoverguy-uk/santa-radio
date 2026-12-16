import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const required={
 'src/components/DashboardSections.jsx':['PLAYOUT Centre',"id:'playout'"],
 'src/pages/SantaDashboard.jsx':['PlayoutDashboardLauncher','id="playout"'],
 'src/App.jsx':['LiveOverlayPlayout',"'/overlay-playout'"],
 'src/seo/routes.js':["'/overlay-playout'"],
 'server/message-statistics.js':['overlay-output','overlay-playout-media','deletePlayoutImage'],
 'src/components/PlayoutSourceEditor.jsx':['In speed','Out speed','Add to schedule'],
 'public/overlay-now-playing.js':['now-current','Now Playing on Santa Radio'],
};
for(const [file,markers] of Object.entries(required)){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 for(const marker of markers)assert.ok(source.includes(marker),`Release blocked: missing ${marker} in ${file}. Merge the current Playout Centre source before deploying.`);
}
for(const file of ['src/pages/LiveOverlayPlayout.jsx','src/pages/OverlayPlayout.jsx','src/components/PlayoutDashboardLauncher.jsx','public/overlay-playout.js','public/overlay-playout-settings.js','public/overlay-banner-motion.js','server/overlay-playout.js','src/lib/youtubePlayback.js'])assert.ok(existsSync(new URL('../'+file,import.meta.url)),`Release blocked: missing ${file}`);
assert.ok(!/<YouTube(?:Adverts|Choices)\b/.test(readFileSync(new URL('../src/components/YouTubeDashboard.jsx',import.meta.url),'utf8')),'Release blocked: legacy dashboard graphics controls restored.');
assert.ok(readFileSync(new URL('../public/youtube-overlay.html',import.meta.url),'utf8').includes('if(window.playoutManaged||previewChoice||!state)return false;'),'Release blocked: legacy timer guard missing.');
console.log('Playout release guard passed: dashboard entry, authenticated route, media, schedule, animations and Now Playing present.');

// Both custom-domain routing and calendar scheduling must survive unrelated releases.
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
for(const host of ['www.playoutcentre.com','playoutcentre.com'])assert.ok(config.routes.some(r=>r.src==='^/$'&&r.dest==='/playout-share.html'&&r.has?.some(h=>h.type==='host'&&h.value===host)),`Release blocked: missing root routing for ${host}`);
assert.ok(readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8').includes("['playoutcentre.com','www.playoutcentre.com'].includes(window.location.hostname)"),'Release blocked: Playout Centre custom-domain homepage missing.');
for(const [file,marker] of [['src/components/PlayoutPresets.jsx','PlayoutPresetCalendar'],['server/overlay-playout.js','advancePresetCalendar'],['src/lib/overlayPlayout.js',"preset-calendar"]])assert.ok(readFileSync(new URL('../'+file,import.meta.url),'utf8').includes(marker),`Release blocked: calendar integration missing from ${file}`);
for(const file of ['src/lib/playoutCalendar.js','src/lib/playoutCalendarRuntime.js','src/components/PlayoutPresetCalendar.jsx'])assert.ok(existsSync(new URL('../'+file,import.meta.url)),`Release blocked: missing ${file}`);
console.log('Playout domain and calendar continuity checks passed.');
