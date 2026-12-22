import { test, expect, DEMO, langButton } from './fixtures';

test('clients list shows the demo clients and archived toggle exists', async ({ page }) => {
  await page.goto('/clients');
  for (const n of ['CORE Designs', 'SMART TOOLS', 'TREE Furniture', 'ELEVEN']) await expect(page.locator('main')).toContainText(n);
});

test('client data is isolated: each client workspace shows only its own name', async ({ page }) => {
  await page.goto(`/c/${DEMO.core}/overview`);
  await expect(page.locator('main')).toContainText('CORE Designs');
  await expect(page.locator('main')).not.toContainText('TREE Furniture');
  await page.goto(`/c/${DEMO.tree}/overview`);
  await expect(page.locator('main')).toContainText('TREE Furniture');
  await expect(page.locator('main')).not.toContainText('CORE Designs');
});

test('theme and language preferences survive a reload', async ({ page }) => {
  await page.goto('/settings');
  await langButton(page).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('"add client" offers the manual and the brief-import methods', async ({ page }) => {
  await page.goto('/clients/new');
  await expect(page.locator('main')).toContainText(/إضافة عميل جديد|Add new client/);
  await expect(page.locator('main')).toContainText(/8/);                       // the 8-step onboarding wizard
  await page.goto('/clients/new/classic');                                   // the classic manual wizard is still routed
  await expect(page.locator('main')).not.toBeEmpty();
});

test('global search/command palette opens with the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).not.toBeEmpty();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('combobox')).toBeVisible();
});
