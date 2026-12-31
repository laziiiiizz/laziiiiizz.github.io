import data from '../data/identity-checks.json';
import { replay } from '../lib/membership';
import { clamp, mix } from '../lib/scroll';
import { BANDS, heightAt, REVOKED, TURN, weave } from '../lib/weave';
import { one, say } from './dom';
import { fit, palette, repaint, SANS, wide } from './frame';
import { initScrub } from './scrub';

const WHEN = ['before the review', 'after the review', 'after one full sync', 'after two full syncs'] as const;
/** Room above the threads for the time of each check. */
const HEAD = 24;

/** What the drawing shows now. The words change with the thread. */
function caption(value: number, imagined: boolean): string {
  if (value > TURN && value < 1) return 'A manager reviews the group and revokes E1012.';
  const steps = replay(imagined ? 'hr' : 'midpoint');
  if (imagined && value > 1 + TURN) return `Simulation. ${steps[2]?.note ?? ''}`;
  const check = clamp(Math.floor(value), 0, 3) as 0 | 1 | 2 | 3;
  return `${data.times[check] ?? ''} UTC, ${WHEN[check]}. ${steps[check]?.note ?? ''}`;
}

export function initThreads(): void {
  const section = one('[data-threads]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const slider = one<HTMLInputElement>('input[type=range]', section);
  const toggle = one<HTMLInputElement>('[data-what-if]', section);
  const status = one('[data-say]', section);
  const heard = one('[data-heard]', section);
  const real = weave(false);
  const imagined = weave(true);
  toggle.addEventListener('change', () => {
    say(heard, toggle.checked ? 'Simulation on. The first full sync gives E1012 the access back.' : 'Simulation off. E1012 stays out after both syncs.');
    repaint();
  });

  initScrub(section, (value) => {
    const message = caption(value, toggle.checked);
    say(status, message);
    slider.setAttribute('aria-valuetext', message);

    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const ink = palette();
    const x = (t: number) => mix(6, w - 6, (t + 1) / 4.3);
    const y = (share: number) => mix(HEAD, h, share);

    c.strokeStyle = ink.soft;
    c.fillStyle = ink.soft;
    c.lineWidth = 1;
    c.font = `600 13px ${SANS}`;
    c.textAlign = 'center';
    c.beginPath();
    data.times.forEach((time, i) => {
      c.fillText(time.slice(0, 5), x(i), 13);
      c.moveTo(x(i), HEAD - 4);
      c.lineTo(x(i), h);
    });
    c.stroke();
    c.textAlign = 'left';

    const draw = (stops: readonly number[]) => {
      c.beginPath();
      for (let t = -1; t < value; t += 0.04) c.lineTo(x(t), y(heightAt(stops, t)));
      c.lineTo(x(value), y(heightAt(stops, value)));
      c.stroke();
    };

    for (const thread of toggle.checked ? imagined : real) {
      if (thread.id === REVOKED) continue;
      c.strokeStyle = { initiate: ink.teal, approve: ink.violet, none: ink.soft, left: ink.soft }[thread.band];
      c.lineWidth = thread.band === 'none' ? 0.7 : 1.5;
      c.setLineDash(thread.band === 'left' ? [5, 4] : []);
      draw(thread.stops);
    }
    c.setLineDash([]);
    const chosen = (toggle.checked ? imagined : real).find((t) => t.id === REVOKED);
    if (chosen) {
      const at = [x(value), y(heightAt(chosen.stops, value))] as const;
      c.strokeStyle = c.fillStyle = toggle.checked && value > 1 + TURN ? ink.madder : ink.ochre;
      c.lineWidth = 3.5;
      draw(chosen.stops);
      c.beginPath();
      c.arc(...at, 6.5, 0, 7);
      c.fill();
      c.font = `700 15px ${SANS}`;
      const left = at[0] > w - 80;
      c.textAlign = left ? 'right' : 'left';
      const label = [at[0] + (left ? -12 : 12), at[1] + (left ? -11 : 5)] as const;
      c.save();
      c.lineWidth = 6;
      c.lineJoin = 'round';
      c.strokeStyle = ink.paper;
      c.strokeText(REVOKED, ...label);
      c.restore();
      c.fillText(REVOKED, ...label);
      c.textAlign = 'left';
    }

    c.font = `600 ${wide() ? 15 : 13}px ${SANS}`;
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.strokeStyle = ink.paper;
    c.fillStyle = ink.ink;
    for (const { from, label, short } of Object.values(BANDS)) {
      // To the right of the second check, where every thread runs level.
      const at = [wide() ? label : short, x(1) + 10, y(from) - 9] as const;
      c.strokeText(...at);
      c.fillText(...at);
    }
  });
}
