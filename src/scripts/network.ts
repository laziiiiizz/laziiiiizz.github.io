import { FAULTS } from '../data/faults';
import { clamp, mix } from '../lib/scroll';
import { one, say } from './dom';
import { initSteps } from './steps';

const SVG = 'http://www.w3.org/2000/svg';
const LEFT = 20;
const RIGHT = 580;

function timer(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function initNetwork(): void {
  const section = one('[data-network]');
  const map = one<SVGSVGElement>('[data-map]', section);
  const line = one<SVGSVGElement>('.line', section);
  const marks = one<SVGGElement>('[data-marks]', section);
  const hand = one<SVGLineElement>('[data-hand]', section);
  const clock = one('[data-clock]', section);
  let shown = -1;

  const text = (x: number, y: number, content: string, anchor: string) => {
    const el = document.createElementNS(SVG, 'text');
    el.setAttribute('x', String(x));
    el.setAttribute('y', String(y));
    el.setAttribute('text-anchor', anchor);
    el.textContent = content;
    return el;
  };

  function lay(step: number): void {
    const fault = FAULTS[step];
    if (!fault || shown === step) return;
    shown = step;
    map.dataset.fault = fault.key;
    line.classList.toggle('is-blank', fault.length === 0);
    marks.replaceChildren(
      ...fault.marks.map(({ at, label, alarm }, i) => {
        const g = document.createElementNS(SVG, 'g');
        const x = mix(LEFT, RIGHT, at / fault.length);
        const dot = document.createElementNS(SVG, 'circle');
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', '40');
        dot.setAttribute('r', alarm ? '9' : '5');
        const anchor = x > 520 ? 'end' : x < 80 ? 'start' : 'middle';
        g.dataset.at = String(at);
        if (alarm) g.classList.add('is-alarm');
        g.append(dot, text(anchor === 'start' ? LEFT : anchor === 'end' ? RIGHT + 6 : x, i % 2 ? 78 : 18, label, anchor));
        return g;
      }),
    );
  }

  initSteps(section, (step, progress) => {
    lay(step);
    const fault = FAULTS[step];
    if (!fault) return;
    const now = Math.min(1, progress * 1.25) * fault.length;
    map.style.setProperty('--flow', String(-progress * 160));
    map.style.setProperty('--full', String(mix(0.1, 0.91, clamp(progress * 16))));
    hand.style.transform = `translateX(${mix(LEFT, RIGHT, fault.length ? now / fault.length : 0)}px)`;
    let known = false;
    for (const mark of marks.children) {
      if (!(mark instanceof SVGElement)) continue;
      const past = Number(mark.dataset.at) <= now;
      mark.classList.toggle('is-past', past);
      known ||= past && mark.classList.contains('is-alarm');
    }
    map.classList.toggle('is-known', known);
    say(clock, fault.length ? `${timer(now)} after the fault` : fault.key === 'none' ? 'Everything running' : 'Restored in 0.1 s');
  }, 0);
}
