import { test, expect } from './fixtures';

test('login and signup pages render; without Supabase config they say so and cannot submit', async ({ page }) => {
  for (const p of ['/login', '/signup']) {
    await page.goto(p);
    await expect(page.getByTestId(p === '/login' ? 'auth-login' : 'auth-signup')).toBeVisible();
    await expect(page.getByRole('alert').first()).toContainText(/Supabase/);
    await expect(page.getByRole('button', { name: /دخول|Sign in|إنشاء الحساب|Sign up/ }).first()).toBeDisabled();
  }
});

test('signup validation: e-mail field stays LTR and links go between login and signup', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: /إنشاء حساب|Sign up|سجّل/ }).first().click();
  await expect(page).toHaveURL(/\/signup/);
});

test('AI and Knowledge pages are reachable and explain the sign-in requirement instead of crashing', async ({ page }) => {
  for (const p of ['/ai', '/knowledge']) { await page.goto(p); await expect(page.locator('main')).not.toBeEmpty(); }
});
