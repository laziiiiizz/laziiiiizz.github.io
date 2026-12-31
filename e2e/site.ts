import { expect, test as base, type Page } from '@playwright/test';

export const PAGES = [
  '/',
  '/work/ai-ops/',
  '/work/homelab/',
  '/work/syracuse/',
  '/work/identity/',
  '/work/finops/',
  '/work/contextguard/',
  '/evidence/',
  '/about/',
  '/resume/',
  '/404.html',
] as const;

/** Firefox logs this for the page being left. The page change still works. */
const OLD_PAGE = 'Skipped ViewTransition due to document being hidden';

/** Fails a test on any page error, bad response or outside request. */
export const test = base.extend<{ clean: undefined }>({
  clean: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      const home = new URL(baseURL ?? '').origin;
      page.on('console', (m) => m.type() === 'error' && !m.text().includes(OLD_PAGE) && problems.push(`console: ${m.text()}`));
      page.on('pageerror', (e) => problems.push(`script: ${e.message}`));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
      page.on('request', (r) => {
        const { protocol, origin } = new URL(r.url());
        if (protocol.startsWith('http') && origin !== home) problems.push(`outside request: ${r.url()}`);
      });
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Opens a page and waits until every scene has started or fallen back. */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForFunction(() => {
    const scenes = document.querySelectorAll('[data-seal],[data-drill],[data-forge],[data-journey],[data-policy],[data-network],[data-terrain],[data-plane],[data-threads],[data-disks],[data-tags],[data-void],[data-scan],[data-micro],[data-ribbon],[data-maker],[data-flags],[data-loupe]');
    // The land has to load its map after it has started.
    return [...scenes].every((s) => s.matches('[data-ready],[data-failed]')) && !document.querySelector('[data-terrain]:not(.is-live,[data-failed])');
  });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** Waits until drawings are sharp (140 ms after a scroll) and fades are over. */
export async function rest(page: Page, ms = 200): Promise<void> {
  await page.evaluate(async (wait) => {
    // A slow computer reports the scroll late, so wait for that frame first.
    await new Promise(requestAnimationFrame);
    await new Promise((done) => setTimeout(done, wait));
    const fades = document.getAnimations().filter((a) => a instanceof CSSTransition);
    await Promise.all(fades.map((a) => a.finished.catch(() => undefined)));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, ms);
}

export async function scrollTo(page: Page, y: number): Promise<void> {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
}

/** Counts pixels that differ by more than two shades. Sticky edges can round. */
export async function difference(page: Page, one: Buffer, two: Buffer): Promise<number> {
  if (one.equals(two)) return 0;
  const blank = await page.context().newPage();
  const count = await blank.evaluate(
    async (pictures) => {
      const read = async (data: string) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
        c?.drawImage(image, 0, 0);
        return c?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray();
      };
      const [a, b] = await Promise.all(pictures.map(read));
      if (!a?.length || a.length !== b?.length) return Infinity;
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some((k) => Math.abs((a[i + k] ?? 0) - (b[i + k] ?? 0)) > 2)) changed++;
      return changed;
    },
    [one, two].map((b) => b.toString('base64')),
  );
  await blank.close();
  return count;
}

export const sideways = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Names every line and control that is never fully visible while scrolling. */
export async function unreachable(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const main = document.querySelector('main') ?? document.body;
    const solid = (el: Element) => {
      let shown = 1;
      for (let e: Element | null = el; e; e = e.parentElement) shown *= Number(getComputedStyle(e).opacity);
      return shown > 0.6;
    };
    // A see-through link covers the whole row, so it does not count.
    const paints = (el: Element) => {
      const { backgroundImage, backgroundColor } = getComputedStyle(el);
      return backgroundImage !== 'none' || !/, 0\)$/.test(backgroundColor) || el.matches('canvas, img') || el instanceof SVGGeometryElement;
    };
    const clear = (el: Element, box: DOMRect) => {
      if (box.top < 0 || box.bottom > innerHeight || box.left < -1 || box.right > innerWidth + 1) return false;
      const free = [0.1, 0.5, 0.9].every((share) => {
        const stack = document.elementsFromPoint(box.left + box.width * share, box.top + box.height / 2);
        const own = stack.findIndex((e) => e.contains(el) || el.contains(e));
        return own >= 0 && !stack.slice(0, own).some(paints);
      });
      return free && solid(el);
    };
    /** Per text or control: its lines, and which of them were ever clear. */
    const found = new Map<Node, { lines: number; seen: Set<number> }>();
    const look = (node: Node, el: Element, boxes: DOMRect[]) => {
      const entry = found.get(node) ?? { lines: 0, seen: new Set<number>() };
      entry.lines = boxes.length;
      boxes.forEach((box, i) => !entry.seen.has(i) && clear(el, box) && entry.seen.add(i));
      found.set(node, entry);
    };
    const end = document.documentElement.scrollHeight - innerHeight;
    for (let y = 0; y < end + innerHeight / 5; y += innerHeight / 5) {
      window.scrollTo({ top: Math.min(y, end), behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement;
        if (!el || !node.textContent?.trim() || !el.checkVisibility() || el.closest('[aria-hidden=true], .heard, option, textarea')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        look(node, el, [...range.getClientRects()].filter((box) => box.width > 2));
      }
      for (const el of main.querySelectorAll('button, input, select, textarea')) if (el.checkVisibility()) look(el, el, [el.getBoundingClientRect()]);
    }
    const never: string[] = [];
    for (const [node, { lines, seen }] of found) {
      if (!node.isConnected || seen.size >= lines) continue;
      const name = node instanceof Element ? `${node.tagName} ${node.getAttribute('name') ?? node.textContent ?? ''}` : (node.textContent ?? '');
      never.push(`${name.trim().slice(0, 50)} (${lines - seen.size} of ${lines})`);
    }
    return never;
  });
}
