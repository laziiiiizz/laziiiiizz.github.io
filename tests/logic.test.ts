import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import run from '../src/data/recorded-run.json';
import drill from '../src/data/drill.json';
import { EVIDENCE } from '../src/data/evidence';
import { canonical, rebuild, verify, type AuditEvent } from '../src/lib/audit-log';
import { cleanup, missingTags, type Disk } from '../src/lib/cleanup';
import { isCard, pieces, scan } from '../src/lib/detectors';
import { forkPaths } from '../src/lib/fork';
import { checkStep, stepText } from '../src/lib/kinematics';
import { replay } from '../src/lib/membership';
import { authorize } from '../src/lib/policy';
import { RINGS, lobeOutline, lobePaths } from '../src/lib/rings';
import { arrived, ease, span } from '../src/lib/scroll';
import { BANDS, heightAt, REVOKED, TURN, weave } from '../src/lib/weave';

const events = run as unknown as AuditEvent[];

describe('recorded audit log', () => {
  it('reproduces every digest the lab wrote', async () => {
    const fresh = await rebuild(events);
    expect(fresh.map((e) => e.digest)).toEqual(events.map((e) => e.digest));
    expect(fresh).toHaveLength(8);
  });

  it.each(events.map((e) => e.seq))('breaks entry %i and everything after it when edited', async (seq) => {
    const forged = events.map((e) => (e.seq === seq ? { ...e, data: { ...e.data, note: 'edited' } } : e));
    expect(await verify(forged)).toEqual(events.map((e) => e.seq < seq));
  });

  it('escapes text the way Python does', () => {
    expect(canonical({ b: 'é😀', a: 1 })).toBe('{"a":1,"b":"\\u00e9\\ud83d\\ude00"}');
  });
});

describe('policy', () => {
  it('never blames a runbook when there is none', () => {
    expect(authorize('payment_not_received', 'draft_reply', null)).toEqual({ tier: 2, executable: false, requiresApproval: false, because: 'no-runbook' });
  });
  it('lets a trace request run after one approval', () => {
    expect(authorize('payment_not_received', 'trace_request', 'payment_not_received')).toMatchObject({ tier: 1, executable: true, requiresApproval: true });
  });
  it('takes the stricter side when the model and the runbook disagree', () => {
    expect(authorize('payment_not_received', 'draft_reply', 'sanctions_hold')).toMatchObject({ tier: 2, executable: false, because: 'runbook' });
  });
  it('never runs a money movement, and treats a missing runbook as strict', () => {
    expect(authorize('missed_cutoff', 'release_payment', 'missed_cutoff').executable).toBe(false);
    expect(authorize('missed_cutoff', 'draft_reply', null).tier).toBe(2);
  });
  it('keeps lookups free', () => {
    expect(authorize('sanctions_hold', 'lookup', null).tier).toBe(0);
  });
});

describe('position check', () => {
  it('allows top speed plus two position errors', () => {
    expect(checkStep(585.2, 1).plausible).toBe(true);
    expect(checkStep(585.3, 1).plausible).toBe(false);
  });
  it('rejects a gap of zero', () => {
    expect(() => checkStep(10, 0)).toThrow(RangeError);
  });
  it('shows its arithmetic', () => {
    expect(stepText(4000, 4)).toEqual({ verdict: 'Flagged: too far, too soon', working: '4,000 m in 4 s is 1,000 m/s. The limit is 400 × 4 + 2 × 92.6 = 1,785 m.' });
    expect(stepText(1700, 4).verdict).toBe('Believable');
  });
});

describe('detectors', () => {
  const labels = (t: string) => scan(t).map((f) => f.label);
  it('finds synthetic secrets', () => {
    expect(labels('AKIAIOSFODNN7EXAMPLE and 4242 4242 4242 4242 and 123-45-6789')).toEqual(['AWS access token', 'Credit card number', 'Social Security number']);
  });
  it('ignores numbers that fail the checksum, the network or the SSN rules', () => {
    expect(isCard('4242 4242 4242 4241')).toBe(false);
    expect(isCard('9999 9999 9999 9995')).toBe(false);
    expect(labels('order 1234567890123, 000-12-3456, 912-34-5678')).toEqual([]);
  });
  it('needs a nearby word before warning about an address', () => {
    expect(labels('10.20.1.10')).toEqual([]);
    expect(labels('database on 10.20.1.10')).toEqual(['Internal IP address']);
    expect(labels('database on 10.300.1.10')).toEqual([]);
    expect(labels(`database ${'x '.repeat(80)} 10.20.1.10`)).toEqual([]);
  });
  it('counts nine digits in a row only near the words, and only warns', () => {
    expect(scan('SSN 123456789').map((f) => [f.label, f.response])).toEqual([['Social Security number', 'warn']]);
    expect(labels('order 123456789')).toEqual([]);
  });
  it('masks only what may be masked', () => {
    const t = 'mail ana@example.com about 123-45-6789';
    const shown = pieces(t, scan(t));
    expect(shown.map((p) => p.text).join('')).toBe('mail [email hidden] about 123-45-6789');
    expect(shown.map((p) => p.response)).toEqual([undefined, 'mask', undefined, 'ask']);
  });
  it('gives the text back unchanged when nothing is hidden', () => {
    for (const t of ['', 'plain words', '123-45-6789', '<b>123-45-6789</b> twice 123-45-6789']) expect(pieces(t, scan(t)).map((p) => p.text).join('')).toBe(t);
  });
});

