import {test,expect} from '@playwright/test';

test('copied names stay with the request and junk remains reviewable',async ({page,context})=>{
  await context.grantPermissions(['clipboard-write']);
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}}));
  let names=['Bhumi','Instagram','Daisy'];
  await page.route('**/api/**',route=>{
    if(!route.request().url().endsWith('/api/message-statistics'))return route.abort();
    return route.fulfill({json:{names:[],daily:[],votes:[],nameNotifications:[],
      allTime:{creations:0,downloads:0,listens:0,shares:0},
      requests:names.map(name=>({id:name.toLowerCase(),name,count:1,requestSource:'free',
        rapidBatch:name!=='Bhumi',firstRequestedAt:new Date().toISOString(),recordingStatus:'not_found'}))}});
  });
  await page.goto('/santa-dashboard#names-recordings',{waitUntil:'domcontentloaded'});
  await page.fill('#dashboard-token','fixture-only');
  await page.getByText('Open dashboard',{exact:true}).click();
  await page.locator('a[href="#names-recordings"]').first().click();
  const list=page.locator('#name-requests');
  const copy=name=>list.getByRole('button',{name:'Copy '+name,exact:true});
  await copy('bhumi').click();
  await expect(list.getByText('Copied bhumi')).toBeVisible();
  await expect(copy('instagram')).toHaveCount(0);
  await list.locator('summary').click();
  await expect(copy('instagram')).toBeVisible();
  await expect(list.locator('tr').filter({has:page.getByRole('button',{name:'Copy daisy',exact:true})})).toContainText('Multiple names');
  names=['Daisy','Bhumi'];
  await page.getByText('Refresh figures',{exact:true}).click();
  await expect(list.locator('tbody tr').nth(1)).toContainText('Copied bhumi');
  await expect(list.locator('tbody tr').first()).not.toContainText('Copied');
  names=['Daisy','Alfie'];
  await page.getByText('Refresh figures',{exact:true}).click();
  await expect(copy('alfie')).toBeVisible();
  await expect(list.getByText('Copied bhumi')).toHaveCount(0);
});
