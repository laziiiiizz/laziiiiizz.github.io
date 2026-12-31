import { checkStep, stepText } from '../lib/kinematics';
import { clamp } from '../lib/scroll';
import { count, level, one, say, speakAfterUse } from './dom';
import { entering, fit, motion, onFrame, palette, repaint } from './frame';

const REACH = 6000;

export function initPlane(): void {
  const section = one('[data-plane]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const distance = one<HTMLInputElement>('[name=distance]', section);
  const gap = one<HTMLInputElement>('[name=gap]', section);
  const verdict = one('[data-say]', section);
  speakAfterUse(section, verdict);
  const working = one('[data-working]', section);
  let touched = false;

  const take = () => {
    touched = true;
    repaint();
  };
  distance.addEventListener('input', take);
  gap.addEventListener('input', take);

  const scale = () => (canvas.clientWidth - 70) / REACH;
  const drag = (e: PointerEvent) => {
    distance.value = String(Math.round(clamp((e.offsetX - 35) / scale(), 0, REACH) / 50) * 50);
    take();
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) drag(e);
  });

  onFrame(section, () => {
    // Scrolling moves the plane until somebody uses the slider.
    if (!touched) distance.value = motion() ? String(Math.round((entering(canvas, 1.15) * 4200) / 50) * 50) : distance.defaultValue;
    level(distance);
    level(gap);
    const metres = Number(distance.value);
    const seconds = Number(gap.value);
    distance.setAttribute('aria-valuetext', `${metres} metres`);
    gap.setAttribute('aria-valuetext', count(seconds, 'second'));
    const { allowedM, plausible } = checkStep(metres, seconds);
    const text = stepText(metres, seconds);
    say(verdict, text.verdict);
    say(working, text.working);
    section.classList.toggle('is-flagged', !plausible);

    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const ink = palette();
    const x = 35 + metres * scale();
    const y = h / 2;
    const colour = plausible ? ink.teal : ink.madder;
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.strokeStyle = ink.line;
    c.lineWidth = 0.8;
    const limit = allowedM * scale();
    for (let r = 9; r < limit; r += 9) {
      c.beginPath();
      c.arc(35, y, r, 0, 7);
      c.stroke();
    }
    c.strokeStyle = ink.teal;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(35, y, limit, 0, 7);
    c.stroke();
    c.restore();

    c.strokeStyle = c.fillStyle = colour;
    c.setLineDash([5, 5]);
    c.beginPath();
    c.moveTo(35, y);
    c.lineTo(x, y);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(35, y, 5, 0, 7);
    c.fill();
    c.save();
    c.translate(x, y);
    c.fill(new Path2D('M16 0L4-3L-3-15H-7L-3-3L-11-2.5L-14-7H-17L-15 0L-17 7H-14L-11 2.5L-3 3L-7 15H-3L4 3Z'));
    c.restore();
  });
}
