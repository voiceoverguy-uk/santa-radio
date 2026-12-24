import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:49382,strictPort:true}});
try {
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const page=await browser.newPage();
  page.on("pageerror",e=>console.log(e.message));
  page.setDefaultTimeout(6000);
  await page.clock.setFixedTime(new Date('2026-12-20T15:00Z'));
  const item={id:'test',title:'Test design',label:'Test',linkURL:'https://www.santaradio.co.uk/',revision:1};
  const slot={start:'2026-12-24T12:00',end:'2026-12-24T14:00',banner:{id:'kammy',title:'Kammy'}};
  const keys=['santaRadio','christmasRadio','fireplaceRadio'];
  const apps=Object.fromEntries(keys.map(k=>[k,{...item,mode:'promotion'}]));
  const schedules=Object.fromEntries(keys.map(k=>[k,[slot]]));
  let saved;
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='http://127.0.0.1:49382')return r.abort();
   if(u.pathname==='/api/message-statistics')return r.fulfill({json:{names:[],requests:[],daily:[],allTime:{creations:0,downloads:0,listens:0,shares:0},votes:[],nameNotifications:[]}});
   if(u.pathname==='/api/app-promotions'){
    if(u.searchParams.has('image'))return r.fulfill({path:'public/kammy-on-air.jpg',contentType:'image/jpeg'});
    if(r.request().method()==='PATCH')saved=r.request().postDataJSON();
    if(saved?.start==='2026-12-25T08:00')for(const key of keys)schedules[key]=[
     {start:'2026-12-24T02:18',end:slot.start,banner:item},slot,
     {start:slot.end,end:'2026-12-25T00:00',banner:item}
    ];
    return r.fulfill({json:{items:[item,{...item,...slot.banner,builtIn:true}],live:{revision:1,apps,schedules}}});
   }
   return u.pathname.startsWith('/api/')?r.abort():r.continue();
  });
  await page.goto('http://127.0.0.1:49382/santa-dashboard#app-welcome-banners',{waitUntil:'domcontentloaded'});
  await page.fill('#dashboard-token','fixture-only');
  await page.getByText('Open dashboard',{exact:true}).click();
  await page.locator('a[href="#app-welcome-banners"]').first().click();
  await page.locator('.app-promotions__library button').first().click();
  assert.equal(await page.locator('.banner-overview > *').count(),2);
  assert.equal(await page.locator('.app-promotions__library .live-tick').count(),1);
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:950});
   const phone=page.locator('.app-promotions__phone');
   for(const app of ['Santa Radio','Christmas Radio','Fireplace Radio']){
    await page.locator('.app-promotions__preview select').selectOption({label:app});
    await phone.evaluate(el=>Promise.all(Array.from(el.querySelectorAll('img'),img=>img.decode())));
    assert.ok(await phone.evaluate(el=>{
     const box=el.getBoundingClientRect(), banner=el.querySelector('.welcome-banner').getBoundingClientRect();
     const button=el.querySelector('.welcome-continue').getBoundingClientRect();
     return banner.left>=box.left && banner.right<=box.right && banner.bottom<button.top &&
      button.bottom<=box.bottom && button.width<box.width;
    }));
    if(process.env.BANNER_SCREENSHOTS)await phone.screenshot({path:process.env.BANNER_SCREENSHOTS+'/'+width+app.split(' ')[0]+'.png'});
   }
   const upload=await page.locator('.banner-upload-layout form').boundingBox();
   const preview=await page.locator('.app-promotions__phone').boundingBox();
   assert.ok(width>660 ? preview.x>=upload.x+upload.width : preview.y>=upload.y+upload.height);
   assert.ok(await page.getByLabel('Screen reader description').isVisible());
   const appsBox=await page.locator('.banner-editor > div').first().boundingBox();
   const datesBox=await page.locator('.banner-dates').boundingBox();
   console.log(width,appsBox,datesBox);
   assert.ok(width>660 ? datesBox.x>=appsBox.x+appsBox.width : datesBox.y>=appsBox.y+appsBox.height);
   assert.ok(await page.locator('.banner-editor').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  const save=page.getByText('Save schedule',{exact:true});
  assert.ok(await save.isDisabled());
  for(const checkbox of await page.locator('.banner-target input').all())await checkbox.check();
  const dates=page.locator('.app-promotions input[type=datetime-local]');
  await dates.first().fill('2026-12-24T13:00');
  await dates.last().fill('2026-12-31T23:59');
  await page.getByText(/Time clash/).first().waitFor();
  assert.ok(await save.isDisabled());
  const around=page.getByLabel('Work around existing bookings');
  await around.check();
  await dates.first().fill(slot.start);
  await dates.last().fill(slot.end);
  assert.ok(await save.isDisabled());
  await dates.first().fill('2026-12-24T02:00');
  await dates.last().fill('2026-12-25T00:00');
  assert.equal(await page.getByText(/^Keep · Kammy/).count(),3);
  assert.equal(await page.getByText(/^Add ·/).count(),6);
  await save.click();
  await page.getByText(/Schedule saved for/).waitFor();
  assert.equal(saved.workAround,true);
  assert.equal(saved.targets.length,3);
  for(const checkbox of await page.locator('.banner-target input').all())await checkbox.check();
  await dates.first().fill('2026-12-25T08:00');
  await dates.last().fill('2026-12-31T23:59');
  await save.click();
  await page.getByText(/Schedule saved for/).waitFor();
  assert.equal(saved.targets.length,3);
  assert.equal(saved.start,'2026-12-25T08:00');
  await page.clock.setFixedTime(new Date('2026-12-24T02:31Z'));
  await page.locator('.app-promotions__library button').first().click();
  const rows=page.locator('.banner-overview button');
  assert.equal(await rows.count(),3);
  assert.equal(await page.getByText(/^Select 24 Dec/).count(),0);
  for(const [i,time] of [[0,'02:18'],[2,'14:00'],[1,'12:00']]){
   await rows.nth(i).click();
   assert.equal(await dates.first().inputValue(),'2026-12-24T'+time);
   assert.equal(await page.locator('.banner-target input:checked').count(),3);
   assert.equal(await rows.nth(i).getAttribute('aria-pressed'),'true');
  }
  const update=page.getByText('Update booking',{exact:true});
  assert.ok(await update.isDisabled());
  await dates.first().fill('2026-12-24T11:58');
  await dates.last().fill('2026-12-24T14:02');
  assert.equal(await page.getByText(/Turn off banners|Restore default|Select all three apps/).count(),0);
  await page.getByText(/Update booking will shorten/).waitFor();
  let prompt;
  page.once('dialog',dialog=>{prompt=dialog.message();return dialog.dismiss();});
  await update.click();
  assert.equal(saved.start,'2026-12-25T08:00');
  assert.equal(prompt,'Want to update “KAMMY BANNER”?');
  page.once('dialog',dialog=>dialog.accept());
  await update.click();
  await page.getByText(/Booking updated for/).waitFor();
  assert.equal(saved.adjustNeighbours,true);
  assert.deepEqual(saved.original,{start:slot.start,end:slot.end});
  assert.equal(saved.targets.length,3);
  assert.equal(saved.start,'2026-12-24T11:58');
  assert.equal(saved.end,'2026-12-24T14:02');
  await page.locator('.banner-editor select').selectOption('new');
  await page.waitForFunction(()=>document.activeElement?.type==='file' && document.activeElement.getBoundingClientRect().top<innerHeight);
  assert.equal(await page.locator('.banner-target input:checked').count(),0);
  assert.equal(await dates.first().inputValue(),'');
  console.log('Dashboard passed: overlap blocked, later booking submitted for all three apps');
 } finally {await browser.close();}
} finally {server.httpServer.close();}
