import { clamp, mix, span } from '../lib/scroll';
import { level, one } from './dom';
import { onFrame, pinned, repaint, through } from './frame';

const FROM = 0.05;
const TO = 0.93;
/** Arrow presses from end to end. The browser would need hundreds. */
const PRESSES = 20;
/** Home and End are here too: the browser ignores them when the slider lags behind the page. */
const WAYS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -PRESSES, End: PRESSES };

/**
 * A pinned section replayed by scrolling. The slider mirrors the scroll position,
 * and takes over when motion is off.
 */
export function initScrub(section: HTMLElement, draw: (value: number) => void): void {
  const slider = one<HTMLInputElement>('input[type=range]', section);
  const min = Number(slider.min);
  const max = Number(slider.max);
  let own = max;
  slider.addEventListener('input', () => {
    own = Number(slider.value);
    if (pinned(section)) {
      // Go a little past the end, because the browser rounds to pixels.
      const share = own <= min ? FROM - 0.01 : own >= max ? TO + 0.01 : mix(FROM, TO, (own - min) / (max - min));
      const top = section.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (section.offsetHeight - innerHeight) * share, behavior: 'instant' });
    }
    repaint();
  });
  slider.addEventListener('keydown', (e) => {
    const way = WAYS[e.key];
    // With Alt, Ctrl or Cmd an arrow belongs to the browser, for example to go back.
    if (!way || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    slider.value = String(clamp(Number(slider.value) + (way * (max - min)) / PRESSES, min, max));
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  onFrame(section, () => {
    const value = pinned(section) ? mix(min, max, span(through(section), FROM, TO)) : own;
    slider.value = String(value);
    level(slider);
    draw(value);
  });
}
