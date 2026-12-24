import {test, expect} from '@playwright/test';
import {CONSENT_KEY} from '../src/privacy/cookieConsent.js';

test.beforeEach(async ({page}) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    version:2, analytics:false, marketing:false, media:false, savedAt:Date.now()
  })), CONSENT_KEY);
  await page.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).pathname === '/api/santa-message-access') {
      return route.fulfill({json:req.method()==='GET' ? {authorized:false,availableAt:0}
        : {state:'verification',verificationId:'11111111-1111-1111-1111-111111111111'}});
    }
    return req.method()==='GET' ? route.continue() : route.abort();
  });
});

async function open(page, time) {
  await page.clock.install(time ? {time:new Date(time)} : {});
  await page.goto('/apps',{waitUntil:'domcontentloaded'});
  await expect(page.locator('.navbar')).toBeVisible();
  await page.clock.runFor(18000);
  const dialog = page.locator('dialog.santa-offer');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('summary')).toHaveCount(0);
  return dialog;
}

test('video link opens the paid offers without submitting the free form',async ({page})=>{
  await page.setViewportSize({width:375,height:720});
  const dialog = await open(page, '2026-12-25T00:01:00Z');
  const link=dialog.getByRole('link',{name:/personalised Santa video for £5/});
  await expect(link).toBeVisible();
  expect(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBeTruthy();
  await link.click();
  await expect(page).toHaveURL(/\/bespoke-santa-messages$/);
  await expect(dialog).toBeHidden();
  await expect(page.locator('#kids-santa-message')).toBeVisible();
});

test('free email verification remains available without another offer',async ({page})=>{
  const dialog=await open(page);
  for (const [field,value] of Object.entries({FIRSTNAME:'Sample',LASTNAME:'Parent',EMAIL:'parent@example.test'}))
    await dialog.locator('[name='+field+']').fill(value);
  await dialog.getByRole('button',{name:'Email my verification code'}).click();
  await expect(dialog.locator('[name=code]')).toBeVisible();
  await expect(dialog.locator('.santa-offer-video')).toHaveCount(0);
});

test.describe('tracker',()=>{
  test.use({userAgent:'Mozilla/5.0 SantaTrackerNative'});
  test('app reviewers retain the access code on the free message page',async ({page})=>{
  await page.goto('/free-santa-message',{waitUntil:'domcontentloaded'});
  await page.getByText('Have an access code?',{exact:true}).first().click();
  await expect(page.locator('[name=accessCode]').first()).toBeVisible();
});
});

test('Christmas Eve video price and code expire even while the popup stays open',async ({page})=>{
  await page.setViewportSize({width:375,height:720});
  await page.route('**/api/studio-eve',route=>route.fulfill({json:{
    active:true,code:'NICELIST10',percent:10,end:Date.parse('2026-12-25T00:00:00Z')
  }}));
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async text=>{window.copiedDiscount=text;}
  }}));
  const dialog=await open(page,'2026-12-24T23:59:00Z');
  const link=dialog.locator('.santa-offer-video');
  await expect(link).toContainText('£4.50');
  await expect(link).toContainText('10% off automatically');
  await dialog.getByRole('button',{name:'Copy NICELIST10 to clipboard'}).click();
  await expect(dialog.getByText('✓ Copied!')).toBeVisible();
  expect(await page.evaluate(()=>window.copiedDiscount)).toBe('NICELIST10');
  await expect(page).toHaveURL(/\/apps$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('santa-popup-eve-2026'))).toBeNull();
  expect(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBeTruthy();
  await page.clock.runFor(45000);
  await expect(link).toContainText('£5');
  await expect(link).not.toContainText('NICELIST10');
  await expect(dialog).toBeVisible();
});

test('an inactive Christmas Eve offer keeps the regular price',async ({page})=>{
  await page.route('**/api/studio-eve',route=>route.fulfill({json:{active:false}}));
  const dialog=await open(page,'2026-12-24T12:00:00Z');
  await expect(dialog.locator('.santa-offer-video')).toContainText('£5');
  await expect(dialog).not.toContainText('NICELIST10');
});

