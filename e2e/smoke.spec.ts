import { test, expect, GLOBAL_ROUTES, CLIENT_ROUTES, DEMO } from './fixtures';

test('application starts with brand, Arabic RTL and the demo workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/NASAQ/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('boot-loader')).toHaveCount(0);
  await expect(page.locator('main')).not.toBeEmpty();
  const clients = await page.evaluate(() => JSON.parse(localStorage.getItem('strategy-os:db:v1') ?? '{}').clients?.length);
  expect(clients).toBeGreaterThanOrEqual(4);
});

test('every global route renders without the error boundary', async ({ page }) => {
  for (const r of GLOBAL_ROUTES) {
    await page.goto(r);
    await expect(page.locator('main'), r).not.toBeEmpty();
    await expect(page.getByRole('button', { name: /إعادة المحاولة|Retry/ }), `${r} error boundary`).toHaveCount(0);
  }
});

test('every client module route renders for the demo client', async ({ page }) => {
  for (const r of CLIENT_ROUTES) {
    await page.goto(`/c/${DEMO.core}/${r}`);
    await expect(page.locator('main'), r).not.toBeEmpty();
    await expect(page.getByRole('button', { name: /إعادة المحاولة|Retry/ }), `${r} error boundary`).toHaveCount(0);
    await expect(page, r).toHaveURL(new RegExp(`/c/${DEMO.core}/`));
  }
});

test('unknown client id shows "not found" instead of someone else\'s data', async ({ page }) => {
  await page.goto('/c/does-not-exist/overview');
  await expect(page.locator('main')).not.toContainText('CORE Designs');
  await expect(page.locator('main')).not.toContainText('TREE Furniture');
});

test('unknown URL shows the not-found page', async ({ page }) => {
  await page.goto('/this/does/not/exist');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('body')).not.toContainText('CORE Designs');
});
