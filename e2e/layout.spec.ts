import type { Page } from '@playwright/test';
import { expect, open, PAGES, sideways, test, unreachable } from './site';

/** The text spacing that WCAG 1.4.12 says a page has to survive. */
const SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-bottom: 2em !important }';

const overlaps = (page: Page) =>
  page.locator('.bar').evaluate((bar) => {
    const boxes = [...bar.querySelectorAll('a, button')].map((el) => ({ name: el.textContent?.trim(), box: el.getBoundingClientRect() }));
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.name} and ${b.name}`));
  });

for (const path of PAGES) {
  test(`${path}: everything can be read and pressed in a low or narrow window`, async ({ page, isMobile }) => {
    test.setTimeout(90_000);
    const sizes = isMobile ? ([[844, 390], [320, 568], [390, 844]] as const) : ([[1366, 520], [1280, 633], [900, 560], [768, 600]] as const);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await open(page, path);
      expect(await unreachable(page), `${width} x ${height}`).toEqual([]);
    }
  });

  test(`${path}: everything can be read without motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, path);
    expect(await unreachable(page)).toEqual([]);
  });

  test(`${path}: everything can be read with wide text spacing`, async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, path);
    await page.evaluate((rules) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(rules);
      document.adoptedStyleSheets = [sheet];
    }, SPACING);
    expect(await sideways(page)).toBe(0);
    expect(await overlaps(page)).toEqual([]);
    expect(await unreachable(page)).toEqual([]);
  });
}
