// Same order as the Custodian policies: unmark, mark, delete.
export const REQUIRED_TAGS = ['owner', 'env', 'cost-center'] as const;
export type Tag = (typeof REQUIRED_TAGS)[number];

export const missingTags = (tags: ReadonlySet<Tag>): Tag[] => REQUIRED_TAGS.filter((t) => !tags.has(t));

export interface Disk {
  readonly id: string;
  readonly attached: boolean;
  readonly protect: boolean;
  /** Day on which removal is due, or null when unmarked. */
  readonly dueDay: number | null;
  readonly deleted: boolean;
}

const STALE_AFTER_DAYS = 7;

/** One hand-started cleanup run on the given day. */
export function cleanup(disk: Disk, day: number): Disk {
  if (disk.deleted) return disk;
  let { dueDay } = disk;
  if (dueDay !== null && (disk.attached || disk.protect || day - dueDay > STALE_AFTER_DAYS)) dueDay = null;
  const marked = dueDay !== null;
  if (!marked && !disk.attached && !disk.protect) return { ...disk, dueDay: day + 1 };
  if (dueDay !== null && day >= dueDay && !disk.attached && !disk.protect) return { ...disk, dueDay, deleted: true };
  return { ...disk, dueDay };
}
