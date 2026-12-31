import { mix, span } from './scroll';

export interface ForkShape {
  readonly width: number;
  /** Height where the bundle starts, and the heights of the two rows it runs to. */
  readonly start: number;
  readonly chosen: number;
  readonly other: number;
  readonly strands: number;
}

const STEPS = 48;
const smooth = (u: number) => u * u * (3 - 2 * u);

/** A bundle that splits: half to the option taken, half to the other. */
export function forkPaths({ width, start, chosen, other, strands }: ForkShape): { chosen: string[]; other: string[] } {
  const strand = (k: number, total: number, target: number, end: number) => {
    const phase = (k / total) * Math.PI * 2;
    const points = Array.from({ length: STEPS + 1 }, (_, i) => {
      const x = (i / STEPS) * end;
      const apart = smooth(span(x / width, 0.6, 0.94));
      const woven = start + 9 * Math.sin(phase + (x / width) * Math.PI * 5);
      const lane = target + ((k % strands) - (strands - 1) / 2) * 1.7;
      return `${x.toFixed(1)} ${mix(woven, lane, apart).toFixed(1)}`;
    });
    return `M${points.join('L')}`;
  };
  // Neighbours in the weave go different ways, so the bundle visibly unpicks itself.
  return {
    chosen: Array.from({ length: strands }, (_, k) => strand(k * 2, strands * 2, chosen, width)),
    other: Array.from({ length: strands }, (_, k) => strand(k * 2 + 1, strands * 2, other, width * 0.94)),
  };
}
