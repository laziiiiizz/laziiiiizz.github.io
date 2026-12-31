export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));

/** Share of the range a..b that p has covered, from 0 to 1. */
export const span = (p: number, a: number, b: number): number => clamp((p - a) / (b - a));

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * How far something has come in, for a box with this top and height in a window this high.
 * 0 when its top enters, 1 once its middle has passed the lowest fifth, so it also completes at the end of a page.
 */
export const arrived = (top: number, height: number, room: number): number => clamp((room - top) / (height / 2 + room * 0.2));

export const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
