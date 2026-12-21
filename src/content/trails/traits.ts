/**
 * Every Skill Trails step as a trait (Phase 10.7), so the engine's hook
 * points read them like any other trait. The step id is the trait id. What
 * each one does is in ./effects.ts.
 *
 * Old traits that are now trees keep their icons (Leash Puller, Copydog,
 * Singer, Dog Mom, Rule Changer, Rain Lover and the rest). A step with no
 * icon yet shows a placeholder: its badge shape in the class color with the
 * class glyph (Duke's and Brutus's steps, and the new Smith Path, for now).
 */
import type { TraitDef } from '../../engine/effects';
import { CLASS_AREA } from '../classes';
import { kebabName } from '../traits/icons';
import { STEP_EFFECTS } from './effects';
import { STEP_EFFECTS_DEC5_A } from './effectsDec5a';
import { STEP_EFFECTS_DEC5_B } from './effectsDec5b';
import { STEP_EFFECTS_DEC5_C } from './effectsDec5c';
import { STEP_EFFECTS_DEC6 } from './effectsDec6';
import { STEP_EFFECTS_DEC7 } from './effectsDec7';
import { STEP_EFFECTS_DEC9 } from './effectsDec9';

/** Every step's effect, the Dec 5 hikers', Muffin's (Dec 6), the Dec 7 and the Dec 9 hikers' included. */
const EFFECTS = {
  ...STEP_EFFECTS,
  ...STEP_EFFECTS_DEC5_A,
  ...STEP_EFFECTS_DEC5_B,
  ...STEP_EFFECTS_DEC5_C,
  ...STEP_EFFECTS_DEC6,
  ...STEP_EFFECTS_DEC7,
  ...STEP_EFFECTS_DEC9,
};
import { atLevel, STEPS, type StepWords } from './trees';

/**
 * Icon files reused from the old traits, by the step that starts each chain
 * (an upgrade uses its chain's). Steps not listed have no icon yet.
 */
const ICONS: Readonly<Record<string, string>> = {
  'finn-leader-t1': 'puller',
  'finn-follower-t1': 'follower',
  'finn-scavenger-t1': 'copydog',
  'ellie-entertainer-t1': 'singer',
  'ellie-entertainer-t2': 'loud',
  'mom-support-t1': 'dog-mom',
  'mom-merchant-t1': 'mba',
  'gdog-chef-t2': 'artisan-cook',
  'gdog-chef-t3': 'master-cook',
  'gdog-tailor-t1': 'artisan-tailor',
  'gdog-tailor-t3': 'master-tailor',
  'wink-leader-t3': 'just-around-the-next-corner',
  'wyatt-naturalist-t1': 'rain-lover',
  'wyatt-daredevil-t1': 'rule-changer',
};

/**
 * Trait names whose file is spelled another way
 * (76-daily-paths-geocache-and-gallery.md, section 5.4).
 */
const SPELLINGS: Readonly<Record<string, string>> = {
  archeologist: 'archaeologist',
  traveller: 'traveler',
};

/** "Wise III" → `wise`: the file a trait's name would have, without its II, III or IV. */
export function nameIcon(name: string): string {
  const file = kebabName(name.replace(/ (II|III|IV)$/, ''));
  return SPELLINGS[file] ?? file;
}

/**
 * A step's icon: its own, or the one its chain started with. A chain with
 * none listed takes the file named after its first step (section 5.4): the
 * UI shows it when that file is on disk (`traitIconUrl`), else the class
 * glyph.
 */
export function stepIcon(stepId: string): string | undefined {
  let id: string | undefined = stepId;
  let first: string | undefined;
  for (let guard = 0; id && guard < 5; guard++) {
    const own = ICONS[id];
    if (own) return own;
    const found = STEPS.get(id);
    if (!found) break;
    first = found.step.name;
    id = found.step.upgrades;
  }
  return first === undefined ? undefined : nameIcon(first);
}

/** "On: … Off: …" for a toggle, else its text (words already read with a hiker's levels: `atLevel`). */
export function stepText(step: StepWords): string {
  return step.on !== undefined
    ? `On: ${step.on} Off: ${step.off ?? 'Nothing.'}`
    : (step.text ?? '');
}

/** A placeholder file name nothing is on disk for: the UI draws the class glyph instead. */
const NO_ICON = 'trail-placeholder';

export const TREE_TRAITS: readonly TraitDef[] = [...STEPS.values()].map(
  ({ step, tree, owners }) => {
    const area = CLASS_AREA[tree.cls];
    return {
      id: step.id,
      name: step.name,
      type: area === 'movement' ? 'T' : 'U',
      tier: step.tier,
      // No hiker here: an upgrade reads the steps below at Level 1 (58, section 11).
      text: stepText(atLevel(step, 1)),
      kind: 'unique',
      owners,
      area,
      icon: stepIcon(step.id) ?? NO_ICON,
      ...EFFECTS[step.id],
    } satisfies TraitDef;
  },
);
