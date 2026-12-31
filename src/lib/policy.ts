// Port of the lab's policy tables: ai-ops-triage-lab/src/triage/policy.py
export const TIERS = ['Runs by itself', 'Needs one approver', 'Recommendation only'] as const;
export type Tier = 0 | 1 | 2;

export const CATEGORY_TIER = {
  payment_not_received: 1,
  missed_cutoff: 1,
  sanctions_hold: 2,
  beneficiary_bank_reject: 2,
  ach_return: 2,
  unauthorized_debit: 2,
  wire_repair: 2,
  duplicate_payment: 2,
  incorrect_amount: 2,
  recall_request: 2,
  fx_rate_dispute: 2,
  stop_payment: 2,
} as const satisfies Record<string, Tier>;

export const ACTION_TIER = {
  lookup: 0,
  draft_reply: 1,
  trace_request: 1,
  escalate: 1,
  recall_request: 2,
  stop_payment: 2,
  adjust_funds: 2,
  release_payment: 2,
  release_hold: 2,
} as const satisfies Record<string, Tier>;

export type Category = keyof typeof CATEGORY_TIER;
export type Action = keyof typeof ACTION_TIER;

export interface Decision {
  readonly tier: Tier;
  readonly executable: boolean;
  readonly requiresApproval: boolean;
  /** Which of the three inputs set the tier. */
  readonly because: 'lookup' | 'category' | 'action' | 'runbook' | 'no-runbook';
}

/** The strictest of category, action and runbook wins. Lookups are tier 0. */
export function authorize(category: Category, action: Action, runbook: Category | null): Decision {
  const actionTier = ACTION_TIER[action];
  if (actionTier === 0) return { tier: 0, executable: true, requiresApproval: false, because: 'lookup' };
  const categoryTier: Tier = CATEGORY_TIER[category];
  const runbookTier: Tier = runbook ? CATEGORY_TIER[runbook] : 2;
  const tier = Math.max(categoryTier, actionTier, runbookTier) as Tier;
  const because = actionTier === tier ? 'action' : categoryTier === tier ? 'category' : runbook ? 'runbook' : 'no-runbook';
  return { tier, executable: tier !== 2, requiresApproval: tier === 1, because };
}
