import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const DIST = new URL('../dist/', import.meta.url);

const page = (route) => readFileSync(new URL(`${route}index.html`, DIST), 'utf8');
const plain = (html) => html.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const inside = (html, tag) => plain(new RegExp(`<${tag}[ >][\\s\\S]*?</${tag}>`).exec(html)?.[0] ?? '');

/** The words the résumé PDF and the preview cards are made from. */
export function madeFrom() {
  const home = page('');
  const role = /class="role"[^>]*>([^<]*)/.exec(home)?.[1] ?? '';
  const list = home.slice(home.indexOf('class="index"'));
  const results = [...list.matchAll(/href="\/(work\/[\w-]+\/)"[\s\S]*?data-result[^>]*>([^<]*)/g)].map(([, route, line]) => [route, line.trim()]);
  const cards = [['', role], ...results, ['evidence/', '']];
  return {
    resume: createHash('sha256').update(inside(page('resume/'), 'main')).digest('hex'),
    cards: Object.fromEntries(cards.map(([route, line]) => [`/${route}`, `${inside(page(route), 'h1')} ${line}`.trim()])),
  };
}
