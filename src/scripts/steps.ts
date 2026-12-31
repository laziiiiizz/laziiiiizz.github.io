import { clamp } from '../lib/scroll';
import { all, one } from './dom';
import { onFrame, view } from './frame';

/**
 * Text steps scroll past a figure that stays in view. The figure follows whichever step crosses the reading line.
 * On paper, or on a screen too small for that, it shows the step `rest` instead, which is the last one by default.
 */
export function initSteps(section: HTMLElement, draw: (step: number, progress: number) => void, rest?: number): void {
  const steps = all('[data-step]', section);
  const figure = one('.figure', section);
  // The stylesheet keeps focused links clear of a figure that covers the top of the window.
  new ResizeObserver(() => section.style.setProperty('--over', `${parseFloat(getComputedStyle(figure).top) + figure.offsetHeight}px`)).observe(figure);
  onFrame(section, () => {
    if (view.printing || getComputedStyle(figure).position !== 'sticky') {
      for (const step of steps) step.classList.add('is-active');
      draw(rest ?? steps.length - 1, 1);
      return;
    }
    const above = steps[0]?.getBoundingClientRect().left === figure.getBoundingClientRect().left;
    const line = innerHeight * (above ? 0.72 : 0.55);
    let active = 0;
    let progress = 0;
    steps.forEach((step, i) => {
      const box = step.getBoundingClientRect();
      if (box.top > line) return;
      active = i;
      progress = clamp((line - box.top) / Math.max(1, box.height));
    });
    steps.forEach((step, i) => step.classList.toggle('is-active', i === active));
    draw(active, progress);
  });
}
