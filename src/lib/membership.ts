export type GroupOwner = 'hr' | 'midpoint';

export interface Step {
  readonly member: boolean;
  readonly note: string;
}

/**
 * Is a revoked approver in the payment group at each of the four checks? HR still lists the job title,
 * so a sync that decides by title gives the access back.
 */
export function replay(owner: GroupOwner): Step[] {
  const returns = owner === 'hr';
  const sync: Step = {
    member: returns,
    note: returns ? 'HR still lists the title, so the sync puts E1012 back.' : 'midPoint owns the group, so the sync leaves it alone.',
  };
  return [
    { member: true, note: 'E1012 is in Payments-Approve because HR lists the title.' },
    { member: false, note: 'The manager’s review took E1012 out of the group.' },
    sync,
    sync,
  ];
}
