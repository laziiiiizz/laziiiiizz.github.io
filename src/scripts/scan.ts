import { ADVICE, pieces, scan } from '../lib/detectors';
import { all, one, say, speakAfterUse } from './dom';

export function initScan(): void {
  const section = one('[data-scan]');
  const box = one<HTMLTextAreaElement>('textarea', section);
  const list = one('[data-findings]', section);
  const preview = one('[data-preview]', section);
  const status = one('[data-say]', section);
  speakAfterUse(section, status);
  const prompt = one('[data-prompt]', section);
  const [stop, send] = [one<HTMLButtonElement>('[data-stop]', prompt), one<HTMLButtonElement>('[data-send]', prompt)];

  const update = () => {
    const findings = scan(box.value);
    const asks = findings.some((f) => f.response === 'ask');
    list.replaceChildren(
      ...findings.map((f) => {
        const item = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = f.label;
        item.append(name, ` ${ADVICE[f.response]}`);
        item.className = `is-${f.response}`;
        return item;
      }),
    );
    // Text nodes only: what a visitor types is never treated as markup.
    preview.replaceChildren(
      ...pieces(box.value, findings).map(({ text, response }) => {
        if (!response) return text;
        const mark = document.createElement('mark');
        mark.className = `is-${response}`;
        mark.textContent = text;
        return mark;
      }),
    );
    prompt.hidden = !asks;
    say(status, asks ? 'The message is held until you choose.' : findings.length ? 'The message goes out with the changes shown.' : 'None of the eight rules on this page match. The app checks many more.');
  };

  box.readOnly = false;
  box.addEventListener('input', update);
  const settle = (outcome: string) => {
    prompt.hidden = true;
    say(status, outcome);
    // The buttons are gone, so the keyboard carries on from here.
    status.focus();
  };
  stop.addEventListener('click', () => settle('Not sent. This is also what happens if nobody answers for 60 seconds.'));
  send.addEventListener('click', () => settle('Sent as typed. The app lets you overrule it, and it keeps a note of the kind, the site and the time.'));
  for (const button of all<HTMLButtonElement>('[data-sample]', section))
    button.addEventListener('click', () => {
      box.value = button.dataset.sample ?? '';
      update();
    });
  update();
}
