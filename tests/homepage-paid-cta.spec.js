import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`homepage name checker opens paid offers and keeps the free nav at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 950 });
    await page.clock.setFixedTime(new Date('2026-12-16T09:00:00Z'));
    await page.addInitScript(() => sessionStorage.setItem('santa-message-offer-shown', 'shown'));
    await page.route('**/names-data/latest.json', route => route.fulfill({ json: ['Wendy', 'William'] }));
    await page.goto('/');
    const decline = page.getByRole('button', { name: 'Decline optional cookies' });
    if (await decline.isVisible()) await decline.click();
    const hero = page.locator('.hero-name-checker');
    await expect(hero.getByRole('heading')).toHaveText(/PERSONALISED MESSAGE\s*FROM SANTA/);
    await expect(hero).not.toContainText(/\bfree\b/i);
    const cta = hero.getByRole('button', { name: 'Explore £5 Santa messages →' });
    await cta.click();
    await expect(hero.getByRole('status')).toContainText('enter a child’s name');
    await hero.getByRole('combobox').fill('Wen');
    await hero.getByRole('option', { name: 'Wendy', exact: true }).click();
    await expect(hero.getByRole('status')).toContainText('Santa can record for Wendy');
    await cta.click();
    await expect(page).toHaveURL(/\/bespoke-santa-messages$/);
    await expect(page.getByRole('heading', { name: 'THE BESPOKE SANTA MESSAGES' })).toBeVisible();
    await expect(page.locator('#kids-santa-message .bespoke-offer__price')).toContainText('£5');
    await expect(page.locator('#dad-santa-message .bespoke-offer__price')).toContainText('£5');
    if (width < 768) await page.getByRole('button', { name: 'Open menu', exact: true }).click();
    await page.locator('.navbar').getByRole('link', { name: 'FREE Santa Message', exact: true }).click();
    await expect(page).toHaveURL(/\/free-santa-message(?:#santa-messages)?$/);
    await expect(page.getByRole('heading', { name: 'Free Personalised Santa Message', exact: true })).toBeVisible();
  });
}
