import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {start,end} from '../src/lib/kammyTime.js';

const ics=await readFile('public/kammy-christmas-eve-2026.ics','utf8');
for(const [name,time] of [['DTSTART',start],['DTEND',end]]) {
  assert.ok(ics.includes(name+':'+new Date(time).toISOString().replace(/[-:]/g,'').replace('.000','')+'\r\n'));
}
const server=await preview({preview:{host:'127.0.0.1',port:49381,strictPort:true}});
try {
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:49381/')?r.continue():r.abort());
    await page.clock.install({time:new Date(start-120000)});
    await page.clock.pauseAt(new Date(start-60000));
    await page.goto('http://127.0.0.1:49381/kammy-christmas-special',{waitUntil:'domcontentloaded'});
    const check=async (image,calendar)=>{
      await page.locator('.kammy-artwork img[src="'+image+'"]').waitFor({timeout:5000});
      assert.equal(await page.locator('.kammy-calendar').count(),calendar);
    };
    await check('/images/kammy-jumper-2026.jpg',1);
    assert.equal(await page.locator('.kammy-calendar').getAttribute('href'),'/kammy-christmas-eve-2026.ics');
    await page.clock.fastForward(60000);
    await check('/kammy-on-air.jpg',0);
    await page.clock.fastForward(end-start);
    await check('/images/kammy-thanks-2026.jpg',0);
    console.log('Calendar and both artwork transitions passed on one page');
  } finally {await browser.close();}
} finally {server.httpServer.close();}
