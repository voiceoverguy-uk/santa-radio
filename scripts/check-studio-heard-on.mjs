import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:49385,strictPort:true}});
try {
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const page=await browser.newPage();
  page.on("pageerror",e=>console.log(e.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='http://127.0.0.1:49385')return r.abort();
   if(u.pathname==='/api/dad-studio-access')return r.fulfill({json:{authorized:false}});
   if(u.pathname.startsWith('/api/'))return r.fulfill({status:401,json:{authorized:false}});
   return r.continue();
  });
  for(const route of ['dad-message-maker','bespoke-personalised-message-from-santa']){
   await page.goto('http://127.0.0.1:49385/'+route,{waitUntil:'domcontentloaded'});
   for(const width of [390,1440]){
    await page.setViewportSize({width,height:940});
    const strip=page.locator('.studio-heard-on');
    await strip.waitFor().catch(async e=>{console.log((await page.locator("body").innerText()).slice(0,700));throw e;});
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.studio-heard-on img')).filter(i=>i.naturalWidth).length===5);
    const box=await strip.boundingBox();
    const pay=await page.locator('.dad-purchase-cta,.kids-welcome-panel .santa-studio-promotion__purchase').first().boundingBox();
    console.log(route,width,box.width,Math.round(pay.y-box.y-box.height));
    assert.ok(box.x>=0 && box.x+box.width<=width && box.y+box.height<=pay.y+1);
    assert.ok(await strip.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
  }
 } finally {await browser.close();}
} finally {server.httpServer.close();}
