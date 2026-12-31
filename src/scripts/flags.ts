import { span } from '../lib/scroll';
import { all, one, say } from './dom';
import { entering, motion, onFrame } from './frame';

/** Eighteen flags lose their red one by one as each is traced to its cause. */
export function initFlags(): void {
  const section = one('[data-flags]');
  const marks = all('li', section);
  const left = one('[data-left]', section);
  onFrame(section, () => {
    // Done before the middle of the window, so nobody reads a count that is still running.
    const traced = motion() ? Math.round(span(entering(section), 0.1, 0.8) * marks.length) : marks.length;
    marks.forEach((mark, i) => mark.classList.toggle('is-open', i >= traced));
    say(left, String(marks.length - traced));
  });
}
