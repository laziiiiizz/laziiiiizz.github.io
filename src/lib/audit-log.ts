export type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json };

export interface AuditEvent {
  readonly seq: number;
  readonly at: string;
  readonly kind: string;
  readonly data: { readonly [key: string]: Json };
  readonly prev: string;
  readonly digest: string;
}

const GENESIS = '0'.repeat(64);

const ascii = (text: string): string =>
  JSON.stringify(text).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** Sorted keys, no spaces, ASCII only, like the lab's Python code. */
export function canonical(value: Json): string {
  if (typeof value === 'string') return ascii(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as { readonly [key: string]: Json });
    entries.sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${ascii(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

async function digestOf(event: Omit<AuditEvent, 'digest'>): Promise<string> {
  const { seq, at, kind, data, prev } = event;
  const bytes = new TextEncoder().encode(canonical({ seq, at, kind, data, prev }));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Recompute the chain from its contents. Each digest covers the one before it. */
export async function rebuild(events: readonly AuditEvent[]): Promise<AuditEvent[]> {
  const out: AuditEvent[] = [];
  for (const event of events) {
    const prev = out.at(-1)?.digest ?? GENESIS;
    out.push({ ...event, prev, digest: await digestOf({ ...event, prev }) });
  }
  return out;
}

/** For each entry: does the stored digest still match? */
export async function verify(events: readonly AuditEvent[]): Promise<boolean[]> {
  const fresh = await rebuild(events);
  return events.map((e, i) => e.digest === fresh[i]?.digest);
}