describe('cleanup', () => {
  const disk: Disk = { id: 'a', attached: false, protect: false, dueDay: null, deleted: false };
  it('marks first and deletes a day later', () => {
    const marked = cleanup(disk, 0);
    expect(marked).toMatchObject({ dueDay: 1, deleted: false });
    expect(cleanup(marked, 0).deleted).toBe(false);
    expect(cleanup(marked, 1).deleted).toBe(true);
  });
  it('spares protected, attached and stale-marked disks', () => {
    expect(cleanup({ ...disk, dueDay: 1, protect: true }, 2)).toMatchObject({ dueDay: null, deleted: false });
    expect(cleanup({ ...disk, dueDay: 1, attached: true }, 2)).toMatchObject({ dueDay: null, deleted: false });
    expect(cleanup({ ...disk, dueDay: 1 }, 9)).toMatchObject({ dueDay: 10, deleted: false });
  });
  it('names the missing tags', () => {
    expect(missingTags(new Set(['env']))).toEqual(['owner', 'cost-center']);
  });
});

describe('group ownership', () => {
  it('shows access coming back only when HR decides', () => {
    expect(replay('hr').map((s) => s.member)).toEqual([true, false, true, true]);
    expect(replay('midpoint').map((s) => s.member)).toEqual([true, false, false, false]);
  });
  it('draws every person inside the right band at every check', () => {
    const within = (height: number, band: keyof typeof BANDS) => height >= BANDS[band].from && height <= BANDS[band].to;
    for (const returned of [false, true]) {
      const threads = weave(returned);
      expect(threads).toHaveLength(50);
      for (let check = 0; check < 4; check++) {
        const heights = threads.map((t) => t.stops[check] ?? -1);
        expect(new Set(heights).size).toBe(50);
        expect(heights.every((h) => Object.keys(BANDS).some((b) => within(h, b as keyof typeof BANDS)))).toBe(true);
      }
      const revoked = threads.find((t) => t.id === REVOKED);
      expect(revoked?.stops.map((h) => within(h, 'approve'))).toEqual(replay(returned ? 'hr' : 'midpoint').map((s) => s.member));
    }
  });
});

describe('threads between the checks', () => {
  const threads = weave(false);
  const revoked = threads.find((t) => t.id === REVOKED)?.stops ?? [];
  const inside = (height: number, band: keyof typeof BANDS) => height >= BANDS[band].from && height <= BANDS[band].to;
  it('stand at their recorded place at every check', () => {
    for (const { id, stops } of threads) stops.forEach((height, check) => expect(heightAt(stops, check), id).toBeCloseTo(height, 9));
  });
  it('stay in place just after a check and have arrived by the next one', () => {
    expect(heightAt(revoked, TURN)).toBe(revoked[0]);
    expect(heightAt(revoked, 0.5)).toBeGreaterThan(revoked[0] ?? 1);
    expect(inside(heightAt(revoked, 0.7), 'approve')).toBe(false);
    expect(inside(heightAt(revoked, 0.999), 'none')).toBe(true);
  });
  it('never jump', () => {
    for (const { id, stops } of [...threads, ...weave(true)])
      for (let t = -1; t < 3; t += 0.01) expect(Math.abs(heightAt(stops, t + 0.01) - heightAt(stops, t)), `${id} at ${t.toFixed(2)}`).toBeLessThan(0.02);
  });
});

