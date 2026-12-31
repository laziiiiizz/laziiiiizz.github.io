import type { RingId } from '../lib/rings';
import type { EvidenceId } from './evidence';

export interface Project {
  readonly slug: string;
  readonly name: string;
  readonly question: string;
  readonly result: string;
  /** What the ring shows. */
  readonly tally: string | null;
  readonly limit: string;
  readonly proof: EvidenceId;
  readonly ring: RingId | null;
  readonly repo: string;
  readonly tools: string;
}

export const PROJECTS = [
  {
    slug: 'ai-ops',
    name: 'AI Ops Triage Lab',
    question: 'Can a model help with stuck payments without being trusted?',
    result: 'A local model named the right problem in 22 of 25 payment tickets. Keyword search managed 15.',
    tally: '22 of 25 payment tickets named right.',
    limit: 'Invented tickets, one run. The three open lobes are the misses.',
    proof: 'aiops-final',
    ring: 'aiops',
    repo: 'ai-ops-triage-lab',
    tools: 'Python, FastAPI, qwen3.5 on Ollama, Docker, Prometheus',
  },
  {
    slug: 'homelab',
    name: 'Hybrid Homelab',
    question: 'Who notices when access changes behind your back?',
    result: '20 unapproved access changes on a live lab. 20 alerts.',
    tally: '20 of 20 unapproved changes raised an alert.',
    limit: 'One drill. The true miss rate could be as high as 16%.',
    proof: 'home-drill',
    ring: 'homelab',
    repo: 'hybrid-homelab',
    tools: 'Azure, Terraform, Active Directory, Linux, Ansible, Loki',
  },
  {
    slug: 'syracuse',
    name: 'Syracuse Surveillance Lab',
    question: 'Can you trust where a plane says it is?',
    result: '35 of 35 planted position errors caught. No false flags in 7 airport hours.',
    tally: '35 of 35 planted position errors caught.',
    limit: 'Errors of 1 to 5 km. At 500 m it caught 25 of 35.',
    proof: 'syr-jumps',
    ring: 'syracuse',
    repo: 'Syracuse-Surveillance-Lab',
    tools: 'Python, ADS-B, multilateration, terrain data',
  },
  {
    slug: 'identity',
    name: 'Identity Governance Lab',
    question: 'Can a former approver still approve payments?',
    result: 'A manager revoked one approver. The access stayed gone through two full syncs.',
    tally: '4 of 4 timed checks showed the expected members.',
    limit: '50 invented people, one revoked.',
    proof: 'iga-revoke',
    ring: 'identity',
    repo: 'identity-governance-lab',
    tools: 'midPoint, LDAPS, Active Directory, Python',
  },
  {
    slug: 'finops',
    name: 'AWS FinOps Guardrails',
    question: 'Who is paying for that forgotten disk?',
    result: '30 of 30 permission cases behaved as designed. Waste is marked a day before it is deleted.',
    tally: '30 of 30 permission cases behaved as designed.',
    limit: 'One account, one region.',
    proof: 'fin-roles',
    ring: 'finops',
    repo: 'aws-finops-guardrails',
    tools: 'AWS, Terraform, GitHub Actions, Checkov, Cloud Custodian',
  },
  {
    slug: 'contextguard',
    name: 'ContextGuard',
    question: 'What did you just paste into that chat?',
    result: 'Keys and card numbers are stopped before they reach an AI chat. 30 of 30 test messages were handled as intended.',
    tally: null,
    limit: 'I wrote the test messages myself.',
    proof: 'guard-secrets',
    ring: null,
    repo: 'ContextGuard',
    tools: 'Python, mitmproxy, Windows',
  },
] as const satisfies readonly Project[];

export type Slug = (typeof PROJECTS)[number]['slug'];

export function project(slug: Slug): Project {
  const found = PROJECTS.find((p) => p.slug === slug);
  if (!found) throw new Error(`No project called ${slug}`);
  return found;
}

export function after(slug: Slug): Project {
  const i = PROJECTS.findIndex((p) => p.slug === slug);
  return PROJECTS[(i + 1) % PROJECTS.length] ?? PROJECTS[0];
}
