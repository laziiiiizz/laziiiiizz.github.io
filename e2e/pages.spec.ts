import { expect, open, PAGES, rest, scrollTo, test } from './site';

for (const path of PAGES) {
  test(`${path} is complete and stays inside the window`, async ({ page, isMobile }) => {
    await open(page, path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main')).toHaveCount(1);
    expect(await page.title()).not.toBe('');
    expect((await page.locator('meta[name=description]').getAttribute('content'))?.length).toBeGreaterThan(50);
    // Firefox has no WebGL 2 without a graphics card. Nothing else may fail.
    const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
    await expect(page.locator(webgl ? '[data-failed]' : '[data-failed]:not([data-terrain])')).toHaveCount(0);

    const widths = isMobile ? [360, 390, 430] : [768, 1024, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: isMobile ? 780 : 900 });
      await page.waitForTimeout(60);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(wide, `sideways scroll at ${width} px`).toBe(0);
    }
  });

  test(`${path} holds together in a short or turned window`, async ({ page, isMobile }) => {
    await page.setViewportSize(isMobile ? { width: 844, height: 390 } : { width: 1366, height: 520 });
    await open(page, path);
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.hold, .front')]
        .filter((el) => getComputedStyle(el).position === 'sticky')
        .filter((el) => el.scrollHeight > innerHeight + 2)
        .map((el) => el.closest('section')?.className),
    );
    expect(cut, 'pinned content taller than the window').toEqual([]);
    await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await scrollTo(page, 600);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

// The build once merged these into a short form that browsers reject, so nothing moved.
test('section titles and the decision drawing follow the scroll', async ({ page, isMobile }) => {
  await open(page, '/work/identity/');
  const supported = await page.evaluate(() => CSS.supports('animation-timeline', 'view()'));
  test.skip(!supported, 'this browser has no scroll timelines');
  const running = (selector: string) => page.locator(selector).first().evaluate((el) => el.getAnimations().length);
  expect(await running('.wrap > h2')).toBe(1);
  if (!isMobile) expect(await running('.fork path')).toBe(1);
});

// The build once broke this font rule and the hashes lost their typeface.
test('the browser accepts every style rule of the build', async ({ page }) => {
  await open(page, '/');
  const empty = await page.evaluate(() => {
    const found: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        const inner = 'cssRules' in rule ? (rule.cssRules as CSSRuleList) : undefined;
        if (rule instanceof CSSStyleRule && !rule.style.length && !inner?.length) found.push(rule.selectorText);
        if (inner) walk(inner);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  });
  expect(empty).toEqual([]);
  expect(await page.locator('[data-hash]').first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Martian Mono');
});

// WebKit starts scripts early, and the drawings once had no colours yet.
test('a slow start script holds nothing else up', async ({ page }) => {
  let started = false;
  const waited: string[] = [];
  await page.route('**/boot.js', async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    started = true;
    await route.continue();
  });
  page.on('request', (request) => {
    if (started && /\.css$|\/_astro\/(Page|dom)\..*\.js$/.test(request.url())) waited.push(new URL(request.url()).pathname);
  });
  for (const path of ['/', '/work/syracuse/', '/evidence/']) {
    started = false;
    await open(page, path);
  }
  expect(waited).toEqual([]);
});

test('a late stylesheet does not spoil the drawings', async ({ page }) => {
  await page.route(/\.css$/, async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  for (const path of ['/', '/work/ai-ops/', '/work/finops/']) {
    await open(page, path);
    await rest(page, 400);
    await expect(page.locator('[data-failed]')).toHaveCount(0);
  }
});

test('every link inside the site leads somewhere', async ({ page, request }) => {
  const checked = new Map<string, string>();
  for (const path of PAGES) {
    await open(page, path);
    const links = await page.locator('a[href^="/"], a[href^="#"]').evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
    for (const link of new Set(links)) {
      const { pathname, hash } = new URL(link);
      if (!checked.has(pathname)) {
        const response = await request.get(pathname);
        expect(response.status(), link).toBe(200);
        checked.set(pathname, response.headers()['content-type']?.includes('html') ? await response.text() : '');
      }
      if (hash) expect(checked.get(pathname), `${link} on ${path}`).toContain(`id="${hash.slice(1)}"`);
    }
  }
  expect(checked.size).toBeGreaterThan(9);
});

test('an unknown address gets the not-found page', async ({ request }) => {
  const response = await request.get('/nothing-here/');
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('This one is not genuine.');
});
