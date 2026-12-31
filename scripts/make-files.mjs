// Makes the preview cards and the résumé PDF from the pages.
// Needs a running preview. Build again afterwards.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { madeFrom } from './made-from.mjs';

const SITE = process.argv[2] ?? 'http://localhost:4321';
const OUT = new URL('../public/', import.meta.url);
const path = (name) => decodeURIComponent(new URL(name, OUT).pathname).replace(/^\/(?=[A-Z]:)/, '');

const STYLE = `
  body { margin: 0; overflow: hidden; }
  .card { position: fixed; inset: 0; background: var(--paper); }
  .card .land { position: absolute; inset: 0; background-size: cover; }
  .card .text { position: absolute; left: 64px; top: 58px; bottom: 58px; width: 650px; display: flex; flex-direction: column; }
  .card.over .text { left: 48px; top: 48px; bottom: auto; width: 560px; padding: 34px 38px; background: var(--paper); border: 2px solid var(--ink); gap: 26px; }
  .card p { margin: 0; max-width: none; font-size: 30px; line-height: 1.3; }
  .card .who { font-weight: 700; font-stretch: 112%; font-size: 26px; }
  .card h1 { margin: auto 0 22px; font-size: 66px; line-height: 1; max-width: none; }
  .card.over h1 { margin: 0; font-size: 56px; }
  .card.home h1 { font-size: 84px; }
  .card.home p { width: 540px; }
  .card.evidence .who { margin-top: auto; }
  .card.evidence h1 { margin: 12px 0 14px; }
  .card svg { position: absolute; width: 640px; height: 640px; left: 716px; top: -5px; overflow: visible; }
  .card.home svg { width: 760px; height: 760px; left: 640px; top: -65px; }
  .card .strip { position: absolute; left: 690px; top: 235px; width: 740px; }
  .card .lines { position: absolute; left: 0; right: 0; top: 0; bottom: 0; color: var(--teal); white-space: nowrap; font-weight: 500; }
  .card .lines div { position: absolute; left: 64px; line-height: 1; }`;

const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, bypassCSP: true, colorScheme: 'light' });
const page = await context.newPage();

/** Rebuilds the open page as a card from its own title and drawing. */
function layCard({ kind, title, line, land }) {
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const card = make('div', `card ${kind}`);
  const art = document.querySelector('.stage svg.still, .head .ring svg');
  if (land) {
    const back = make('div', 'land');
    back.style.backgroundImage = `url(${land})`;
    card.append(back);
  } else if (kind === 'evidence') {
    const lines = make('div', 'lines');
    let top = 44;
    for (const size of [5, 8, 13, 21, 34, 55, 89]) {
      const row = make('div', '', 'every project result on this site has a row in the evidence register '.repeat(12));
      row.style.fontSize = `${size}px`;
      row.style.top = `${top}px`;
      top += size * 1.22 + 7;
      lines.append(row);
    }
    card.append(lines);
  } else if (art) {
    art.removeAttribute('class');
    card.append(art);
  } else {
    const strip = document.createElement('span');
    strip.className = 'strip';
    strip.setAttribute('style', "display:block;aspect-ratio:276/60;background:linear-gradient(90deg,var(--teal),var(--violet));mask:url('/strip.svg') center/contain no-repeat");
    card.append(strip);
  }
  const text = make('div', 'text');
  if (kind !== 'home') text.append(make('p', 'who', 'Abdulaziz Abduvaliev'));
  text.append(make('h1', '', title), make('p', '', line));
  card.append(text);
  document.body.replaceChildren(card);
}

async function card(name, route, options) {
  await page.goto(SITE + route);
  await page.waitForTimeout(900);
  const title = await page.locator('h1').innerText();
  let land;
  if (name === 'syracuse') {
    await page.addStyleTag({ content: '.bar, .front { visibility: hidden !important }' });
    await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
    await page.waitForTimeout(700);
    land = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
  }
  await page.evaluate(layCard, { kind: options.kind ?? '', title: title.replace(/\s+/g, ' '), line: options.line, land });
  await page.addStyleTag({ content: STYLE });
  await page.waitForTimeout(250);
  // PNG gets too large here, and some apps skip cards above 600 KB.
  const file = land ? `og/${name}.jpg` : `og/${name}.png`;
  await page.screenshot(land ? { path: path(file), type: 'jpeg', quality: 84 } : { path: path(file) });
  console.log(file);
}

await mkdir(path('og/'), { recursive: true });
await page.goto(SITE);
const results = await page.locator('.index li').evaluateAll((rows) => rows.map((row) => [row.querySelector('a')?.getAttribute('href') ?? '', row.querySelector('[data-result]')?.firstChild?.textContent?.trim() ?? '']));
const role = (await page.locator('.role').innerText()).split('. ')[0];
await card('home', '/', { kind: 'home', line: `${role}.` });
for (const [route, line] of results) {
  const slug = route.split('/')[2] ?? '';
  await card(slug, route, { kind: slug === 'syracuse' ? 'over' : '', line });
}
await card('evidence', '/evidence/', { kind: 'evidence', line: 'Each result with its source, its date and its weak point.' });

await page.goto(`${SITE}/resume/`);
await page.evaluate(() => document.fonts.ready.then(() => undefined));
// Links in a PDF are full addresses, so use the public one.
await page.evaluate(() => {
  const site = document.querySelector('link[rel=canonical]').href;
  for (const a of document.querySelectorAll('a[href^="/"]')) a.href = new URL(a.getAttribute('href'), site).href;
});
const pdf = await page.pdf({ preferCSSPageSize: true, tagged: true });
// Blank out browser and system names. Same length keeps the PDF valid.
const clean = pdf.toString('latin1').replace(/(?<=\/Creator \()(?:\\.|[^\\)])*/, (text) => ' '.repeat(text.length));
await writeFile(path('abdulaziz-abduvaliev-resume.pdf'), clean, 'latin1');
console.log('abdulaziz-abduvaliev-resume.pdf');
// A test compares this with the pages, so old files cannot go out.
await writeFile(new URL('made-from.json', import.meta.url), `${JSON.stringify(madeFrom(), null, 2)}\n`);
await browser.close();
