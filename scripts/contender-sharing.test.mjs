import test from 'node:test';
import assert from 'node:assert/strict';
import {contenderShareUrl} from '../src/lib/contenderShare.js';
import {contenderShareEntry,contenderShareHtml} from '../server/contender-sharing.js';
const entry={id:'artist-song',artist:'Artist & Friends',title:'A <Christmas> Song',artwork:'/contenders/artwork.webp'};
test('share URLs identify the song to crawlers as well as the browser',()=>{const u=new URL(contenderShareUrl(entry));assert.equal(u.searchParams.get('song'),entry.id);assert.equal(u.hash,'#artist-song');assert.equal(new URL(contenderShareUrl({...entry,mode:'demo'})).search,'');});
test('share HTML replaces generic metadata, escapes fields and uses song artwork',()=>{
 const source='<html><head><title>Generic</title><meta property="og:title" content="Generic"><meta property="og:image" content="generic.jpg"><meta property="og:image:width" content="1200"><meta name="twitter:image" content="generic.jpg"><link rel="canonical" href="https://example.test"></head><body>App</body></html>';
 const html=contenderShareHtml(source,entry);
 assert.doesNotMatch(html,/Generic|generic.jpg|og:image:width|example.test/);assert.match(html,/Artist &amp; Friends/);assert.match(html,/A &lt;Christmas&gt; Song/);
 assert.match(html,/https:\/\/www.santaradio.co.uk\/contenders\/artwork.webp/);assert.match(html,/\?song=artist-song/);
 assert.equal((html.match(/property="og:title"/g)||[]).length,1);assert.match(html,/<body>App<\/body>/);
});
test('public share lookup rejects bad IDs and selects only approved live public fields',async()=>{
 let calls=0;const pool={query:async(sql,args)=>{if(sql.includes('SELECT settings'))return {rows:[]};calls++;assert.match(sql,/mode='live' AND approved/);assert.doesNotMatch(sql,/contact|email|invitation/);assert.equal(args[1],entry.id);return {rows:[entry]};}};
 assert.equal(await contenderShareEntry('../secret',pool),null);assert.equal(calls,0);assert.deepEqual(await contenderShareEntry(entry.id,pool),entry);
});
