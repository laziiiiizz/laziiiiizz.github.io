import drill from '../data/drill.json';
import { clamp } from '../lib/scroll';
import { count, one, say } from './dom';
import { fit, palette, SANS } from './frame';
import { initScrub } from './scrub';

const END = 200;
const START = Date.UTC(2026, 11, 25, 18, 29, 10);
const smooth = (u: number) => u * u * (3 - 2 * u);

export function initDrill(): void {
  const section = one('[data-drill]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const slider = one<HTMLInputElement>('input', section);
  const [clock, changes, alerts, waiting] = ['clock', 'changes', 'alerts', 'waiting'].map((k) => one(`[data-out=${k}]`, section));

  initScrub(section, (now) => {
    const made = drill.filter((e) => now >= e.t).length;
    const heard = drill.filter((e) => now >= e.a).length;
    const time = new Date(START + now * 1000).toISOString().slice(11, 19);
    if (clock && changes && alerts && waiting) {
      say(clock, time);
      say(changes, String(made));
      say(alerts, String(heard));
      say(waiting, String(made - heard));
    }
    slider.setAttribute('aria-valuetext', `${time} UTC, ${count(made, 'change')}, ${count(heard, 'alert')}`);

    const page = fit(canvas);
    if (!page) return;
    const { c, w, h } = page;
    const ink = palette();
    const x = (t: number) => 12 + (t / END) * (w - 24);
    const top = Math.max(34, h * 0.14);
    const bottom = h - top;
    c.strokeStyle = ink.line;
    c.lineWidth = 0.6;
    c.beginPath();
    for (let t = 0; t <= END; t += 5) {
      c.moveTo(x(t), top);
      c.lineTo(x(t), bottom);
    }
    c.stroke();
    c.font = `500 15px ${SANS}`;
    c.fillStyle = ink.soft;
    c.fillText('Access changed on the server', 12, top - 15);
    c.fillText('Alert received', 12, bottom + 27);
    for (const e of drill) {
      if (now < e.t) continue;
      const reach = clamp((now - e.t) / (e.a - e.t));
      const done = now >= e.a;
      c.strokeStyle = c.fillStyle = done ? ink.teal : ink.madder;
      c.lineWidth = 0.8;
      for (let k = -4; k <= 4; k++) {
        c.beginPath();
        for (let i = 0; i <= 30 * reach; i++) {
          const u = i / 30;
          c.lineTo(x(e.t + (e.a - e.t) * u) + k * 2.1 * Math.sin(u * Math.PI), top + (bottom - top) * smooth(u));
        }
        c.stroke();
      }
      c.beginPath();
      c.arc(x(e.t), top, 5, 0, 7);
      if (done) {
        c.moveTo(x(e.a) + 5, bottom);
        c.arc(x(e.a), bottom, 5, 0, 7);
      }
      c.fill();
    }
    c.strokeStyle = ink.ink;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x(now), top - 8);
    c.lineTo(x(now), bottom + 8);
    c.stroke();
  });
}
