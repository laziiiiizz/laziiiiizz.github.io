import AxeBuilder from '@axe-core/playwright';
import type { Result } from 'axe-core';
import { expect, open, PAGES, rest, scrollTo, test } from './site';

const names = (found: Result[]) => found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
const count = (found: Result[]) => found.reduce((n, v) => n + v.nodes.length, 0);

for (const path of PAGES)
  for (const colorScheme of ['light', 'dark'] as const)
    test(`${path} has no accessibility violations, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, path);
      const middle = await page.evaluate(() => (document.documentElement.scrollHeight - innerHeight) / 2);
      for (const y of [0, middle]) {
        await scrollTo(page, y);
        await rest(page);
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
        expect(names(violations)).toEqual([]);
      }

      // axe skips text over a picture, and the dark paper is one. Test on plain paper.
      await page.evaluate(() => {
        const plain = new CSSStyleSheet();
        plain.replaceSync('*, ::before, ::after { background-image: none !important }');
        document.adoptedStyleSheets = [plain];
      });
      const { violations, incomplete, passes } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(names(violations)).toEqual([]);
      expect(count(incomplete), 'pieces of text axe could not judge').toBeLessThan(count(passes) / 4);
    });
