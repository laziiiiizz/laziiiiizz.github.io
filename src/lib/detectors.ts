// Eight of ContextGuard's 200+ rules, from engine/detectors.
export type Response = 'ask' | 'mask' | 'warn';

interface Span {
  readonly start: number;
  readonly end: number;
}

export interface Finding extends Span {
  readonly label: string;
  readonly response: Response;
}

interface Rule {
  readonly label: string;
  readonly response: Response;
  readonly pattern: RegExp;
  readonly accept?: (match: string) => boolean;
  /** Only count a value that stands close to one of these words. */
  readonly near?: RegExp;
}

/** Characters searched on each side of such a word. */
const WINDOW = 150;

const CARD_NETWORKS: readonly RegExp[] = [
  /^4\d{12}(?:\d{3}){0,2}$/,
  /^(?:5[1-5]\d{2}|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)\d{12}$/,
  /^3[47]\d{13}$/,
  /^6(?:011|5\d{2}|4[4-9]\d)\d{12}$/,
  /^3(?:0[0-5]|[68]\d)\d{11}$/,
  /^(?:2131|1800|35\d{3})\d{11}$/,
];

/** A card number needs a real network's prefix and length, and a valid Luhn checksum. */
export function isCard(text: string): boolean {
  const digits = text.replace(/[ -]/g, '');
  return CARD_NETWORKS.some((n) => n.test(digits)) && luhn(digits);
}

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

const HIDDEN = '[email hidden]';

const SERVER_WORDS =
  /\b(?:server|host(?:name)?|prod(?:uction)?|database|db|ssh|deploy(?:ed|ment)?|endpoint|internal|backend|cluster|instance|vpc|subnet|gateway|k8s|kubernetes|docker|container|vm|node)\b/gi;
const PRIVATE_ADDRESS =
  /\b(?:10(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}|172\.(?:1[6-9]|2\d|3[01])(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){2}|192\.168(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){2})\b/g;

const RULES: readonly Rule[] = [
  { label: 'AWS access token', response: 'ask', pattern: /\b(?:A3T[A-Z0-9]|AKIA|ASIA|ABIA|ACCA)[A-Z2-7]{16}\b/g },
  { label: 'GitHub access token', response: 'ask', pattern: /ghp_[0-9a-zA-Z]{36}/g },
  { label: 'Private key', response: 'ask', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { label: 'Credit card number', response: 'ask', pattern: /\b(?:\d[ -]?){12,18}\d\b/g, accept: isCard },
  { label: 'Social Security number', response: 'ask', pattern: /\b(?!000|666|9\d\d)[0-8]\d{2}[- ](?!00)\d{2}[- ](?!0000)\d{4}\b/g },
  { label: 'Email address', response: 'mask', pattern: /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,255}\.[A-Za-z]{2,24}/g },
  { label: 'Internal IP address', response: 'warn', pattern: PRIVATE_ADDRESS, near: SERVER_WORDS },
  { label: 'Social Security number', response: 'warn', pattern: /\b(?!000|666|9\d\d)[0-8]\d{2}(?!00)\d{2}(?!0000)\d{4}\b/g, near: /\b(?:ssn|social security)\b/gi },
];

export const ADVICE: Record<Response, string> = { ask: 'Stops and asks', mask: 'Hidden before sending', warn: 'Warns you' };

/** The first value near each word. Long values can wrap, so skip breaks. */
function nearby(text: string, words: RegExp, pattern: RegExp): Span[] {
  return [...text.matchAll(words)].flatMap((word) => {
    const places: number[] = [];
    const end = Math.min(text.length, word.index + word[0].length + WINDOW);
    for (let i = Math.max(0, word.index - WINDOW); i < end; i++) if (!/[\r\n]/.test(text.charAt(i))) places.push(i);
    const [hit] = places
      .map((i) => text.charAt(i))
      .join('')
      .matchAll(pattern);
    return hit ? [{ start: places[hit.index] ?? 0, end: (places[hit.index + hit[0].length - 1] ?? 0) + 1 }] : [];
  });
}

export function scan(text: string): Finding[] {
  const found: Finding[] = [];
  for (const { label, response, pattern, accept, near } of RULES) {
    const spans = near
      ? nearby(text, near, pattern)
      : [...text.matchAll(pattern)].filter((m) => !accept || accept(m[0])).map((m) => ({ start: m.index, end: m.index + m[0].length }));
    for (const { start, end } of spans) if (!found.some((f) => start < f.end && end > f.start)) found.push({ label, response, start, end });
  }
  return found.sort((a, b) => a.start - b.start);
}

export interface Piece {
  readonly text: string;
  readonly response?: Response;
}

/** The message as the app shows it: plain runs, and the runs a rule matched. */
export function pieces(text: string, findings: readonly Finding[]): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const { start, end, response } of findings) {
    out.push({ text: text.slice(at, start) }, { text: response === 'mask' ? HIDDEN : text.slice(start, end), response });
    at = end;
  }
  return [...out, { text: text.slice(at) }].filter((p) => p.text);
}
