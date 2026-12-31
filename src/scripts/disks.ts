import { cleanup, type Disk } from '../lib/cleanup';
import { clamp, ease, span } from '../lib/scroll';
import { all, count, one, say } from './dom';
import { fit, lean, onMouse, wide } from './frame';
import { initScrub } from './scrub';
import { drawStamp } from './stamp';

interface Story {
  readonly id: string;
  readonly note: string;
  readonly tilt: number;
  /** Day on which somebody attaches or protects the disk. */
  readonly attachedOn?: number;
  readonly protectedOn?: number;
}

const STORIES: readonly Story[] = [
  { id: 'A', note: '', tilt: -0.045 },
  { id: 'B', note: 'IN USE', tilt: 0.02, attachedOn: 0.45 },
  { id: 'C', note: 'PROTECTED', tilt: -0.015, protectedOn: 0.65 },
];
const RUNS = [0, 1] as const;
/** The second run starts on day 1. A little later its work can be seen on the stamps. */
const CLEARED = 1.12;
const VOIDED = 1.35;

function stateOn(story: Story, day: number): Disk {
  const facts = (at: number) => ({
    attached: story.attachedOn !== undefined && at >= story.attachedOn,
    protect: story.protectedOn !== undefined && at >= story.protectedOn,
  });
  let disk: Disk = { id: story.id, attached: false, protect: false, dueDay: null, deleted: false };
  for (const run of RUNS) if (day >= run) disk = cleanup({ ...disk, ...facts(run) }, run);
  return { ...disk, ...facts(day) };
}

function describe(disk: Disk, day: number): string {
  if (disk.deleted) return day < VOIDED ? 'Nobody claimed it. The second run deletes it.' : 'Deleted. Nobody claimed it.';
  const reason = disk.attached ? 'In use again' : disk.protect ? 'Marked as protected' : '';
  if (reason && disk.dueDay !== null) return `${reason}. The next run will clear the mark.`;
  if (reason) return day < CLEARED ? `${reason}. The second run clears the mark.` : `${reason}. Mark removed, disk stays.`;
  return disk.dueDay === null ? 'Unattached. Costs money every hour.' : `Marked. Deletion due on day ${disk.dueDay}${day >= 1 ? '' : '. Owners can object.'}`;
}

export function initDisks(): void {
  const section = one('[data-disks]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const slider = one<HTMLInputElement>('input', section);
  const notes = all('[data-disk]', section);
  const when = one('[data-say]', section);

  onMouse(section, () => lean(canvas, 0.25));
  initScrub(section, (day) => {
    const hours = Math.floor(clamp(day) * 24);
    const label = day < 0 ? 'Before any cleanup' : day < 1 ? `Day 0, ${count(hours, 'hour')} after the first run` : 'Day 1, after the second run';
    say(when, label);
    slider.setAttribute('aria-valuetext', label);
    const page = fit(canvas);
    STORIES.forEach((story, i) => {
      const disk = stateOn(story, day);
      const note = notes[i];
      if (note) say(note, describe(disk, day));
      if (!page) return;
      const { c, w, h } = page;
      // Side by side on a wide window, one above the other beside their notes on a phone.
      const [cellW, cellH] = wide() ? [w / STORIES.length, h] : [w, h / STORIES.length];
      const [x, y] = wide() ? [cellW * (i + 0.5), h / 2] : [w / 2, cellH * (i + 0.5)];
      const height = Math.min(cellH * 0.94, cellW * 1.08);
      const saved = story.attachedOn ?? story.protectedOn;
      drawStamp(c, x, y, height * 0.82, height, {
        letter: story.id,
        from: 'ochre',
        to: 'teal',
        changed: saved === undefined ? 0 : span(day, saved, saved + 0.08),
        note: story.note,
        overprint: 'DELETE DAY 1',
        pressed: ease(span(day, -0.04, 0.06)) * (disk.deleted ? 1 : 1 - ease(span(day, 1, CLEARED))),
        punched: disk.deleted ? span(day, 1, VOIDED) : 0,
        tilt: story.tilt,
        tracks: wide() ? 18 : 9,
      });
    });
  });
}
