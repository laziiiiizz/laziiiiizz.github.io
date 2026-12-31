import type { EvidenceId } from './evidence';

export interface Fault {
  readonly key: 'none' | 'dns' | 'disk' | 'lockout' | 'collector' | 'change' | 'deleted';
  readonly title: string;
  readonly text: string;
  readonly found: string;
  readonly proof: EvidenceId | null;
  /** Seconds covered by the clock under the map. */
  readonly length: number;
  /** Seconds after the fault. `alarm` is when somebody would know. */
  readonly marks: readonly { readonly at: number; readonly label: string; readonly alarm?: true }[];
}

export const FAULTS: readonly Fault[] = [
  {
    key: 'none',
    title: 'A small company network',
    text: 'One Windows server holds every account and answers every name lookup. One Linux server trusts it and watches it. An HR file decides who may log in. Only one address may reach the front door.',
    found: 'All of it is built from code and removed at the end of each session.',
    proof: null,
    length: 0,
    marks: [],
  },
  {
    key: 'dns',
    title: 'I stopped the name service',
    text: 'The first time, nothing raised an alert. Building one exposed two more faults: the rule looked for a label the exporter does not use, and the exporter had stopped while its installer reported success.',
    found: 'After the fix, the alert fires in 2 minutes 47 seconds.',
    proof: 'home-dns',
    length: 500,
    marks: [
      { at: 0, label: 'Stopped' },
      { at: 77, label: 'Pending' },
      { at: 167, label: 'Alert', alarm: true },
      { at: 436, label: 'Started' },
      { at: 487, label: 'Clear' },
    ],
  },
  {
    key: 'disk',
    title: 'I filled the disk',
    text: 'The disk sat at 91% for 16 minutes and nobody was told. The server had no name record, so monitoring had lost it before the drill began. The disk rule had no data to read, so it stayed quiet.',
    found: 'After the fix, the alert fires in 631 seconds. The rule waits 10 minutes on purpose.',
    proof: 'home-disk',
    length: 680,
    marks: [
      { at: 0, label: 'Filled' },
      { at: 90, label: 'Pending' },
      { at: 631, label: 'Alert', alarm: true },
    ],
  },
  {
    key: 'lockout',
    title: 'I locked an account',
    text: 'Six wrong passwords locked a test user. The log said who, but not from where. Windows Server 2025 does not record failed Kerberos logons by default, so the one useful event was never written.',
    found: 'One audit setting fixed it. The next drill logged the address.',
    proof: 'home-lockout',
    length: 80,
    marks: [
      { at: 0, label: 'Wrong passwords' },
      { at: 5, label: 'Locked' },
      { at: 69, label: 'Unlocked' },
    ],
  },
  {
    key: 'collector',
    title: 'I silenced the log collector',
    text: 'If the collector dies, an attacker can work unseen and every screen stays green. So silence has its own alert. Events written during the gap arrived once the collector came back.',
    found: 'Alert after 304.5 seconds. 0 of 153 events were missing afterwards.',
    proof: 'home-loss',
    length: 640,
    marks: [
      { at: 0, label: 'Stopped' },
      { at: 304.5, label: 'Alert', alarm: true },
      { at: 481, label: 'Started' },
      { at: 605, label: 'Clear' },
    ],
  },
  {
    key: 'change',
    title: 'I changed access behind everyone’s back',
    text: 'A script made 20 payment group changes without approval, ten added and ten removed. Every change is compared with the approved list. The 21 changes a manager had approved stayed quiet.',
    found: '20 of 20 raised an alert. Half of them within 12 seconds.',
    proof: 'home-drill',
    length: 25,
    marks: [
      { at: 0, label: 'Change' },
      { at: 12, label: 'Median alert', alarm: true },
      { at: 21.5, label: 'Slowest' },
    ],
  },
  {
    key: 'deleted',
    title: 'I deleted a user',
    text: 'Restoring an account is easy. Restoring what the person could do is the hard part. The recycle bin was turned on first, and the script checks groups, folder and state after the restore.',
    found: 'The restore script took 0.1 seconds and both groups came back.',
    proof: 'home-restore',
    length: 0,
    marks: [],
  },
];
