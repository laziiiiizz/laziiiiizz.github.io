export function one<T extends Element = HTMLElement>(selector: string, within: ParentNode = document): T {
  const el = within.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

export const all = <T extends Element = HTMLElement>(selector: string, within: ParentNode = document): T[] => [
  ...within.querySelectorAll<T>(selector),
];

/** Browsers draw the filled part of a slider differently. This is ours. */
export function level(slider: HTMLInputElement): void {
  const min = Number(slider.min);
  slider.style.setProperty('--at', String((Number(slider.value) - min) / (Number(slider.max) - min)));
}

/** "1 change", "2 changes". */
export const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;

/** Read results out only after the visitor has used the demo. */
export function speakAfterUse(section: HTMLElement, el: HTMLElement): void {
  for (const type of ['pointerdown', 'keydown', 'click', 'input', 'change'])
    section.addEventListener(type, () => el.setAttribute('aria-live', 'polite'), { once: true, capture: true });
}

/** Avoids needless writes, which matter for live regions and layout. */
export function say(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
