import { one } from './dom';

const ZOOM = 9;

/** A lens for reading the thin line above the footer. */
export function initLoupe(): void {
  const zone = one('[data-loupe]');
  const lens = document.createElement('div');
  const copy = document.createElement('p');
  lens.className = 'lens';
  lens.hidden = true;
  copy.textContent = one('.micro', zone).textContent;
  lens.append(copy);
  zone.append(lens);

  const look = (e: PointerEvent) => {
    const x = e.clientX - zone.getBoundingClientRect().left;
    lens.hidden = false;
    lens.style.transform = `translate(${x}px, 0)`;
    copy.style.transform = `translate(${lens.clientWidth / 2 - x * ZOOM}px, -50%) scale(${ZOOM})`;
  };
  const put = () => (lens.hidden = true);
  zone.addEventListener('pointerdown', look);
  zone.addEventListener('pointermove', look);
  zone.addEventListener('pointercancel', put);
  // After a tap the lens stays until the next touch elsewhere.
  zone.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') put();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Node && !zone.contains(e.target)) put();
  });
}
