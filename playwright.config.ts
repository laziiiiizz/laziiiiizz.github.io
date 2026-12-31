import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';

// A preview that is already up is used as it is, so build first.
const PORT = 4321;
// Hardware drawing where there is any; the headless default draws WebGL in software.
const draw = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const chrome = (...more: string[]) => ({ channel: 'chromium', launchOptions: { args: [...draw, ...more] } });
const anyBrowser = /(pages|play|fallback)\.spec\.ts/;

// Without a graphics card, Chrome's colours shift a little in two scenes.
// Its software card gets them right but is slow, so only two tests use it.
// 2D drawings stay on the processor, which smooths edges the same way every time.
const twoScenes = /\/work\/(homelab|syracuse)\/ draws the same picture/;
type Project = NonNullable<PlaywrightTestConfig['projects']>[number];
const onServer = (project: Project): Project[] => {
  if (!process.env.CI) return [project];
  const card = ['--use-angle=swiftshader', '--disable-accelerated-2d-canvas', ...(project.use?.launchOptions?.args ?? [])];
  return [
    { ...project, grepInvert: twoScenes },
    { ...project, name: `${project.name}, software card`, grep: twoScenes, use: { ...project.use, launchOptions: { args: card } } },
  ];
};

export default defineConfig({
  // Some tests walk through every page, and that takes a while.
  timeout: 60_000,
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 1 : 4,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 } },
  projects: [
    ...onServer({ name: 'desktop', use: chrome() }),
    // Phones smooth text in grey, never in colour.
    ...onServer({ name: 'phone', use: { ...chrome('--disable-lcd-text'), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, testIgnore: /dist\.spec\.ts/ }),
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } }, testMatch: anyBrowser },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } }, testMatch: anyBrowser },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
