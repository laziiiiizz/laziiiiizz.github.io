import type { Locator } from '@playwright/test';
import { expect, open, PAGES, rest, scrollTo, test } from './site';

const slide = async (slider: Locator, value: number) => {
  // Scenes only redraw while they are on screen.
  await slider.scrollIntoViewIfNeeded();
  await slider.evaluate((el, v) => {
    (el as HTMLInputElement).value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
};

test('forging one log entry breaks it and every later one', async ({ page }) => {
  await open(page, '/');
  const forge = page.locator('[data-forge]');
  const states = forge.locator('[data-state]');
  await expect(states).toHaveText(Array(8).fill('Matches'));
  for (const row of [7, 4, 0]) {
    const input = forge.locator('input').nth(row);
    const before = await input.inputValue();
    await input.fill('changed');
    await expect(states).toHaveText(Array.from({ length: 8 }, (_, i) => (i < row ? 'Matches' : 'Does not match')));
    await input.fill(before);
    await expect(states).toHaveText(Array(8).fill('Matches'));
  }
  await forge.locator('input').nth(4).fill('changed');
  await forge.getByRole('button', { name: 'Rebuild every hash' }).click();
  await expect(forge.locator('[data-say]')).toContainText('it is not signed');
  await expect(states).toHaveText(Array(8).fill('Matches'));
  await forge.getByRole('button', { name: 'Put it back' }).click();
  await expect(forge.locator('[data-say]')).toContainText('All 8 entries match');
});

test('the message check finds private data and never runs what is typed', async ({ page }) => {
  await open(page, '/work/contextguard/');
  const area = page.locator('[data-scan]');
  const box = area.getByLabel('Your message');
  await area.getByRole('button', { name: 'A key in some code' }).click();
  await expect(area.locator('[data-findings]')).toHaveText('AWS access token Stops and asks');
  await expect(area.getByText('This looks private. Send it?')).toBeVisible();
  await area.getByRole('button', { name: 'An ordinary question' }).click();
  await expect(area.locator('[data-say]')).toHaveText('None of the eight rules on this page match. The app checks many more.');
  await expect(area.getByText('This looks private. Send it?')).toBeHidden();
  const typed = '<img src=x onerror="document.title=1"><b>hello</b>';
  await box.fill(typed);
  await expect(area.locator('[data-preview]')).toHaveText(typed);
  await expect(area.locator('[data-preview] :is(img, b)')).toHaveCount(0);
});

test('the rules pick the strictest answer', async ({ page }) => {
  await open(page, '/work/ai-ops/');
  const rules = page.locator('[data-policy]');
  await expect(rules.locator('[data-say]')).toContainText('the runbook wins');
  await rules.getByLabel('Search finds the runbook for').selectOption('payment_not_received');
  await expect(rules.locator('[data-say]')).toContainText('Needs one approver');
  await expect(rules.locator('.is-on')).toHaveCount(1);
});

test('the jump check follows the sliders', async ({ page }) => {
  await open(page, '/work/syracuse/');
  const check = page.locator('[data-plane]');
  await slide(check.getByLabel('Distance from the last report'), 1750);
  await expect(check.locator('[data-say]')).toHaveText('Believable');
  await slide(check.getByLabel('Distance from the last report'), 1800);
  await expect(check.locator('[data-say]')).toHaveText('Flagged: too far, too soon');
  await expect(check.locator('[data-working]')).toContainText('= 1,785 m');
});

test('taking a label away blocks the change', async ({ page }) => {
  await open(page, '/work/finops/');
  const gate = page.locator('[data-tags]');
  await expect(gate.locator('[data-say]')).toHaveText('Passes. The change can go to review.');
  await gate.getByLabel('env').uncheck();
  await expect(gate.locator('[data-say]')).toContainText('Missing: env');
});

test('the title rule gives the access back only in the simulation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/work/identity/');
  const story = page.locator('[data-threads]');
  await story.scrollIntoViewIfNeeded();
  await expect(story.locator('[data-say]')).toContainText('so the sync leaves it alone');
  await story.getByLabel('What if the HR title decided?').check();
  await expect(story.locator('[data-say]')).toContainText('Simulation. HR still lists the title');
});

