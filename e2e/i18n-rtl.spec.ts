import { test, expect, langButton } from './fixtures';

test('Arabic is RTL, English switches to LTR, mirrors the sidebar and persists on reload', async ({ page }) => {
  await page.goto('/clients');
  const aside = page.locator('aside').first();
  const w = page.viewportSize()!.width;
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const arBox = (await aside.boundingBox())!;
  expect(arBox.x + arBox.width / 2, 'RTL: sidebar on the right').toBeGreaterThan(w / 2);

  await langButton(page).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  const enBox = (await aside.boundingBox())!;
  expect(enBox.x + enBox.width / 2, 'LTR: sidebar on the left').toBeLessThan(w / 2);
  await expect(page.getByRole('link', { name: 'Clients' }).first()).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('link', { name: 'Clients' }).first()).toBeVisible();
});

test('English LTR: text fields that must stay LTR (e-mail) and no Arabic leaks into primary navigation', async ({ page }) => {
  await page.goto('/settings');
  await langButton(page).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const nav = (await page.locator('aside nav').first().innerText());
  expect(nav).not.toMatch(/[\u0600-\u06FF]/);
  await page.goto('/login');
  await expect(page.getByTestId('auth-email')).toHaveAttribute('dir', 'ltr');
});

test('Arabic RTL: primary navigation is Arabic and the document font stack includes an Arabic font', async ({ page }) => {
  await page.goto('/');
  const nav = await page.locator('aside nav').first().innerText();
  expect(nav).toMatch(/[\u0600-\u06FF]/);
  const ff = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(ff).toMatch(/Kufi|IBM Plex|Arabic/i);
});
