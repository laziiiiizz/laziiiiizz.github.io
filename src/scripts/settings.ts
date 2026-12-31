import { one } from './dom';
import { isStopped, motion, palette, refresh, setStopped, systemIsCalm } from './frame';

const root = document.documentElement;
/** Longest wait for the light effect, in milliseconds. */
const PATIENCE = 1000;
let latest: ViewTransition | undefined;

const isPressed = (button: HTMLButtonElement): boolean => button.getAttribute('aria-pressed') === 'true';
const press = (button: HTMLButtonElement, on: boolean): void => button.setAttribute('aria-pressed', String(on));

function light(on: boolean, lamp: HTMLButtonElement): void {
  root.dataset.lamp = on ? 'on' : 'off';
  press(lamp, on);
  refresh();
  tint();
}

/** The button answers first, because redrawing takes slow phones a moment. */
function afterPaint(work: () => void): void {
  requestAnimationFrame(() => setTimeout(work));
}

/** The browser's own bar takes the colour of the paper. */
function tint(): void {
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', palette().paper);
}

function remember(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // Private windows can refuse storage; the choice still holds for this page.
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The new light spreads from the button, where the browser can do it. */
function sweep(change: () => void, from: HTMLElement): void {
  if (!motion() || !('startViewTransition' in document)) {
    change();
    return;
  }
  root.dataset.switching = '';
  const mine = document.startViewTransition(() => {
    clearTimeout(late);
    // Root values touch every element, so set them during the change.
    const box = from.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    root.style.setProperty('--lamp-x', `${x}px`);
    root.style.setProperty('--lamp-y', `${y}px`);
    // Just far enough for the corner that is farthest away, so the whole sweep can be seen.
    root.style.setProperty('--lamp-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    change();
  });
  // A slow computer can need seconds to start the effect. Then the light changes without it.
  const late = setTimeout(() => mine.skipTransition(), PATIENCE);
  latest = mine;
  // A second tap cuts the first sweep short, and the browser reports that as an error.
  mine.ready.catch(() => undefined);
  const done = () => {
    if (latest === mine) delete root.dataset.switching;
  };
  mine.finished.then(done, done);
}

/** A picture of the page takes every click during a change. Pass it on. */
function passClicksOn(): void {
  root.addEventListener('click', (e) => {
    // Without that picture a click never lands on the root itself.
    if (e.target !== root) return;
    (document.activeViewTransition ?? latest)?.skipTransition();
    requestAnimationFrame(() => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('a, button, label, input, select, textarea')?.click());
  });
}

export function initSettings(): void {
  const lamp = one<HTMLButtonElement>('[data-lamp]', one('.bar'));
  const still = one<HTMLButtonElement>('[data-still]', one('footer'));
  // High contrast mode brings its own colours.
  lamp.hidden = matchMedia('(forced-colors: active)').matches;
  // Nothing to stop when the system already asks for less motion.
  still.hidden = systemIsCalm();
  press(lamp, root.dataset.lamp === 'on');
  press(still, isStopped());
  tint();
  passClicksOn();

  lamp.addEventListener('click', () => {
    const on = !isPressed(lamp);
    press(lamp, on);
    remember('lamp', on);
    afterPaint(() => sweep(() => light(on, lamp), lamp));
  });

  const halt = (stop: boolean) => {
    press(still, stop);
    setStopped(stop);
  };
  still.addEventListener('click', () => {
    const stop = !isPressed(still);
    press(still, stop);
    remember('still', stop);
    afterPaint(() => halt(stop));
  });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!recall('lamp')) light(e.matches, lamp);
  });
  // Back can return an old copy of the page with old settings.
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    const saved = recall('lamp');
    if (saved && saved !== root.dataset.lamp) light(saved === 'on', lamp);
    const stop = recall('still') === 'on';
    if (stop !== isStopped()) halt(stop);
  });
}