test('the lamp and the motion choice follow the visitor to the next page', async ({ page }) => {
  await open(page, '/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-lamp', 'off');
  await page.getByRole('button', { name: 'UV lamp' }).click();
  await expect(root).toHaveAttribute('data-lamp', 'on');
  await page.getByRole('button', { name: 'Stop motion' }).click();
  await expect(root).toHaveAttribute('data-motion', 'off');
  await open(page, '/about/');
  await expect(root).toHaveAttribute('data-lamp', 'on');
  await expect(root).toHaveAttribute('data-motion', 'off');
  await expect(page.getByRole('button', { name: 'UV lamp' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Stop motion' }).click();
  await expect(root).toHaveAttribute('data-motion', 'on');
});

test('the hairline can be read through the lens', async ({ page, isMobile }) => {
  await open(page, '/about/');
  const line = page.locator('[data-loupe]');
  await line.scrollIntoViewIfNeeded();
  await expect(line.locator('.lens')).toBeHidden();
  const box = await line.boundingBox();
  if (!box) throw new Error('The hairline has no size');
  const y = box.y + box.height / 2;
  if (!isMobile) {
    await page.mouse.move(box.x + 300, y);
    await expect(line.locator('.lens')).toBeVisible();
    await page.mouse.move(box.x + 300, y - 200);
  } else {
    const finger = await page.context().newCDPSession(page);
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 120, y }] });
    await expect(line.locator('.lens')).toBeVisible();
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // The finger covers the lens, so it stays until the next touch.
    await expect(line.locator('.lens')).toBeVisible();
    await page.touchscreen.tap(box.x + 120, box.y - 150);
  }
  await expect(line.locator('.lens')).toBeHidden();
});

test('less motion means no pinned scenes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/work/syracuse/', '/work/finops/', '/work/contextguard/']) {
    await open(page, path);
    const pinned = await page.locator('.hold, .stage, .view').evaluateAll((all) => all.filter((el) => getComputedStyle(el).position === 'sticky').length);
    expect(pinned, path).toBe(0);
    await expect(page.getByRole('button', { name: 'Stop motion' })).toBeHidden();
  }
});

// Drawing the rings again for every mouse move once took 84 ms a frame on a sharp screen.
test('the mouse leans the finished drawing and does not draw it again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a finger does not hover');
  await page.addInitScript(() => {
    // Every drawing begins by clearing its canvas.
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (this: CanvasRenderingContext2D, ...area: [number, number, number, number]) {
      const { dataset } = document.documentElement;
      dataset.drawings = String(Number(dataset.drawings ?? 0) + 1);
      clear.apply(this, area);
    };
  });
  await open(page, '/');
  await rest(page, 400);
  const drawings = () => page.evaluate(() => Number(document.documentElement.dataset.drawings));
  // Slow browsers are still drawing here, so wait until it is quiet.
  await expect
    .poll(async () => {
      const count = await drawings();
      await rest(page, 400);
      return (await drawings()) - count;
    })
    .toBe(0);
  const before = await drawings();
  expect(before).toBeGreaterThan(0);
  await page.mouse.move(1200, 200);
  await page.mouse.move(300, 700, { steps: 12 });
  await rest(page);
  const seal = page.locator('[data-seal] .scene > canvas').first();
  await expect(seal).toHaveAttribute('style', /rotateX/);
  expect(await drawings()).toBe(before);

  await page.getByRole('button', { name: 'Stop motion' }).click();
  await page.mouse.move(900, 300, { steps: 4 });
  await rest(page);
  await expect(seal).not.toHaveAttribute('style', /rotateX/);
});

test('on a phone the opening rings turn, then land beside their results', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only for the narrow layout');
  await open(page, '/');
  const canvas = page.locator('[data-seal] canvas').first();
  await expect(canvas).toBeVisible();
  const picture = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await rest(page);
  const first = await picture();
  await scrollTo(page, 200);
  await rest(page);
  expect(await picture()).not.toBe(first);

  const end = await page.locator('[data-seal]').evaluate((el) => el.getBoundingClientRect().bottom + scrollY - innerHeight);
  await scrollTo(page, end);
  await rest(page);
  const results = page.locator('[data-seal] article');
  await expect(results).toHaveCount(3);
  for (const result of await results.all()) {
    await expect(result.getByRole('heading')).toBeInViewport({ ratio: 1 });
    const ink = await result.evaluate((el) => {
      const drawing = el.closest('[data-seal]')?.querySelector('canvas');
      const c = drawing?.getContext('2d');
      if (!drawing || !c) return 0;
      const box = el.getBoundingClientRect();
      const page = drawing.getBoundingClientRect();
      const scale = drawing.width / page.width;
      // The ring stands in the free column left of the text.
      const text = el.querySelector('h2')?.getBoundingClientRect().left ?? 0;
      const { data } = c.getImageData((box.left - page.left) * scale, (box.top - page.top) * scale, (text - box.left) * scale, box.height * scale);
      return data.filter((v, i) => i % 4 === 3 && v > 0).length;
    });
    expect(ink).toBeGreaterThan(500);
  }
});

