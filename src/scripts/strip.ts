import type { InkName } from '../lib/rings';
import { palette } from './frame';

/** A straight band of interlaced lines, the kind printed over the amount on a cheque. */
export function drawStrip(c: CanvasRenderingContext2D, length: number, breadth: number, share: number, from: InkName, to: InkName, strands = 14): void {
  const ink = palette();
  const shade = c.createLinearGradient(0, 0, length, 0);
  shade.addColorStop(0, ink[from]);
  shade.addColorStop(1, ink[to]);
  c.strokeStyle = shade;
  c.lineWidth = 0.9;
  // A whole number of waves, so the band ends as neatly as it starts.
  const wave = length / Math.max(1, Math.round(length / (breadth * 1.15)));
  const end = length * share;
  for (let k = 0; k < strands; k++) {
    const phase = (k / strands) * Math.PI * 2;
    c.beginPath();
    for (let x = 0; x <= end; x += 3) {
      const a = (x / wave) * Math.PI * 2;
      const swell = 0.3 + 0.7 * Math.abs(Math.sin(a / 2));
      c.lineTo(x, breadth / 2 + (breadth / 2 - 1) * swell * Math.sin(phase + a));
    }
    c.stroke();
  }
}
