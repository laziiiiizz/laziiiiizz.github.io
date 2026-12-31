import { RINGS } from '../lib/rings';
import { clamp, ease, mix, span } from '../lib/scroll';
import { all, one } from './dom';
import { fit, lean, onFrame, onMouse, pinned, through, view } from './frame';
import { drawRing } from './ring';

// Each ring's place in the seal, and its column once they split up.
const PARTS = [
  { id: 'aiops', inner: 0.42, outer: 0.7, column: 0, leanX: 0.6, leanY: 0.25, spin: -0.9 },
  { id: 'homelab', inner: 0.13, outer: 0.4, column: 1, leanX: -0.65, leanY: 0, spin: 1.2 },
  { id: 'syracuse', inner: 0.72, outer: 1, column: 2, leanX: 0.5, leanY: -0.35, spin: 0.6 },
] as const;

/** Space between a separated ring and its label. */
const GAP = 36;
/** Extra canvas past the window, same as in the stylesheet. */
const BLEED = 48;
/** Half the free column beside each result on a phone, less a small margin. */
const SMALL = 42;

export function initSeal(): void {
  const section = one('[data-seal]');
  const stage = one('.stage', section);
  const scene = one('.scene', section);
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const intro = one('.intro', section);
  const claim = one('.claim', section);
  const how = one('.how', section);
  const trio = one('.trio', section);
  const results = all('article', trio);
  const bar = one('.bar');
  const narrow = () => getComputedStyle(scene).position === 'sticky';

  const show = (el: HTMLElement, amount: number) => {
    el.style.opacity = String(amount);
    el.style.pointerEvents = amount > 0.5 ? '' : 'none';
  };
  // Focus can land on faded text, so scroll to where it shows.
  for (const [el, share] of [
    [intro, 0],
    [trio, 0.95],
  ] as const)
    el.addEventListener('focusin', () => {
      if (!pinned(section) || Number(el.style.opacity || 1) > 0.9) return;
      const top = section.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (section.offsetHeight - innerHeight) * share, behavior: 'instant' });
    });

  /** On a phone the introduction scrolls by first, so the rings start to turn with it. */
  const drawNarrow = () => {
    const start = intro.offsetTop + intro.offsetHeight;
    const gone = -stage.getBoundingClientRect().top;
    const p = clamp((gone - start) / Math.max(1, stage.offsetHeight - start - scene.offsetHeight));
    const near = clamp(gone / start);
    // A turned tablet still carries the positions of the wide layout.
    for (const el of [canvas, intro, trio]) el.removeAttribute('style');
    show(claim, 1 - span(p, 0.08, 0.2));
    show(how, span(p, 0.6, 0.75));
    show(trio, span(p, 0.6, 0.75));
    const page = fit(canvas);
    if (!page) return;
    // The two captions mark the top and the bottom of the seal.
    const big = (claim.offsetTop - how.offsetTop) / 2.04;
    const centre = how.offsetTop + big * 1.02;
    for (const [i, part] of PARTS.entries()) {
      const row = results[i];
      if (!row) continue;
      const go = ease(span(p, 0.06 + i * 0.06, 0.64 + i * 0.06));
      const swing = Math.sin(go * Math.PI);
      drawRing(
        page.c,
        mix(page.w / 2, trio.offsetLeft + SMALL + 2, go),
        mix(centre, trio.offsetTop + row.offsetTop + row.offsetHeight / 2, go),
        mix(big * part.inner, SMALL * 0.42, go),
        mix(big * part.outer, SMALL, go),
        RINGS[part.id],
        {
          turn: part.spin * (near + p),
          leanX: part.leanX * swing,
          leanY: part.leanY * swing,
          strands: view.moving ? 8 : Math.round(mix(16, 12, go)),
          weight: view.moving ? 1.1 : 0.8,
        },
      );
    }
  };

  let apart = 0;
  const follow = () => lean(canvas, mix(0.4, 0.12, apart));
  onMouse(section, follow);

  onFrame(section, () => {
    if (!pinned(section)) {
      for (const el of [canvas, intro, claim, how, trio]) el.removeAttribute('style');
      return;
    }
    if (narrow()) {
      drawNarrow();
      return;
    }
    const p = through(section);
    const labels = trio.offsetHeight;
    show(intro, 1 - span(p, 0.05, 0.15));
    show(claim, span(p, 0.13, 0.23) * (1 - span(p, 0.5, 0.6)));
    show(how, span(p, 0.61, 0.73));
    show(trio, span(p, 0.61, 0.73));
    const page = fit(canvas);
    if (!page) return;
    const { c } = page;
    const w = page.w - BLEED * 2;
    const h = page.h - BLEED * 2;
    c.translate(BLEED, BLEED);
    apart = ease(span(p, 0.04, 0.72));
    const swing = Math.sin(apart * Math.PI);
    const big = Math.min(h * 0.5, w * 0.34);
    const cx = w - big * 0.72;
    const cy = (h + bar.offsetHeight) / 2;
    const edge = clamp(w * 0.05, 20, 80);
    const column = (w - edge * 2) / 3;
    const top = how.offsetTop + how.offsetHeight;
    const small = Math.min(column * 0.47, (h - top - labels - GAP - 48) / 2);
    const row = top + (h - top - labels - GAP) / 2;
    trio.style.translate = `0 ${row + small + GAP - trio.offsetTop}px`;
    canvas.style.transformOrigin = `${BLEED + mix(cx, w / 2, apart)}px ${BLEED + mix(cy, row, apart)}px`;
    follow();
    for (const part of PARTS)
      drawRing(
        c,
        mix(cx, edge + column * (part.column + 0.5), apart),
        mix(cy, row, apart),
        mix(big * part.inner, small * 0.42, apart),
        mix(big * part.outer, small, apart),
        RINGS[part.id],
        {
          turn: (part.column - 1) * 0.5 * apart,
          leanX: part.leanX * swing,
          leanY: part.leanY * swing,
          strands: view.moving ? 10 : 24,
          weight: view.moving ? 1.3 : 0.8,
        },
      );
  });
}