test('turning a tablet upright leaves nothing out of place', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only for screens that turn');
  const places = () =>
    page.locator('[data-seal]').evaluate((section) => {
      window.scrollTo({ top: section.getBoundingClientRect().bottom + scrollY - innerHeight, behavior: 'instant' });
      return [...section.querySelectorAll('h2, .how')].map((el) => Math.round(el.getBoundingClientRect().top));
    });
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, '/');
  const upright = await places();
  await page.setViewportSize({ width: 1024, height: 768 });
  await places();
  await rest(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await rest(page);
  await places();
  await rest(page);
  expect(await places()).toEqual(upright);
});

test('new light reaches the drawings that are off screen', async ({ page }) => {
  await open(page, '/work/ai-ops/');
  const ring = page.locator('[data-ring] canvas').first();
  const brightness = () =>
    ring.evaluate((el) => {
      const { width, height } = el as HTMLCanvasElement;
      const { data } = (el as HTMLCanvasElement).getContext('2d')?.getImageData(0, 0, width, height) ?? { data: [] };
      let [sum, drawn] = [0, 0];
      for (let i = 0; i < data.length; i += 4) if ((data[i + 3] ?? 0) > 200) [sum, drawn] = [sum + (data[i + 1] ?? 0), drawn + 1];
      return sum / drawn;
    });
  await rest(page, 400);
  await scrollTo(page, 4000);
  await rest(page, 400);
  await expect(ring).not.toBeInViewport();
  expect(await brightness()).toBeLessThan(110);
  await page.getByRole('button', { name: 'UV lamp' }).click();
  await expect.poll(brightness).toBeGreaterThan(140);
});

test('two quick taps on the lamp leave the page as it was', async ({ page }) => {
  await open(page, '/resume/');
  const lamp = page.getByRole('button', { name: 'UV lamp' });
  await lamp.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await page.waitForTimeout(1200);
  await expect(page.locator('html')).toHaveAttribute('data-lamp', 'off');
  await expect(lamp).toHaveAttribute('aria-pressed', 'false');
});

test('the lamp does not wait for a browser that is slow to start the effect', async ({ page }) => {
  // This stand-in starts only when it is told to stop waiting.
  await page.addInitScript(() => {
    document.startViewTransition = (update) => {
      let skip = () => {};
      const skipped = new Promise<void>((done) => (skip = done));
      const run = skipped.then(() => (typeof update === 'function' ? update() : undefined)).then(() => undefined);
      return { ready: run, finished: run, updateCallbackDone: run, skipTransition: skip } as unknown as ViewTransition;
    };
  });
  await open(page, '/');
  await page.getByRole('button', { name: 'UV lamp' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-lamp', 'on');
});

test('a click while the light spreads still counts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the mouse is what lost its clicks');
  for (const pause of [60, 200, 400]) {
    await open(page, '/resume/');
    const start = (await page.locator('html').getAttribute('data-lamp')) ?? '';
    const box = await page.getByRole('button', { name: 'UV lamp' }).boundingBox();
    const [x, y] = [(box?.x ?? 0) + 20, (box?.y ?? 0) + 15];
    await page.mouse.click(x, y);
    await page.waitForTimeout(pause);
    await page.mouse.click(x, y);
    await page.waitForTimeout(1000);
    await expect(page.locator('html'), `${pause} ms`).toHaveAttribute('data-lamp', start);
    const link = await page.getByRole('link', { name: 'Evidence', exact: true }).boundingBox();
    await page.mouse.click(x, y);
    await page.waitForTimeout(pause);
    await page.mouse.click((link?.x ?? 0) + 10, (link?.y ?? 0) + 10);
    await page.waitForURL('**/evidence/');
  }
});

test('a click right after a page change still counts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the mouse is what lost its clicks');
  await open(page, '/evidence/');
  await page.locator('.bar a[href="/resume/"]').click();
  await page.waitForURL('**/resume/');
  const start = (await page.locator('html').getAttribute('data-lamp')) ?? '';
  const box = await page.getByRole('button', { name: 'UV lamp' }).boundingBox();
  await page.mouse.click((box?.x ?? 0) + 20, (box?.y ?? 0) + 15);
  await expect(page.locator('html')).not.toHaveAttribute('data-lamp', start);
});

