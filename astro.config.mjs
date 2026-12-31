import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { headOrder } from './scripts/head-order.mjs';

// Astro reports anonymous usage to its makers unless it is asked not to.
process.env.ASTRO_TELEMETRY_DISABLED = '1';

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://laziiiiizz.github.io',
  trailingSlash: 'always',
  integrations: [sitemap(), headOrder],
  // The security policy only allows files, so nothing may be inlined.
  build: { inlineStylesheets: 'never' },
  // One small stylesheet for all pages saves trips.
  vite: { build: { assetsInlineLimit: 0, cssCodeSplit: false } },
  devToolbar: { enabled: false },
});
