import type { Page } from '@playwright/test';
import { difference, expect, open, PAGES, rest, scrollTo, test } from './site';

const EVEN = 20;

/** Evenly spaced stops, and one where each drawing is half way through its entrance. */
async function stops(page: Page): Promise<number[]> {
  const { end, halfway } = await page.evaluate(() => ({
    end: document.documentElement.scrollHeight - innerHeight,
    halfway: [...document.querySelectorAll('main canvas, main svg')].map((el) => el.getBoundingClientRect().top + scrollY - innerHeight * 0.6),
  }));
  const all = [...Array.from({ length: EVEN }, (_, i) => (end * i) / (EVEN - 1)), ...halfway.filter((y) => y > 0 && y < end)];
  const sorted = all.map(Math.round).sort((a, b) => a - b);
  return sorted.filter((y, i) => i === 0 || y - (sorted[i - 1] ?? 0) > 25);
}

for (const path of PAGES) {
  test(`${path} draws the same picture on the way down and on the way back`, async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, path);
    await rest(page, 500);
    const heights = await stops(page);
    const picture = async (stop: number) => {
      await scrollTo(page, heights[stop] ?? 0);
      await rest(page);
      return page.screenshot({ scale: 'css' });
    };
    const down: Buffer[] = [];
    for (let i = 0; i < heights.length; i++) down.push(await picture(i));
    // The pictures must differ from each other, or the comparison would prove nothing.
    expect(new Set(down.map((b) => b.toString('base64'))).size).toBeGreaterThan(heights.length / 2);

    const wrong: string[] = [];
    const compare = async (stop: number, when: string) => {
      const pixels = await difference(page, down[stop] ?? Buffer.alloc(0), await picture(stop));
      if (pixels) wrong.push(`stop ${stop} ${when}: ${pixels} pixels`);
    };
    for (let i = heights.length - 1; i >= 0; i--) await compare(i, 'on the way back');
    await compare(Math.floor(heights.length / 2), 'after a jump from the top');
    expect(wrong).toEqual([]);
  });
}
