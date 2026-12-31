import { one } from './dom';
import { entering, fit, motion, onFrame } from './frame';
import { drawStrip } from './strip';

export function initRibbon(): void {
  const host = one('[data-ribbon]');
  const canvas = document.createElement('canvas');
  host.append(canvas);
  onFrame(host, () => {
    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const read = (innerHeight * 0.8 - host.getBoundingClientRect().top) / h;
    c.save();
    c.translate(w, 0);
    c.rotate(Math.PI / 2);
    drawStrip(c, h, w, motion() ? Math.min(1, Math.max(0, read) * entering(host, 0.2)) : 1, 'teal', 'violet', 10);
    c.restore();
  });
}
