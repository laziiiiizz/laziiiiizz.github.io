// Speed check on the built pages. Build first, then: npm run measure -- load (or scroll)
// It serves dist/ compressed, as a static host would, and opens every page three times.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const RUNS = 3;
const PAGES = ['/', '/work/ai-ops/', '/work/homelab/', '/work/identity/', '/work/syracuse/', '/work/finops/', '/work/contextguard/', '/evidence/', '/about/', '/resume/', '/404.html'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const PACKED = new Set(['.html', '.js', '.css', '.svg']);

// The phone numbers are the "slow 4G" preset that Lighthouse applies through DevTools.
const PROFILES = {
  phone: { view: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, cpu: 4, kbps: 1474.56, wait: 562.5 },
  desktop: { view: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, cpu: 1, kbps: 10240, wait: 40 },
};

function serve() {
  return createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = new URL(`../dist${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`, import.meta.url);
    if (!existsSync(file)) return response.writeHead(404).end();
    const type = extname(file.pathname);
    const body = readFileSync(file);
    const packed = PACKED.has(type);
    response.writeHead(200, { 'content-type': TYPES[type] ?? 'application/octet-stream', ...(packed && { 'content-encoding': 'gzip' }) });
    response.end(packed ? gzipSync(body) : body);
  }).listen(0);
}

function watch() {
  const seen = { lcp: 0, shift: 0, inputs: [] };
  Object.assign(window, { seen });
  const on = (type, use, more) => new PerformanceObserver((list) => list.getEntries().forEach(use)).observe({ type, buffered: true, ...more });
  on('largest-contentful-paint', (e) => (seen.lcp = e.startTime));
  on('layout-shift', (e) => (seen.shift += e.hadRecentInput ? 0 : e.value));
  on('event', (e) => e.interactionId && seen.inputs.push(e.duration), { durationThreshold: 16 });
}

/** Scrolls down and back up at a steady pace and returns the gap between frames. */
function glide() {
  const end = document.documentElement.scrollHeight - innerHeight;
  const DOWN = 2500;
  const UP = 1500;
  return new Promise((done) => {
    const gaps = [];
    let start = 0;
    let last = 0;
    const step = (now) => {
      start ||= now;
      if (last) gaps.push(now - last);
      last = now;
      const t = now - start;
      scrollTo({ top: end * (t < DOWN ? t / DOWN : 1 - (t - DOWN) / UP), behavior: 'instant' });
      if (t < DOWN + UP) requestAnimationFrame(step);
      else done(gaps);
    };
    requestAnimationFrame(step);
  });
}

/** Uses every kind of control on the page once, the way a visitor would. */
async function use(page) {
  const main = page.locator('main');
  for (const [selector, act] of [
    ['input[type=range]', (el) => el.press('ArrowLeft')],
    ['input[type=text], textarea', (el) => el.press('a')],
    ['input[type=checkbox]', (el) => el.click()],
    ['select', (el) => el.press('ArrowDown')],
    ['button', (el) => el.click()],
  ]) {
    const el = main.locator(selector).locator('visible=true').first();
    if (!(await el.count())) continue;
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await act(el);
    await page.waitForTimeout(200);
  }
  const lamp = page.locator('.bar [data-lamp]');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await lamp.click();
  await page.waitForTimeout(250);
}

async function openPage(browser, profile, path, slowNetwork) {
  const context = await browser.newContext(profile.view);
  const page = await context.newPage();
  await page.addInitScript(watch);
  const wire = await context.newCDPSession(page);
  let bytes = 0;
  wire.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
  await wire.send('Network.enable');
  if (slowNetwork) {
    const throughput = (profile.kbps * 1024) / 8;
    await wire.send('Network.emulateNetworkConditions', { offline: false, latency: profile.wait, downloadThroughput: throughput, uploadThroughput: throughput / 2 });
  }
  await wire.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
  await page.goto(`http://localhost:${server.address().port}${path}`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  return { context, page, bytes: () => bytes };
}

const middle = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const share = (values, part) => values.toSorted((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * part))] ?? 0;

async function load(browser, profile, path) {
  const paints = [];
  const shifts = [];
  const delays = [];
  let weight = {};
  for (let run = 1; run <= RUNS; run++) {
    const { context, page, bytes } = await openPage(browser, profile, path, true);
    paints.push(await page.evaluate(() => window.seen.lcp));
    const first = bytes();
    await page.evaluate(glide);
    await use(page);
    const { shift, inputs } = await page.evaluate(() => window.seen);
    shifts.push(shift);
    delays.push(...inputs);
    weight = { 'KB at load': Math.round(first / 1024), 'KB in all': Math.round(bytes() / 1024) };
    await context.close();
  }
  return { 'LCP ms': Math.round(middle(paints)), 'LCP worst': Math.round(Math.max(...paints)), 'worst shift': Math.max(...shifts).toFixed(3), 'slowest input ms': Math.max(0, ...delays), ...weight };
}

async function scroll(browser, profile, path) {
  const gaps = [];
  for (let i = 0; i < RUNS; i++) {
    const { context, page } = await openPage(browser, profile, path, false);
    gaps.push(...(await page.evaluate(glide)));
    await context.close();
  }
  return { 'median ms': middle(gaps).toFixed(1), '95% ms': share(gaps, 0.95).toFixed(1), 'worst ms': Math.max(...gaps).toFixed(0), 'over 25 ms': `${((gaps.filter((g) => g > 25).length / gaps.length) * 100).toFixed(1)}%` };
}

const [mode = 'load', only] = process.argv.slice(2);
const measure = { load, scroll }[mode];
if (!measure) throw new Error('Say load or scroll');
const server = serve();
const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
for (const [name, profile] of Object.entries(PROFILES)) {
  if (only && only !== name) continue;
  const table = {};
  for (const path of PAGES) table[path] = await measure(browser, profile, path);
  console.log(`\n${name}, ${mode}, ${RUNS} runs`);
  console.table(table);
}
await browser.close();
server.close();
