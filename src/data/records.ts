/** One quoted line of a public file. `npm run links` compares them. */
export interface Quote {
  readonly file: string;
  readonly line: number;
  readonly text: string;
  readonly note: string;
}

export interface Recording {
  readonly repo: string;
  readonly folder: string;
  readonly quotes: readonly Quote[];
}

export const RECORDINGS = {
  alert: {
    repo: 'hybrid-homelab',
    folder: 'docs/evidence/detection-drill-2026-12-25',
    quotes: [
      { file: 'changes.csv', line: 23, text: 'U01,unauthorized,add,Payments-Initiate,E1030', note: 'The plan. Put E1030 into a payment group that nobody approved.' },
      { file: 'drill-record.json', line: 270, text: '"time_created": "2026-12-25T18:29:18.309863Z"', note: 'The Windows server logs the change.' },
      { file: 'webhook-received.jsonl', line: 5, text: '"received_at": "2026-12-25T18:29:37.440717Z"', note: 'The alert arrives 19.1 seconds later.' },
    ],
  },
  revoke: {
    repo: 'identity-governance-lab',
    folder: 'evidence/ad-proof/inputs',
    quotes: [
      { file: 'ad-before.csv', line: 63, text: 'E1012,Payments-Approve,yes,2026-12-14T17:46:15Z', note: 'Before the review, E1012 may approve payments.' },
      { file: 'decisions.csv', line: 3, text: 'E1012,Payments Approver,E1003,revoke', note: 'The manager, E1003, takes the role away.' },
      { file: 'ad-after.csv', line: 63, text: 'E1012,Payments-Approve,no,2026-12-14T17:50:47Z', note: 'The directory has removed the access.' },
      { file: 'ad-repeat2.csv', line: 63, text: 'E1012,Payments-Approve,no,2026-12-14T17:55:39Z', note: 'Two full syncs later it is still gone.' },
    ],
  },
} as const satisfies Record<string, Recording>;
