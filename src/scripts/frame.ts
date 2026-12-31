import type { InkName } from '../lib/rings';
import { arrived, clamp } from '../lib/scroll';
import { all } from './dom';

type Draw = () => void;
export type Palette = Record<InkName | 'ink' | 'soft' | 'line' | 'paper' | 'sheet', string>;

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const draws = new Map<Element, Draw>();
const followers = new Map<Element, Draw>();
const visible = new Set<Element>();
const stale = new Set<Element>();
let colours: Palette | null = null;
// The boot script has already read the visitor's choice.
let stopped = root.dataset.motion === 'off' && !reduced.matches;
let restTimer = 0;

/** Text on a canvas falls back the same way as text on the page. */
export const SANS = 'Archivo, "Segoe UI", sans-serif';

export const view = { moving: false, printing: false, tiltX: 0, tiltY: 0 };
export const motion = (): boolean => root.dataset.motion === 'on';
// In em like the stylesheet, so that large text gets the small layout too.
const roomy = matchMedia('(min-width: 51.3125em)');
export const wide = (): boolean => roomy.matches;
const held = (box: Element): box is HTMLElement => box instanceof HTMLElement && getComputedStyle(box).position === 'sticky';
const boxes = (section: HTMLElement): HTMLElement[] => [...section.children, ...section.querySelectorAll('.scene')].filter(held);
/** The stylesheet decides what is pinned: nothing in a low window. */
export const pinned = (section: HTMLElement): boolean => boxes(section).length > 0;

/** A scene that does not fit gets the plain layout, so nothing is cut. */
function checkRoom(): void {
  for (const section of all('.pin')) {
    section.removeAttribute('data-loose');
    const cut = boxes(section).some((box) =>
      [...box.children].some((el) => el instanceof HTMLElement && el.tagName !== 'CANVAS' && el.offsetTop + el.offsetHeight > box.clientHeight + 1),
    );
    section.toggleAttribute('data-loose', cut);
  }
}

export function palette(): Palette {
  if (!colours) {
    const style = getComputedStyle(root);
    const read = (name: string) => style.getPropertyValue(`--${name}`).trim();
    colours = {
      teal: read('teal'),
      violet: read('violet'),
      ochre: read('ochre'),
      madder: read('madder'),
      ink: read('ink'),
      soft: read('soft'),
      line: read('line'),
      paper: read('paper'),
      sheet: read('sheet'),
    };
  }
  return colours;
}

/** A drawing that breaks goes back to its plain layout, alone. */
function run(el: Element): void {
  try {
    draws.get(el)?.();
  } catch (error) {
    draws.delete(el);
    followers.delete(el);
    el.removeAttribute('data-ready');
    el.setAttribute('data-failed', '');
    // The pages ship without inline styles, so every one of them was set by a scene.
    for (const changed of el.querySelectorAll('[style]')) changed.removeAttribute('style');
    console.error('A drawing stopped', el, error);
  }
}

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visible.add(entry.target);
        run(entry.target);
      } else visible.delete(entry.target);
    }
  },
  { rootMargin: '150px' },
);

/** Redraw while on screen. Use only scroll position and settings. */
export function onFrame(el: Element, draw: Draw): void {
  draws.set(el, draw);
  watcher.observe(el);
}

/** Follow the mouse while on screen, without drawing again. */
export function onMouse(el: Element, follow: Draw): void {
  followers.set(el, follow);
}

/** Tilts a finished drawing away from the mouse. */
export function lean(canvas: HTMLElement, amount: number): void {
  const flat = !view.tiltX && !view.tiltY;
  canvas.style.transform = flat ? '' : `perspective(75rem) rotateX(${-view.tiltY * amount}rad) rotateY(${view.tiltX * amount}rad)`;
}

function catchUp(): void {
  const [el] = stale;
  if (!el) return;
  stale.delete(el);
  // One that came into view in the meantime has already been drawn.
  if (!visible.has(el)) run(el);
  setTimeout(catchUp);
}

/** Redraw what is on screen, then the rest, so a tap answers at once. */
export function refresh(): void {
  colours = null;
  const resting = stale.size === 0;
  for (const el of draws.keys()) {
    if (visible.has(el)) run(el);
    else stale.add(el);
  }
  if (resting) setTimeout(catchUp);
}

/** However often it is asked, the work runs once before the next frame. */
function oncePerFrame(work: Draw): Draw {
  let due = false;
  return () => {
    if (due) return;
    due = true;
    requestAnimationFrame(() => {
      due = false;
      work();
    });
  };
}

export const repaint = oncePerFrame(() => {
  for (const el of visible) run(el);
});
const followMouse = oncePerFrame(() => {
  for (const el of visible) followers.get(el)?.();
});

/** How far a tall section has been scrolled through, from 0 to 1. */
export function through(el: HTMLElement): number {
  return clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - innerHeight));
}

/** 0 at the bottom of the window, 1 after rising by `share` of it. */
export function entering(el: Element, share = 0.6): number {
  return clamp((innerHeight - el.getBoundingClientRect().top) / (innerHeight * share));
}

export function arriving(el: Element): number {
  const { top, height } = el.getBoundingClientRect();
  return arrived(top, height, innerHeight);
}

export function fit(canvas: HTMLCanvasElement): { c: CanvasRenderingContext2D; w: number; h: number } | null {
  const c = canvas.getContext('2d');
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!c || !w || !h) return null;
  // Lighter while scrolling, sharp once the page rests.
  const density = view.moving ? 1 : Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(w * density);
  const height = Math.round(h * density);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, w, h);
  // Every drawing starts with the same pen, so it cannot depend on the one before it.
  c.lineWidth = 1;
  return { c, w, h };
}

export function setStopped(value: boolean): void {
  stopped = value;
  applyMotion();
}

export const isStopped = (): boolean => stopped;

export const systemIsCalm = (): boolean => reduced.matches;

function applyMotion(): void {
  root.dataset.motion = stopped || view.printing || reduced.matches ? 'off' : 'on';
  view.tiltX = 0;
  view.tiltY = 0;
  for (const follow of followers.values()) follow();
  checkRoom();
  refresh();
}

export function start(): void {
  addEventListener(
    'scroll',
    () => {
      view.moving = true;
      clearTimeout(restTimer);
      restTimer = window.setTimeout(() => {
        view.moving = false;
        repaint();
      }, 140);
      repaint();
    },
    { passive: true },
  );
  const measure = oncePerFrame(() => {
    checkRoom();
    refresh();
  });
  addEventListener('resize', measure);
  // Heading size changes with fonts, text size or width.
  const sizes = new ResizeObserver(measure);
  for (const heading of all('.pin :is(h1, h2)')) sizes.observe(heading);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !motion()) return;
    view.tiltX = e.clientX / innerWidth - 0.5;
    view.tiltY = e.clientY / innerHeight - 0.5;
    followMouse();
  });
  reduced.addEventListener('change', applyMotion);
  // The print starts right after this event, so draw at once.
  for (const event of ['beforeprint', 'afterprint'] as const)
    addEventListener(event, () => {
      view.printing = event === 'beforeprint';
      applyMotion();
      for (const el of draws.keys()) run(el);
    });
  void document.fonts.ready.then(repaint);
}
