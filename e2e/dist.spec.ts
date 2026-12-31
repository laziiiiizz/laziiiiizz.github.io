import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { madeFrom } from '../scripts/made-from.mjs';
import { EVIDENCE } from '../src/data/evidence';
import { PROJECTS } from '../src/data/projects';
import { EMAIL } from '../src/data/site';
import { PAGES } from './site';

const DIST = join(import.meta.dirname, '..', 'dist');
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(dir, f.name)) : [join(dir, f.name)]));
const files = walk(DIST);
const texts = files.filter((f) => /\.(html|js|css|xml|txt|svg|json)$/.test(f)).map((f) => ({ name: relative(DIST, f), text: readFileSync(f, 'utf8') }));

test('the build holds exactly the pages the tests visit', () => {
  const built = texts.filter((t) => t.name.endsWith('.html')).map((t) => `/${t.name.replaceAll('\\', '/').replace('index.html', '')}`);
  expect(built.sort()).toEqual([...PAGES].sort());
});

test('every page lets a visitor write an email', () => {
  for (const { name, text } of texts.filter((t) => t.name.endsWith('.html'))) expect(text, name).toContain(`href="mailto:${EMAIL}"`);
});

test('nothing private is in the build', () => {
  const found: string[] = [];
  const rules: [string, RegExp][] = [
    ['email', /[\w.+-]+@(?!example\.com)[\w-]+\.(?:com|edu|org|net|io)\b/g],
    ['phone', /(?<![\d.])(?:\+1[ .-]?)?\(?\b[2-9]\d{2}\)?[ .-][2-9]\d{2}[ .-]\d{4}\b/g],
    ['local path', /[A-Z]:\\+Users|\/home\/\w+\/|file:\/\//g],
    ['private address', /https?:\/\/(?:localhost|127\.|10\.|192\.168\.)/g],
    ['secret', /ghp_[0-9a-zA-Z]{36}|xox[baprs]-|sk-[A-Za-z0-9]{20}|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s*\w/g],
    ['key', /\b(?:AKIA|ASIA)(?!IOSFODNN7EXAMPLE)[A-Z2-7]{16}\b/g],
  ];
  for (const { name, text } of texts) for (const [kind, rule] of rules) for (const hit of text.match(rule) ?? []) if (hit !== EMAIL) found.push(`${kind} in ${name}: ${hit}`);
  for (const file of files.filter((f) => f.endsWith('.pdf'))) if (/localhost|file:|Windows NT|Headless/.test(readFileSync(file, 'latin1'))) found.push(`details of my computer in ${relative(DIST, file)}`);
  expect(found).toEqual([]);
});

test('every page carries the security policy and nothing inline', () => {
  for (const { name, text } of texts.filter((t) => t.name.endsWith('.html'))) {
    expect(text, name).toContain("default-src 'none'");
    expect(text, name).toContain("script-src 'self'");
    expect(text, name).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(text.match(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/g), name).toBeNull();
    expect(text.match(/<style[\s>]| style="| on[a-z]+="/g), name).toBeNull();
    expect(text.match(/(?:src|href)="http:/g), name).toBeNull();
  }
});

test('everything the first picture needs is asked for before the start script', () => {
  for (const { name, text } of texts.filter((t) => t.name.endsWith('.html'))) {
    const [before = '', after = ''] = text.split('<script src="/boot.js"></script>');
    expect(before.match(/rel="stylesheet"/g), name).not.toBeNull();
    expect(after, name).not.toContain('rel="stylesheet"');
    const main = /<script type="module" src="([^"]+)"/.exec(after)?.[1] ?? '';
    const parts = [...readFileSync(join(DIST, main), 'utf8').matchAll(/(?:from|import)"\.\/([^"]+)"/g)].map(([, part]) => `/_astro/${part}`);
    const named = [...before.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(([, href]) => href);
    expect(named, name).toEqual([main, ...parts]);
  }
});

test('titles, descriptions and preview pictures are set for every page', () => {
  const titles = new Set<string>();
  for (const { name, text } of texts.filter((t) => t.name.endsWith('.html'))) {
    const title = /<title>([^<]+)<\/title>/.exec(text)?.[1] ?? '';
    const picture = /og:image" content="https:\/\/[^/]+(\/og\/[^"]+)"/.exec(text)?.[1] ?? '';
    titles.add(title);
    expect(title.length, name).toBeGreaterThan(8);
    expect(statSync(join(DIST, picture)).size, `${name} ${picture}`).toBeGreaterThan(5000);
  }
  expect(titles.size).toBe(PAGES.length);
});

// Numbers that are not results: dates, limits and demo values.
const GIVEN: Record<string, number[]> = {
  '/': [2022, 2024, 2026, 2027, 32],
  // The three misses are the 25 tickets less the 22.
  '/work/ai-ops/': [3],
  '/work/finops/': [1],
  // 19.1 is the time between the two recorded lines beside it.
  '/work/homelab/': [2025, 4, 8, 19.1],
  '/work/syracuse/': [400, 92.6, 4000, 1000, 1785, 4, 2, 95],
  // 55 messages are the 30 and the 25 together.
  '/work/contextguard/': [2000, 4242, 50, 55, 123456789],
  '/about/': [2027],
  '/resume/': [2022, 2024, 2027, 80],
};
const numbers = (text: string): number[] => (text.match(/(?<![\w.,-])\d[\d,]*(?:\.\d+)?(?![\w-])/g) ?? []).map((n) => Number(n.replaceAll(',', '')));

test('every number on a page has a row in the evidence register', () => {
  const lost: string[] = [];
  for (const path of PAGES.filter((p) => p !== '/evidence/' && p !== '/404.html')) {
    const system = PROJECTS.find((p) => path === `/work/${p.slug}/`)?.name;
    const rows = Object.values(EVIDENCE).filter((row) => !system || row.system === system);
    const known = numbers(rows.map((row) => `${row.claim} ${row.result} ${row.rerun} ${row.weak}`).join(' '));
    const html = /<main[\s\S]*<\/main>/.exec(readFileSync(join(DIST, path, 'index.html'), 'utf8'))?.[0] ?? '';
    const shown = numbers(html.replace(/<(script|style|svg|textarea|code)[\s\S]*?<\/\1>|<[^>]+>|&#?\w+;/g, ' '));
    expect(shown.length, path).toBeGreaterThan(0);
    // A page may round: 16% for 16.1%.
    for (const n of shown) if (!known.some((k) => k === n || Math.round(k) === n) && !GIVEN[path]?.includes(n)) lost.push(`${n} on ${path}`);
  }
  expect(lost).toEqual([]);
});

test('the résumé PDF and the preview cards say what the pages say', () => {
  const before: unknown = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'scripts', 'made-from.json'), 'utf8'));
  expect(before, 'run npm run files, then build again').toEqual(madeFrom());
});

test('the résumé PDF fits on one page', () => {
  const pdf = readFileSync(join(DIST, 'abdulaziz-abduvaliev-resume.pdf'), 'latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
});

test('page weight stays inside its budget', () => {
  const size = (path: string) => (/\.(html|js|css|svg|json|xml)$/.test(path) ? gzipSync(readFileSync(path)).length : statSync(path).size);
  const scripts = files.filter((f) => f.endsWith('.js')).reduce((n, f) => n + size(f), 0);
  expect(scripts, 'all scripts together, compressed').toBeLessThan(40 * 1024);
  for (const page of texts.filter((t) => t.name.endsWith('.html'))) expect(size(join(DIST, page.name)), page.name).toBeLessThan(30 * 1024);
});
