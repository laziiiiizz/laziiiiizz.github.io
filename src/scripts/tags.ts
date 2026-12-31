import { missingTags, type Tag } from '../lib/cleanup';
import { all, one, say, speakAfterUse } from './dom';

export function initTags(): void {
  const section = one('[data-tags]');
  const boxes = all<HTMLInputElement>('input[type=checkbox]', section);
  const verdict = one('[data-say]', section);
  speakAfterUse(section, verdict);
  const update = () => {
    const missing = missingTags(new Set(boxes.filter((b) => b.checked).map((b) => b.value as Tag)));
    section.classList.toggle('is-blocked', missing.length > 0);
    say(verdict, missing.length ? `Blocked. Missing: ${missing.join(', ')}. Nothing reaches the account.` : 'Passes. The change can go to review.');
  };
  one<HTMLFieldSetElement>('fieldset', section).disabled = false;
  section.addEventListener('change', update);
  update();
}
