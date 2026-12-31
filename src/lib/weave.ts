import data from '../data/identity-checks.json';
import { replay } from './membership';
import { clamp, ease, mix, span } from './scroll';

export type Band = 'initiate' | 'approve' | 'none' | 'left';

export const BANDS: Record<Band, { from: number; to: number; label: string; short: string }> = {
  initiate: { from: 0.09, to: 0.19, label: 'May enter payments: 5', short: 'May enter: 5' },
  approve: { from: 0.32, to: 0.44, label: 'May approve payments: 6, then 5', short: 'May approve: 6, then 5' },
  none: { from: 0.57, to: 0.86, label: 'No payment access', short: 'No access' },
  left: { from: 0.95, to: 0.98, label: 'Left the company: 2', short: 'Left: 2' },
};
export const REVOKED = 'E1012';

export interface Thread {
  readonly id: string;
  readonly stops: readonly number[];
  readonly band: Band;
}

/** Share of the time a thread waits after a check before it moves. */
export const TURN = 0.15;

/** Height of a thread between two checks. */
export function heightAt(stops: readonly number[], t: number): number {
  const first = stops[0] ?? 0;
  if (t <= 0) return mix(0.5 + (first - 0.5) * 0.12, first, ease(clamp(t + 1)));
  const i = Math.min(2, Math.floor(t));
  return mix(stops[i] ?? 0, stops[i + 1] ?? 0, ease(span(t - i, TURN, 1)));
}

/** Height of every thread at each check, as a share of the drawing. */
export function weave(returned: boolean): Thread[] {
  const steps = replay(returned ? 'hr' : 'midpoint');
  const bandAt = (p: (typeof data.people)[number], check: number): Band => {
    if (!p.active) return 'left';
    if (returned && p.id === REVOKED && steps[check]?.member) return 'approve';
    return p.groups[check] as Band;
  };
  const rows = data.times.map((_, check) => {
    const heights = new Map<string, number>();
    for (const [band, { from, to }] of Object.entries(BANDS)) {
      const members = data.people.filter((p) => bandAt(p, check) === band);
      members.forEach((p, i) => heights.set(p.id, mix(from, to, members.length > 1 ? i / (members.length - 1) : 0.5)));
    }
    return heights;
  });
  return data.people.map((p) => ({ id: p.id, stops: rows.map((r) => r.get(p.id) ?? 0), band: bandAt(p, 0) }));
}