test('one question travels from page to page, and only when both pages show it', async ({ page }) => {
  await open(page, '/');
  test.skip(!(await page.evaluate(() => 'onpageswap' in window && 'navigation' in window)), 'this browser does not say where a page change leads');
  const go = async (click: string, to: string) => {
    // Added after the page's own listener, so it sees what that one has done.
    await page.evaluate(() =>
      addEventListener('pageswap', () => {
        const named = [...document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')].map((el) => el.className);
        sessionStorage.setItem('left', named.join());
      }),
    );
    await page.locator(click).first().click();
    await page.waitForURL(`**${to}`);
    await page.waitForLoadState();
    return page.evaluate(() => sessionStorage.getItem('left'));
  };
  expect(await go('.index a[href="/work/finops/"]', '/work/finops/')).toBe('q-finops');
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
  expect(await go('a.next', '/work/contextguard/')).toBe('q-contextguard');
  expect(await go('.bar a.who', '/')).toBe('q-contextguard');
  expect(await go('.bar a[href="/about/"]', '/about/')).toBe('');
});

test('a browser shortcut on a slider stays with the browser', async ({ page }) => {
  await open(page, '/work/identity/');
  const slider = page.getByRole('slider').first();
  const kept = await slider.evaluate((el) => ['altKey', 'ctrlKey', 'metaKey'].map((key) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, [key]: true }))));
  expect(kept).toEqual([true, true, true]);
});

test('results are read out only once somebody uses the demo', async ({ page }) => {
  for (const path of PAGES) {
    await open(page, path);
    const end = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < end; y += 600) await scrollTo(page, y);
    await rest(page);
    await expect(page.locator('[aria-live]'), path).toHaveCount(0);
    expect((await page.locator('[role=status], [role=alert]').allTextContents()).join(''), path).toBe('');
  }
  await open(page, '/work/finops/');
  await page.locator('[data-tags]').getByLabel('env').uncheck();
  await expect(page.locator('[data-tags] [data-say]')).toHaveAttribute('aria-live', 'polite');
});

test('after the Back button every answer still fits its controls', async ({ page }) => {
  const visit = async (path: string, change: () => Promise<unknown>) => {
    await open(page, path);
    await change();
    await page.goto('/404.html');
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll('main [data-ready]').length > 0);
    await rest(page);
  };
  const gate = page.locator('[data-tags]');
  await visit('/work/finops/', () => gate.getByLabel('env').uncheck());
  await expect(gate.locator('[data-say]')).toContainText((await gate.getByLabel('env').isChecked()) ? 'Passes' : 'Missing: env');

  const rules = page.locator('[data-policy]');
  const runbook = rules.getByLabel('Search finds the runbook for');
  await visit('/work/ai-ops/', () => runbook.selectOption('payment_not_received'));
  await expect(rules.locator('[data-say]')).toContainText((await runbook.inputValue()) === 'payment_not_received' ? 'Needs one approver' : 'the runbook wins');

  const ring = page.locator('[data-maker]');
  const [tests, failed] = [ring.locator('[name=tests]'), ring.locator('[name=failed]')];
  await visit('/about/', async () => {
    await slide(tests, 9);
    await slide(failed, 9);
  });
  await ring.scrollIntoViewIfNeeded();
  expect(await failed.getAttribute('max')).toBe(await tests.inputValue());
  const [all, missed] = [Number(await tests.inputValue()), Number(await failed.inputValue())];
  await expect(ring.locator('[data-say]')).toHaveText(`${all - missed} of ${all} passed`);
});

test('a window too small for the side drawing shows it finished', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await open(page, '/work/homelab/');
  const network = page.locator('[data-network]');
  await network.locator('.figure').scrollIntoViewIfNeeded();
  await expect(network.locator('.clock')).toHaveText('Everything running');
  await network.locator('[data-step]').last().scrollIntoViewIfNeeded();
  await rest(page);
  await expect(network.locator('.clock')).toHaveText('Everything running');
});

test('every false flag has its cause before the reader gets to the middle of the window', async ({ page }) => {
  await open(page, '/work/syracuse/');
  await page.locator('[data-flags]').evaluate((el) => {
    const { top, height } = el.getBoundingClientRect();
    window.scrollTo({ top: top + scrollY + height / 2 - innerHeight / 2, behavior: 'instant' });
  });
  await rest(page);
  await expect(page.locator('[data-left]')).toHaveText('0');
});

test('high-contrast mode decides the light', async ({ page }) => {
  // The saved lamp must not mix with the light or dark of the system.
  await page.addInitScript(() => localStorage.setItem('lamp', 'on'));
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' });
  await open(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-lamp', 'off');
  await expect(page.getByRole('button', { name: 'UV lamp' })).toBeHidden();
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
  await open(page, '/work/ai-ops/');
  await expect(page.locator('html')).toHaveAttribute('data-lamp', 'on');
});
