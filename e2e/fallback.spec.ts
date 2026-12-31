import { expect, test, type Page } from '@playwright/test';
import { PAGES } from './site';

/** What a recruiter needs, whatever failed to load. */
async function readable(page: Page): Promise<void> {
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('h1')).toContainText('Abduvaliev');
  for (const result of ['22 of 25 payment tickets', '20 unapproved access changes', '35 of 35 planted position errors']) await expect(page.getByText(result).first()).toBeVisible();
  await expect(page.locator('.intro').getByRole('link', { name: 'Résumé' })).toBeVisible();
}

/** Scenes that stay in place while the page scrolls. */
const held = (page: Page) => page.locator('.hold, .stage, .view').evaluateAll((all) => all.filter((el) => getComputedStyle(el).position === 'sticky').length);

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('the home page still says everything', async ({ page }) => {
    await page.goto('/');
    await readable(page);
    await expect(page.locator('[data-drill] svg.printed')).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('slider')).toHaveCount(0);
  });
  for (const path of PAGES)
    test(`${path} offers no dead controls`, async ({ page }) => {
      await page.goto(path);
      const dead = page.locator('button:visible, input:visible:not([readonly]):not(:disabled), select:visible, textarea:visible:not([readonly])');
      await expect(dead).toHaveCount(0);
    });
});

for (const [name, block, plain] of [
  ['page scripts', /\/_astro\/.*\.js$/, true],
  ['boot script', /\/boot\.js$/, true],
  ['scene scripts', /\/_astro\/(?!.*Page).*\.js$/, true],
  ['fonts', /\.woff2$/, false],
  ['images', /\.(webp|png|svg)$/, false],
] as const)
  test(`the home page survives blocked ${name}`, async ({ page }) => {
    await page.route(block, (route) => route.abort());
    await page.goto('/');
    await page.waitForTimeout(400);
    await readable(page);
    // A scene that cannot run must not leave screens of empty space behind.
    if (plain) expect(await held(page)).toBe(0);
  });

test('a failed scene returns to the plain layout with its printed drawing', async ({ page }) => {
  await page.route(/\/_astro\/(drill|threads)\..*\.js$/, (route) => route.abort());
  await page.goto('/');
  const drill = page.locator('[data-drill]');
  await expect(drill).toHaveAttribute('data-failed', '');
  await expect(drill.locator('svg.printed')).toBeVisible();
  await expect(drill.getByRole('slider')).toBeHidden();
  await expect(page.locator('[data-forge]')).toHaveAttribute('data-ready', '');
  await page.goto('/work/identity/');
  await expect(page.locator('[data-threads] svg.printed')).toBeVisible();
});

test('the main results keep their rings when the opening scene cannot load', async ({ page }) => {
  await page.route(/\/_astro\/seal\..*\.js$/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('[data-seal]')).toHaveAttribute('data-failed', '');
  await expect(page.locator('.trio .ring svg').locator('visible=true')).toHaveCount(3);
});

test('without motion each result still points to its ring', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-seal] .still')).toBeVisible();
  await expect(page.locator(isMobile ? '.trio .place' : '.trio .ring svg').locator('visible=true')).toHaveCount(3);
});

test('a drawing that breaks half way does not take the page with it', async ({ page }) => {
  await page.addInitScript(() => {
    const move = CanvasRenderingContext2D.prototype.moveTo;
    CanvasRenderingContext2D.prototype.moveTo = function (this: CanvasRenderingContext2D, x: number, y: number) {
      if (document.documentElement.dataset.sabotage && this.canvas.closest('[data-threads]')) throw new Error('broken on purpose');
      move.call(this, x, y);
    };
  });
  await page.goto('/work/identity/');
  const scene = page.locator('[data-threads]');
  await expect(scene).toHaveAttribute('data-ready', '');
  const top = await scene.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top + 300);
  await page.evaluate(() => (document.documentElement.dataset.sabotage = 'yes'));
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top + 420);
  await expect(scene).toHaveAttribute('data-failed', '');
  await expect(scene.locator('svg.printed')).toBeVisible();
  await expect(scene.getByRole('slider')).toBeHidden();
  await expect(scene.locator('[style]')).toHaveCount(0);
  expect(await held(page)).toBe(0);
  await page.getByRole('button', { name: 'UV lamp' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-lamp', 'on');
});

test('the land stays printed when there is no WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === 'webgl2' ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });
  await page.goto('/work/syracuse/');
  const land = page.locator('[data-terrain]');
  await expect(land).toHaveAttribute('data-failed', '');
  expect(await land.evaluate((el) => (el as HTMLElement).offsetHeight / innerHeight)).toBeLessThan(1.6);
  await expect(page.locator('.still')).toBeVisible();
});
