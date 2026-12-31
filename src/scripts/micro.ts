import { ease, mix, span } from '../lib/scroll';
import { one } from './dom';
import { motion, onFrame, pinned, through, wide } from './frame';

const SMALLEST = 1 / 17;
/** On a small screen the line is this many pixels from the header when the page opens. */
const RUN = 170;

/** A sentence large enough to read shrinks into the hairline rule above the heading. */
export function initMicro(): void {
  const section = one('[data-micro]');
  const line = one('[data-line]', section);
  onFrame(section, () => {
    if (!motion() || (wide() && !pinned(section))) {
      line.removeAttribute('style');
      return;
    }
    const p = wide() ? ease(span(through(section), 0.02, 0.9)) : span(-section.getBoundingClientRect().top, 0, RUN);
    // Zooming evenly by ratio, not by amount, feels steady to the eye.
    line.style.transform = `scale(${Math.exp(mix(0, Math.log(SMALLEST), p))})`;
  });
}
