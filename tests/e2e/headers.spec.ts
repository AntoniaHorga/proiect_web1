// Basic security headers on every response (next.config.ts). No CSP yet.
import { expect, test } from '@playwright/test';

for (const path of ['/', '/login', '/admin']) {
  test(`security headers on ${path}`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    const headers = response.headers();
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-content-type-options']).toBe('nosniff');
  });
}

test('login does not redirect to another site through a tab in next', async ({ page }) => {
  await page.goto('/login?next=%2F%09%2Fevil.example');
  expect(await page.locator('input[name=next]').inputValue()).toBe('/');
});
