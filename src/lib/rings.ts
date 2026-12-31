export type InkName = 'teal' | 'violet' | 'ochre' | 'madder';

export interface RingSpec {
  /** One lobe per test case. */
  readonly lobes: number;
  /** Lobes left open, counted from 0. */
  readonly misses: readonly number[];
  readonly from: InkName;
  readonly to: InkName;
}

// 25 tickets in an unpublished order, so the gaps are spaced evenly.
export const RINGS = {
  aiops: { lobes: 25, misses: [4, 11, 18], from: 'teal', to: 'violet' },
  // The model lost none that keyword search had, so its gaps are here too.
  keyword: { lobes: 25, misses: [1, 4, 6, 9, 11, 14, 16, 18, 21, 23], from: 'ochre', to: 'violet' },
  homelab: { lobes: 20, misses: [], from: 'violet', to: 'ochre' },
  syracuse: { lobes: 35, misses: [], from: 'ochre', to: 'teal' },
  identity: { lobes: 4, misses: [], from: 'violet', to: 'teal' },
  finops: { lobes: 30, misses: [], from: 'teal', to: 'ochre' },
  // In the order of the published list, where the two false warnings are number 21 and 23.
  guard: { lobes: 25, misses: [20, 22], from: 'violet', to: 'teal' },
  unknown: { lobes: 24, misses: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], from: 'teal', to: 'violet' },
} as const satisfies Record<string, RingSpec>;

export type RingId = keyof typeof RINGS;

/** SVG path for one lobe in a unit ring. The others are rotated copies. */
export function lobePaths(lobes: number, inner: number, outer: number, strands: number, steps = 14): string[] {
  const mid = (inner + outer) / 2;
  const amp = (outer - inner) / 2;
  return Array.from({ length: strands }, (_, k) => {
    const phase = (k / strands) * Math.PI * 2;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const a = ((i / steps) * Math.PI * 2) / lobes;
      const swell = 0.16 + 0.84 * Math.abs(Math.sin((lobes * a) / 2));
      const r = mid + amp * swell * Math.sin(phase + lobes * a);
      return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
    });
    return `M${points.join('L')}`;
  });
}

/** The two edges of a lobe, used to outline a missed case. */
export function lobeOutline(lobes: number, inner: number, outer: number, steps = 18): string {
  const mid = (inner + outer) / 2;
  const amp = (outer - inner) / 2;
  const edge = (side: 1 | -1) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = ((i / steps) * Math.PI * 2) / lobes;
      const r = mid + side * amp * (0.16 + 0.84 * Math.sin((lobes * a) / 2));
      return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
    }).join('L');
  return `M${edge(1)}M${edge(-1)}`;
}
