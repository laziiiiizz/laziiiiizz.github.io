import { all } from './dom';
import { repaint, start } from './frame';
import { initRings } from './ring';
import { initSettings } from './settings';

const scenes: readonly (readonly [string, () => Promise<() => void>])[] = [
  ['[data-seal]', () => import('./seal').then((m) => m.initSeal)],
  ['[data-drill]', () => import('./drill').then((m) => m.initDrill)],
  ['[data-forge]', () => import('./forge').then((m) => m.initForge)],
  ['[data-journey]', () => import('./journey').then((m) => m.initJourney)],
  ['[data-policy]', () => import('./policy').then((m) => m.initPolicy)],
  ['[data-network]', () => import('./network').then((m) => m.initNetwork)],
  ['[data-terrain]', () => import('./terrain').then((m) => m.initTerrain)],
  ['[data-plane]', () => import('./plane').then((m) => m.initPlane)],
  ['[data-threads]', () => import('./threads').then((m) => m.initThreads)],
  ['[data-disks]', () => import('./disks').then((m) => m.initDisks)],
  ['[data-tags]', () => import('./tags').then((m) => m.initTags)],
  ['[data-void]', () => import('./void').then((m) => m.initVoid)],
  ['[data-scan]', () => import('./scan').then((m) => m.initScan)],
  ['[data-micro]', () => import('./micro').then((m) => m.initMicro)],
  ['[data-ribbon]', () => import('./ribbon').then((m) => m.initRibbon)],
  ['[data-maker]', () => import('./maker').then((m) => m.initMaker)],
  ['[data-flags]', () => import('./flags').then((m) => m.initFlags)],
  ['[data-loupe]', () => import('./loupe').then((m) => m.initLoupe)],
];

/** Safari starts scripts early, but scenes need the styles first. */
function stylesheets(): Promise<unknown> {
  const late = all<HTMLLinkElement>('link[rel=stylesheet]').filter((link) => !link.sheet);
  return Promise.all(
    late.map(
      (link) =>
        new Promise((done) => {
          link.addEventListener('load', done);
          link.addEventListener('error', done);
        }),
    ),
  );
}

function begin(): void {
  initSettings();
  initRings();
  start();
  for (const [selector, load] of scenes) {
    const section = document.querySelector<HTMLElement>(selector);
    if (!section) continue;
    load()
      .then((init) => {
        init();
        section.dataset.ready = '';
        repaint();
      })
      .catch((error: unknown) => {
        // One broken scene must not take the others down. This one goes back to its plain layout.
        section.dataset.failed = '';
        console.error(`Scene ${selector} did not start`, error);
      });
  }
}

// A top-level await would split the bundle and cost slow phones a trip.
void stylesheets().then(begin);
