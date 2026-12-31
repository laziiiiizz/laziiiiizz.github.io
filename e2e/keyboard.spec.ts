import { expect, open, PAGES, rest, test } from './site';

test('the first Tab offers a way past the menu', async ({ page }) => {
  await open(page, '/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await expect(page.locator('.skip')).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

for (const [path, low] of PAGES.flatMap((p) => [[p, false], [p, true]] as const))
  test(`${path}: every control can be reached, seen and is never covered${low ? ' in a low window' : ''}`, async ({ page, isMobile }) => {
    test.setTimeout(60_000);
    if (low) await page.setViewportSize(isMobile ? { width: 844, height: 390 } : { width: 768, height: 600 });
    await open(page, path);
    const total = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea')].filter((e) => e.checkVisibility() && !e.matches(':disabled')).length);
    const seen = new Set<string>();
    const hidden: string[] = [];
    // Links hide under a pinned header or figure mostly on the way back up.
    for (const [key, presses] of [['Tab', total], ['Shift+Tab', total - 1]] as const)
      for (let i = 0; i < presses; i++) {
        await page.keyboard.press(key);
        await rest(page, 40);
        const state = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const box = el.getBoundingClientRect();
          const name = `${el.tagName} ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)} ${el.getAttribute('href') ?? el.id} ${[...document.querySelectorAll(el.tagName)].indexOf(el)}`;
          const x = Math.min(innerWidth - 1, Math.max(0, box.left + Math.min(box.width / 2, 40)));
          const y = box.top + Math.min(box.height / 2, 20);
          const top = document.elementFromPoint(x, y);
          let shown = 1;
          for (let e: HTMLElement | null = el; e; e = e.parentElement) shown *= Number(getComputedStyle(e).opacity);
          const ring = getComputedStyle(el);
          return {
            name,
            covered: !(top && (el === top || el.contains(top) || top.contains(el))),
            faint: shown < 0.6,
            ring: ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) >= 2,
          };
        });
        seen.add(state.name);
        if (state.covered || state.faint || !state.ring) hidden.push(`${key} ${state.name}${state.covered ? ' covered' : ''}${state.faint ? ' faint' : ''}${state.ring ? '' : ' no focus ring'}`);
      }
    expect(hidden).toEqual([]);
    expect(seen.size).toBe(total);
  });

test('Home and End work before the slider has caught up with the page', async ({ page }) => {
  await open(page, '/');
  const slider = page.getByRole('slider', { name: 'Drill time' });
  const clock = page.locator('[data-out=clock]');
  await slider.focus();
  await rest(page);
  for (const [key, value, time] of [
    ['Home', '0', '18:29:10'],
    ['End', '200', '18:32:30'],
  ] as const) {
    // The slider already claims to be where the key would take it.
    await slider.evaluate((el, v) => ((el as HTMLInputElement).value = v), value);
    await page.keyboard.press(key);
    await expect(clock).toHaveText(time);
  }
});

test('the drill can be replayed with the arrow keys', async ({ page }) => {
  await open(page, '/');
  const slider = page.getByRole('slider', { name: 'Drill time' });
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('[data-out=clock]')).toHaveText('18:29:10');
  await expect(page.locator('[data-out=changes]')).toHaveText('0');
  await page.keyboard.press('End');
  await expect(page.locator('[data-out=clock]')).toHaveText('18:32:30');
  await expect(page.locator('[data-out=alerts]')).toHaveText('20');
  await expect(slider).toBeInViewport();
});