test('blocked clipboard offers a selectable code and separate video link',async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async ()=>{throw new Error('Blocked');}
  }}));
  await page.route('**/api/studio-eve',route=>route.fulfill({json:{
    active:true,code:'NICELIST10',percent:10,end:Date.parse('2026-12-25T00:00:00Z')
  }}));
  const dialog=await open(page,'2026-12-24T12:00:00Z');
  await dialog.getByRole('button',{name:'Copy NICELIST10 to clipboard'}).click();
  await expect(dialog.getByRole('textbox',{name:'Discount code',exact:true})).toHaveValue('NICELIST10');
  await dialog.getByRole('link',{name:/personalised Santa video for £4.50/}).click();
  await expect(page).toHaveURL(/\/bespoke-santa-messages$/);
  await expect(page.getByText(/NICELIST10 will be applied automatically/).first()).toBeVisible();
});

test('click through carries the referral to embedded checkout without pasting',async ({page})=>{
  await page.route('**/api/studio-eve',route=>route.fulfill({json:{
    active:true,code:'NICELIST10',percent:10,end:Date.parse('2026-12-25T00:00:00Z')
  }}));
  await page.addInitScript(()=>{ window.Stripe=()=>({initEmbeddedCheckout:async()=>({mount(){},destroy(){}})}); });
  await page.route('**/api/santa-studio-access',route=>route.fulfill({json:{authorized:false}}));
  let referral;
  await page.route('**/api/santa-studio-checkout*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{
      configured:true,mode:'live',amount:500,currency:'gbp',checkoutMode:'embedded',publishableKey:'pk_live_fixture'
    }});
    referral=route.request().headers()['x-santa-offer'];
    return route.fulfill({json:{amount:450,clientSecret:'cs_live_mock_secret_test'}});
  });
  const dialog=await open(page,'2026-12-24T12:00:00Z');
  await dialog.getByRole('link',{name:/personalised Santa video for £4.50/}).click();
  await expect(page).toHaveURL(/\/bespoke-santa-messages$/);
  await page.goto('/message-maker-checkout',{waitUntil:'domcontentloaded'});
  await expect(page.getByText('NICELIST10 applied · You save 50p')).toBeVisible();
  expect(referral).toBe('eve-popup');
  await expect(page.locator('.studio-checkout__price')).toContainText('£4.50');
});

for (const action of ['midnight','link','name']) {
  test('Christmas Eve homepage offer · '+action,async ({page})=>{
    await page.setViewportSize({width:action==='link'?1280:360,height:850});
    await page.clock.install({time:new Date('2026-12-24T23:59:00Z')});
    await page.route('**/api/studio-eve',route=>route.fulfill({json:{
      active:true,code:'NICELIST10',percent:10,end:Date.parse('2026-12-25T00:00:00Z')
    }}));
    await page.route('**/names-data/*',route=>route.fulfill({json:['Arabella','Erin','Erica']}));
    await page.goto('/',{waitUntil:'domcontentloaded'});
    const checker=page.locator('.hero-name-checker').first();
    const price=checker.locator('.hero-name-checker__price');
    await expect(price).toContainText('10% OFF');
    await expect(price).toContainText('£4.50');
    const link=checker.locator('.hero-eve-link');
    await expect(link).toBeVisible();
    expect(await checker.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    if(action==='midnight'){
      await page.clock.runFor(61000);
      await expect(price).toHaveText('ONLY £5');
      await expect(link).toHaveCount(0);
      return;
    }
    if(action==='link') await link.click();
    else {
      await checker.locator('input').first().fill('Arabella');
      await checker.getByRole('option').first().click();
      await checker.locator('.hero-name-checker__submit').click();
    }
    await expect(page).toHaveURL(/\/bespoke-santa-messages$/);
    await expect(page.getByText(/NICELIST10 will be applied automatically/).first()).toBeVisible();
  });
}
