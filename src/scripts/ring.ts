import { RINGS, type RingId, type RingSpec } from '../lib/rings';
import { clamp, span } from '../lib/scroll';
import { all } from './dom';
import { arriving, fit, lean, motion, onFrame, onMouse, palette, view } from './frame';

const TAU = Math.PI * 2;

export interface Pose {
  /** Share of the ring that has been drawn. */
  readonly drawn?: number;
  readonly turn?: number;
  /** Lean around the horizontal and vertical axes, in radians. */
  readonly leanX?: number;
  readonly leanY?: number;
  readonly strands?: number;
  readonly weight?: number;
}

export function drawRing(c: CanvasRenderingContext2D, x: number, y: number, inner: number, outer: number, spec: RingSpec, pose: Pose = {}): void {
  const { drawn = 1, turn = 0, leanX = 0, leanY = 0, strands = 22, weight = 0.75 } = pose;
  const { lobes, misses } = spec;
  const ink = palette();
  const missed = new Set(misses);
  const mid = (inner + outer) / 2;
  const amp = (outer - inner) / 2;
  // Long lines cost time, and nobody sees corners on a moving ring.
  const perLobe = view.moving ? 12 : outer > 260 ? 20 : 14;
  const steps = lobes * perLobe;
  const [sinX, cosX, sinY, cosY] = [Math.sin(leanX), Math.cos(leanX), Math.sin(leanY), Math.cos(leanY)];
  const eye = outer * 3.4;

  const place = (a: number, wave: number, move: boolean) => {
    const r = mid + amp * (0.16 + 0.84 * Math.abs(Math.sin((lobes * a) / 2))) * wave;
    const px = r * Math.cos(a + turn);
    const py = r * Math.sin(a + turn);
    const depth = py * sinX * cosY - px * sinY;
    const scale = eye / (eye + depth);
    const X = x + (px * cosY + py * sinX * sinY) * scale;
    const Y = y + py * cosX * scale;
    if (move) c.moveTo(X, Y);
    else c.lineTo(X, Y);
  };

  const shade = c.createConicGradient(turn, x, y);
  shade.addColorStop(0, ink[spec.from]);
  shade.addColorStop(0.5, ink[spec.to]);
  shade.addColorStop(1, ink[spec.from]);
  c.strokeStyle = shade;
  c.lineWidth = weight;
  for (let k = 0; k < strands; k++) {
    const phase = (k / strands) * TAU;
    const last = steps * clamp(drawn * 1.35 - (0.35 * k) / strands);
    let pen = false;
    c.beginPath();
    for (let i = 0; i <= last; i++) {
      if (missed.has(Math.floor(i / perLobe))) {
        pen = false;
        continue;
      }
      const a = (i / steps) * TAU;
      place(a, Math.sin(phase + lobes * a), !pen);
      pen = true;
    }
    c.stroke();
  }

  if (!missed.size || drawn < 0.8) return;
  c.strokeStyle = ink.madder;
  c.lineWidth = weight * 2.4;
  c.globalAlpha = span(drawn, 0.8, 1);
  for (const m of missed)
    for (const side of [1, -1]) {
      c.beginPath();
      for (let i = 0; i <= 20; i++) place(((m + i / 20) / lobes) * TAU, side, i === 0);
      c.stroke();
    }
  c.globalAlpha = 1;
}

const isRing = (id: string | undefined): id is RingId => id !== undefined && id in RINGS;

export function initRings(): void {
  for (const el of all('[data-ring]')) {
    const id = el.dataset.ring;
    if (!isRing(id)) continue;
    const canvas = document.createElement('canvas');
    el.append(canvas);
    const draws = el.dataset.ringMode === 'draw';
    onMouse(el, () => lean(canvas, 0.55));
    onFrame(el, () => {
      if (!motion()) return;
      const page = fit(canvas);
      if (!page) return;
      const { c, w } = page;
      const p = clamp(0.5 - (el.getBoundingClientRect().top + w / 2 - innerHeight / 2) / innerHeight);
      drawRing(c, w / 2, w / 2, w * 0.18, w * 0.47, RINGS[id], {
        drawn: draws ? arriving(el) : 1,
        turn: (p - 0.5) * 0.9,
        leanX: (p - 0.5) * 1.1,
        strands: view.moving ? 14 : 26,
        weight: view.moving ? 1.1 : 0.85,
      });
    });
  }
}
