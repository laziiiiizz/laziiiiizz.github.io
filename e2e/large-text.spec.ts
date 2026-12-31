import { expect, open, PAGES, sideways, test, unreachable } from './site';

// Sets the reader's own font size, because media queries ignore page styles.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--blink-settings=defaultFontSize=32'] } });

for (const path of PAGES)
  test(`${path}: everything can be read with text twice as large`, async ({ page, isMobile }) => {
    test.setTimeout(90_000);
    for (const [width, height] of isMobile ? ([[390, 844]] as const) : ([[1440, 900], [1280, 633]] as const)) {
      await page.setViewportSize({ width, height });
      await open(page, path);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
      expect(await sideways(page), `sideways scroll at ${width} px`).toBe(0);
      expect(await unreachable(page), `${width} x ${height}`).toEqual([]);
    }
  });
