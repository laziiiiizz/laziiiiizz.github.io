import { ACTION_TIER, CATEGORY_TIER, TIERS, authorize, type Action, type Category } from '../lib/policy';
import { all, one, say, speakAfterUse } from './dom';

const isCategory = (v: string): v is Category => v in CATEGORY_TIER;
const isAction = (v: string): v is Action => v in ACTION_TIER;

const REASONS = {
  lookup: 'Reading a record changes nothing, so it never waits for a person.',
  action: 'The action itself sets the limit.',
  category: 'This kind of problem sets the limit, even though the action alone would be allowed.',
  runbook: 'The matching runbook is stricter than the model’s answer, so the runbook wins. This is how a wrong answer from the model gets caught.',
  'no-runbook': 'No runbook matches, and without one the app never acts.',
} as const;

export function initPolicy(): void {
  const section = one('[data-policy]');
  const category = one<HTMLSelectElement>('[name=category]', section);
  const action = one<HTMLSelectElement>('[name=action]', section);
  const runbook = one<HTMLSelectElement>('[name=runbook]', section);
  const tiers = all('[data-tier]', section);
  const verdict = one('[data-say]', section);
  speakAfterUse(section, verdict);

  const update = () => {
    if (!isCategory(category.value) || !isAction(action.value)) return;
    const decision = authorize(category.value, action.value, isCategory(runbook.value) ? runbook.value : null);
    tiers.forEach((el, i) => el.classList.toggle('is-on', i === decision.tier));
    say(verdict, `${TIERS[decision.tier]}. ${REASONS[decision.because]}`);
  };
  section.addEventListener('change', update);
  update();
}
