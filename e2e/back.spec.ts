import { expect, test } from '@playwright/test';
import { open } from './site';

// Playwright turns off the Back button's page memory. Turn it on again.
test.use({ launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] } });

test('a page the browser kept for the Back button follows settings changed since', async ({ page }) => {
  await page.addInitScript(() => {
    addEventListener('pageshow', (e) => (document.documentElement.dataset.kept = String(e.persisted)));
  });
  await open(page, '/');
  const lamp = page.locator('.bar [data-lamp]');
  const still = page.locator('footer [data-still]');
  await expect(lamp).toHaveAttribute('aria-pressed', 'false');
  await open(page, '/about/');
  await lamp.click();
  await still.click();
  await page.goBack({ waitUntil: 'commit' });
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-kept', 'true');
  await expect(root).toHaveAttribute('data-lamp', 'on');
  await expect(root).toHaveAttribute('data-motion', 'off');
  await expect(lamp).toHaveAttribute('aria-pressed', 'true');
  await expect(still).toHaveAttribute('aria-pressed', 'true');
});
