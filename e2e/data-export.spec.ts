import { test, expect } from './fixtures';

test('Settings → export downloads a valid JSON backup of the demo workspace', async ({ page }) => {
  await page.goto('/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /تصدير البيانات|Export data/ }).click()]);
  expect(dl.suggestedFilename()).toBe('nasaq-demo-data.json');
  const text = await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8');
  const data = JSON.parse(text);
  expect(Array.isArray(data.clients)).toBe(true);
  expect(data.clients.map((c: { id: string }) => c.id)).toEqual(expect.arrayContaining(['c_core', 'c_smart', 'c_tree']));
  for (const k of ['content', 'offers', 'contracts']) expect(Array.isArray(data[k]), k).toBe(true);
  expect(text).not.toMatch(/sk-[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{20,}\./);   // an export must never contain keys/tokens
});

test('reset restores the seeded demo data (isolated per test context)', async ({ page }) => {
  await page.goto('/settings');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('strategy-os:db:v1') !== null)).toBe(true);
  await page.evaluate(() => { const k = 'strategy-os:db:v1'; const d = JSON.parse(localStorage.getItem(k)!); d.clients = d.clients.slice(0, 1); localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('strategy-os:db:v1')!).clients.length)).toBe(1);
  await page.getByRole('button', { name: /إعادة ضبط البيانات التجريبية|Reset demo data/ }).click();
  await page.getByRole('dialog').getByRole('button').last().click();
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('strategy-os:db:v1') ?? '{"clients":[]}').clients as unknown[]).length)).toBeGreaterThanOrEqual(4);
});
