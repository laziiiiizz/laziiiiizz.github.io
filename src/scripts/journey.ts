import { all, one } from './dom';
import { initSteps } from './steps';

export function initJourney(): void {
  const section = one('[data-journey]');
  const parts = all('[data-from]', section);
  initSteps(section, (step) => {
    for (const part of parts) {
      const from = Number(part.dataset.from);
      const to = Number(part.dataset.to ?? Infinity);
      part.classList.toggle('is-shown', step >= from && step <= to);
    }
  });
}
