import type { Page } from '@playwright/test';
import { expect, open, PAGES, scrollTo, test } from './site';

/** What browsers do around printing. Only Chrome can print from a test. */
async function print(page: Page, check: () => Promise<void>): Promise<void> {
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await check();
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
}

const pale = (page: Page) =>
  page.evaluate(() => {
    const light = (value: string) => {
      const [r = 0, g = 0, b = 0] = (value.match(/[\d.]+/g) ?? []).map((v) => Number(v) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const found: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      const text = walker.currentNode.textContent?.trim();
      if (!el || !text || !el.checkVisibility() || el.closest('[aria-hidden=true]')) continue;
      let shown = 1;
      for (let e: Element | null = el; e; e = e.parentElement) shown *= Number(getComputedStyle(e).opacity);
      // Backgrounds stay out of a print unless the stylesheet insists.
      const box = el.closest('mark, .is-on');
      const under = box && getComputedStyle(box).printColorAdjust === 'exact' ? light(getComputedStyle(box).backgroundColor) : 1;
      const [hi, lo] = [under, light(getComputedStyle(el).color)].sort((a, b) => b - a) as [number, number];
      if (shown < 0.9 || (hi + 0.05) / (lo + 0.05) < 4.5) found.push(text.slice(0, 40));
    }
    return found;
  });

for (const path of PAGES)
  test(`${path} prints every word, in dark ink`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, path);
    await expect(page.locator('html')).toHaveAttribute('data-lamp', 'on');
    // From the middle of the page, where scenes have faded and moved their parts.
    await scrollTo(page, await page.evaluate(() => (document.documentElement.scrollHeight - innerHeight) / 2));
    await print(page, async () => expect(await pale(page)).toEqual([]));
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
    await expect(page.locator('[data-failed]')).toHaveCount(0);
  });

// Chrome puts positioned text last in a PDF, which confuses résumé readers.
test('the printed résumé keeps its reading order', async ({ page }) => {
  await open(page, '/resume/');
  await page.emulateMedia({ media: 'print' });
  const moved = await page.locator('.paper *').evaluateAll((all) => all.filter((el) => el.checkVisibility() && el.textContent && getComputedStyle(el).position !== 'static').map((el) => el.textContent));
  expect(moved).toEqual([]);
});

test('the résumé fits on one sheet', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the sheet is the same');
  await open(page, '/resume/');
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});
