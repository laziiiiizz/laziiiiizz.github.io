import { span } from '../lib/scroll';
import { one } from './dom';
import { fit, onFrame, palette, pinned, through } from './frame';
import { drawStrip } from './strip';

export function initVoid(): void {
  const section = one('[data-void]');
  const secret = one('.secret', section);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  secret.append(canvas);
  onFrame(section, () => {
    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const share = pinned(section) ? span(through(section), 0.12, 0.7) : 0.5;
    c.fillStyle = palette().sheet;
    c.fillRect(0, 0, w * share, h);
    drawStrip(c, w, h, share, 'teal', 'violet', 22);
    section.classList.toggle('is-covered', share > 0.98);
  });
}
