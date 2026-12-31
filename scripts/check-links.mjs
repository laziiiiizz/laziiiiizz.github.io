// Opens every outside link in the built site once and fails if one does not answer.
// Also compares every line quoted from a public file with that file.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RECORDINGS } from '../src/data/records.ts';

const DIST = join(import.meta.dirname, '..', 'dist');
// LinkedIn blocks scripts (999), so open that link by hand.
const BY_HAND = /^https:\/\/www\.linkedin\.com\//;

const pages = (await readdir(DIST, { recursive: true })).filter((f) => f.endsWith('.html'));
const links = new Map();
for (const page of pages) {
  const html = await readFile(join(DIST, page), 'utf8');
  for (const [, url] of html.matchAll(/<a\b[^>]*\bhref="(https:[^"]+)"/g)) {
    const address = url.replaceAll('&amp;', '&');
    links.set(address, [...(links.get(address) ?? []), page]);
  }
}

const failed = [];
const queue = [...links.keys()].filter((url) => !BY_HAND.test(url));
async function work() {
  for (let url = queue.pop(); url; url = queue.pop()) {
    try {
      const { status } = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (status !== 200) failed.push(`${status} ${url} on ${links.get(url).join(', ')}`);
    } catch (error) {
      failed.push(`no answer (${error.cause?.code ?? error.name}) ${url}`);
    }
  }
}
async function compare({ repo, folder, quotes }) {
  for (const { file, line, text } of quotes) {
    const url = `https://raw.githubusercontent.com/laziiiiizz/${repo}/main/${folder}/${file}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    const found = response.ok ? (await response.text()).split('\n')[line - 1]?.includes(text) : false;
    if (!found) failed.push(`line ${line} is not the quoted one: ${url}`);
  }
}
const recordings = Object.values(RECORDINGS);
const total = queue.length;
await Promise.all(Array.from({ length: 4 }, work));
const answered = total - failed.length;
await Promise.all(recordings.map(compare));
console.log(`${answered} of ${total} outside links answered. ${recordings.flatMap((r) => r.quotes).length} quoted lines compared. Open by hand: ${[...links.keys()].filter((url) => BY_HAND.test(url)).join(', ') || 'none'}`);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exitCode = 1;
}