describe('drawings match the results', () => {
  it('has one lobe per case and one gap per miss', () => {
    expect([RINGS.aiops.lobes, RINGS.aiops.misses.length]).toEqual([25, 3]);
    expect([RINGS.homelab.lobes, RINGS.syracuse.lobes, RINGS.finops.lobes]).toEqual([20, 35, 30]);
    expect([RINGS.keyword.lobes, RINGS.keyword.misses.length]).toEqual([25, 10]);
  });
  it('agrees with the evidence register', () => {
    for (const [ring, row] of [['aiops', 'aiops-final'], ['syracuse', 'syr-jumps'], ['homelab', 'home-drill'], ['guard', 'guard-quiet']] as const) {
      const [passed, total] = (/(\d+) of (\d+)/.exec(EVIDENCE[row].result) ?? []).slice(1).map(Number);
      expect([row, RINGS[ring].lobes, RINGS[ring].lobes - RINGS[ring].misses.length]).toEqual([row, total, passed]);
    }
  });
  it('opens the model’s three gaps in the keyword ring too, because it lost no ticket keyword search got right', () => {
    expect(RINGS.aiops.misses.every((m) => (RINGS.keyword.misses as readonly number[]).includes(m))).toBe(true);
  });
  it('draws finite paths', () => {
    expect(lobePaths(25, 20, 40, 12).join('') + lobeOutline(25, 20, 40)).not.toMatch(/NaN|Infinity/);
  });
  it('replays 20 changes, each alert after its change, none slower than 21.5 s', () => {
    expect(drill).toHaveLength(20);
    const waits = drill.map((e) => e.a - e.t);
    expect(Math.min(...waits)).toBeGreaterThan(0);
    expect(Math.max(...waits)).toBeCloseTo(21.5, 1);
  });
});

describe('colours', () => {
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const read = (block: string) => Object.fromEntries([...block.matchAll(/--([a-z]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
  const light = read(/:root \{([^}]+)\}/.exec(css)?.[1] ?? '');
  const dark = read(/:root\[data-lamp='on'\] \{([^}]+)\}/.exec(css)?.[1] ?? '');
  const brightness = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a = '', b = '') => {
    const [hi = 0, lo = 0] = [brightness(a), brightness(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  it.each([['light', light], ['dark', dark]] as const)('can be read on both papers, %s', (_, inks) => {
    for (const paper of ['paper', 'sheet']) for (const ink of ['ink', 'soft', 'teal', 'violet', 'ochre', 'madder']) expect(contrast(inks[ink], inks[paper]), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe('decision drawing', () => {
  const { chosen, other } = forkPaths({ width: 368, start: 75, chosen: 29, other: 86, strands: 5 });
  const points = (path: string) => path.slice(1).split('L').map((p) => p.split(' ').map(Number) as [number, number]);
  it('starts as one bundle and ends beside the two rows', () => {
    const starts = [...chosen, ...other].map((p) => points(p)[0]?.[1] ?? NaN);
    expect(starts.every((y) => Math.abs(y - 75) <= 9)).toBe(true);
    const ends = (paths: string[]) => paths.map((p) => points(p).at(-1)?.[1] ?? NaN);
    expect(ends(chosen).every((y) => Math.abs(y - 29) <= 4)).toBe(true);
    expect(ends(other).every((y) => Math.abs(y - 86) <= 4)).toBe(true);
  });
  it('gives each option the same number of strands and stays inside its box', () => {
    expect([chosen.length, other.length]).toEqual([5, 5]);
    expect([...chosen, ...other].flatMap(points).every(([x, y]) => x >= 0 && x <= 368 && y >= 0 && y <= 150)).toBe(true);
  });
});

describe('scroll helpers', () => {
  it('clamps and stays symmetric', () => {
    expect([span(-1, 0, 1), span(2, 0, 1), span(0.5, 0, 1)]).toEqual([0, 1, 0.5]);
    expect(ease(0.25) + ease(0.75)).toBeCloseTo(1);
  });
  it('starts a drawing when it enters the window and completes it before the page ends', () => {
    expect(arrived(900, 300, 900)).toBe(0);
    expect(arrived(735, 300, 900)).toBe(0.5);
    expect(arrived(570, 300, 900)).toBe(1);
    // The last ring above a 160 px footer, on a tall and a low screen.
    for (const room of [1080, 844, 390]) expect(arrived(room - 160 - 240, 240, room), `${room} px`).toBe(1);
  });
});

describe('evidence register', () => {
  const rows = Object.entries(EVIDENCE);
  it('gives every row a public source, a date and a weak point', () => {
    for (const [id, row] of rows) {
      expect(row.url, id).toMatch(/^https:\/\/github\.com\/laziiiiizz\/[\w-]+\/(blob|tree|releases|actions|issues|pull)\b/);
      expect(row.date, id).toMatch(/^(\d{1,2}( to \d{1,2})? )?[A-Z][a-z]{2} 20\d\d$/);
      expect(row.weak.length, id).toBeGreaterThan(10);
    }
  });
  it('repeats no claim', () => {
    expect(new Set(rows.map(([, r]) => `${r.system} ${r.claim}`)).size).toBe(rows.length);
  });
});
