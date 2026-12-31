import run from '../data/recorded-run.json';
import { rebuild, verify, type AuditEvent, type Json } from '../lib/audit-log';
import { all, one, say, speakAfterUse } from './dom';

const recorded = run as unknown as readonly AuditEvent[];

/** Replace one value along a path such as ["payments", 0, "status"]. */
function withValue(data: Json, path: readonly string[], value: string): Json {
  const [key, ...rest] = path;
  if (key === undefined) return value;
  if (Array.isArray(data)) return data.map((item: Json, i) => (String(i) === key ? withValue(item, rest, value) : item));
  if (data !== null && typeof data === 'object') {
    const map = data as { readonly [k: string]: Json };
    return { ...map, [key]: withValue(map[key] ?? null, rest, value) };
  }
  return data;
}

export function initForge(): void {
  const section = one('[data-forge]');
  const inputs = all<HTMLInputElement>('input', section);
  const rows = all('[data-row]', section);
  const status = one('[data-say]', section);
  speakAfterUse(section, status);
  const original = inputs.map((i) => i.value);
  let stored: readonly AuditEvent[] = recorded;
  let ticket = 0;

  const edited = (): AuditEvent[] =>
    stored.map((event, i) => {
      const input = inputs[i];
      if (!input) return event;
      return { ...event, data: withValue(event.data, (input.dataset.path ?? '').split('.'), input.value) as AuditEvent['data'] };
    });

  async function check(message?: string): Promise<void> {
    const mine = ++ticket;
    const now = edited();
    const ok = await verify(now);
    if (mine !== ticket) return;
    const broken = ok.filter((v) => !v).length;
    rows.forEach((row, i) => {
      row.classList.toggle('is-broken', !ok[i]);
      say(one('[data-hash]', row), (now[i]?.digest ?? '').slice(0, 16));
      say(one('[data-state]', row), ok[i] ? 'Matches' : 'Does not match');
    });
    say(
      status,
      message ??
        (broken
          ? `You changed the log. ${broken} of ${ok.length} entries no longer match, because each hash includes the one before it.`
          : `All ${ok.length} entries match the hashes the lab recorded. Change any value above.`),
    );
  }

  for (const input of inputs) {
    input.readOnly = false;
    input.addEventListener('input', () => void check());
  }
  one<HTMLButtonElement>('[data-back]', section).addEventListener('click', () => {
    inputs.forEach((input, i) => (input.value = original[i] ?? ''));
    stored = recorded;
    void check();
  });
  one<HTMLButtonElement>('[data-rebuild]', section).addEventListener('click', () => {
    void (async () => {
      const mine = ++ticket;
      const rebuilt = await rebuild(edited());
      // Something else was typed or pressed in the meantime.
      if (mine !== ticket) return;
      stored = rebuilt;
      const changed = stored.at(-1)?.digest !== recorded.at(-1)?.digest;
      await check(
        changed
          ? 'Every entry matches again, and the forgery is hidden. This is the real limit of the log: it is not signed, so someone with full access to the database could do this.'
          : 'Nothing to hide yet. Change a value first, then rebuild.',
      );
    })();
  });
  void check();
}
