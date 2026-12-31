import { clamp, span } from '../lib/scroll';
import { level, one, say } from './dom';
import { fit, lean, motion, onMouse, palette, repaint } from './frame';
import { drawRing } from './ring';
import { initSteps } from './steps';

export function initMaker(): void {
  const section = one('[data-maker]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const tests = one<HTMLInputElement>('[name=tests]', section);
  const failed = one<HTMLInputElement>('[name=failed]', section);
  const result = one('[data-say]', section);
  const limit = () => {
    failed.max = tests.value;
    repaint();
  };
  section.addEventListener('input', limit);
  // Back restores the sliders but not their limit, early or late.
  limit();
  addEventListener('pageshow', limit);

  onMouse(section, () => lean(canvas, 0.5));
  initSteps(section, (step, progress) => {
    level(tests);
    level(failed);
    const lobes = Number(tests.value);
    const count = Math.min(lobes, Number(failed.value));
    const misses = Array.from({ length: count }, (_, i) => Math.floor(((i + 0.5) / count) * lobes));
    tests.setAttribute('aria-valuetext', `${lobes} tests`);
    failed.setAttribute('aria-valuetext', `${count} failed`);
    say(result, `${lobes - count} of ${lobes} passed`);
    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const size = Math.min(w, h) * 0.47;
    const at = motion() ? step + progress : 3;
    c.strokeStyle = palette().line;
    c.beginPath();
    c.arc(w / 2, h / 2, size, 0, 7);
    c.moveTo(w / 2 + size * 0.38, h / 2);
    c.arc(w / 2, h / 2, size * 0.38, 0, 7);
    c.stroke();
    drawRing(c, w / 2, h / 2, size * 0.38, size, { lobes, misses: at < 2 ? [] : misses, from: 'teal', to: 'violet' }, {
      drawn: clamp(at * 1.3 + 0.05),
      strands: Math.round(2 + 24 * span(at, 1, 1.9)),
      weight: at < 1 ? 1.8 : 0.9,
    });
  });
}
