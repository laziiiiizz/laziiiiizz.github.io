import { readdir, readFile, writeFile } from 'node:fs/promises';

const START = '<script src="/boot.js"></script>';

/**
 * With the security policy in the page itself, Chrome asks for nothing behind the start script until that has run.
 * Astro writes the stylesheets last, so this moves the start script behind them and names the page's own scripts in front of it.
 */
export const headOrder = {
  name: 'head-order',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const pages = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith('.html'));
      for (const page of pages) {
        const file = new URL(page.replaceAll('\\', '/'), dir);
        const html = await readFile(file, 'utf8');
        const main = /<script type="module" src="([^"]+)"/.exec(html)?.[1];
        if (!main || !html.includes(START)) throw new Error(`${page} has lost one of its scripts`);
        const code = await readFile(new URL(`.${main}`, dir), 'utf8');
        const parts = [...code.matchAll(/(?:from|import)"\.\/([^"]+)"/g)].map(([, name]) => `/_astro/${name}`);
        const links = [main, ...parts].map((href) => `<link rel="modulepreload" href="${href}">`).join('');
        await writeFile(file, html.replace(START, '').replace('</head>', `${links}${START}</head>`));
      }
    },
  },
};
