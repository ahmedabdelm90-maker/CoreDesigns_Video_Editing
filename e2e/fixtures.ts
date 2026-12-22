import { test as base, expect } from '@playwright/test';

/** Every test: (1) any request to *.supabase.co is blocked and fails the test, (2) uncaught page errors fail the test. */
export const test = base.extend<{ guard: void }>({
  guard: [async ({ page }, use) => {
    const blocked: string[] = [], errors: string[] = [];
    await page.route(/supabase\.(co|in)\//, (route) => { blocked.push(route.request().url()); return route.abort(); });
    page.on('pageerror', (e) => errors.push(e.message));
    await use();
    expect(blocked, 'the app must not talk to Supabase during E2E').toEqual([]);
    expect(errors, 'uncaught page errors').toEqual([]);
  }, { auto: true }],
});
export { expect };

export const GLOBAL_ROUTES = ['/', '/clients', '/annual-calendar', '/content-calendar', '/tasks', '/approvals', '/notifications', '/performance', '/team', '/reports', '/ai', '/knowledge', '/settings', '/clients/new'];
export const CLIENT_ROUTES = ['overview', 'business', 'offers', 'catalog', 'catalog/import', 'business/import', 'contracts', 'audience', 'competitors', 'plans/annual', 'plans/quarterly', 'plans/monthly', 'social', 'creative', 'content',
  'calendar', 'production', 'campaigns', 'testing', 'analytics', 'learning', 'assets', 'reports', 'ai', 'portal'];
export const langButton = (page: import('@playwright/test').Page) => page.locator('button[aria-label="اللغة"], button[aria-label="Language"]');
export const DEMO = { core: 'c_core', tree: 'c_tree' };
