/**
 * Muffin's Skill Trails (52-gallery-dodge-biome-games-and-muffin.md, section
 * 8; the words from 52-game-text.md, "Muffin's paths"): Scavenger and Hardy.
 * His steps' effects are in effectsDec6.ts, his numbers in BALANCE.trails.muffin.
 *
 * An upgrade is written out (42-phase-12e.md, section 11): the step it builds
 * on at the level the hiker has learned it (58-hikers-unlocks-and-crafters.md,
 * section 11; Level 1 with no hiker), then what's new, with the new part in
 * `changed`.
 */
import { at, B, lv, step, tree, type HikerTrees, type LevelOf } from './treeKit';

const MU = B.muffin;

const muffinScavenger = step('muffin-scavenger');
const muffinHardy = step('muffin-hardy');

/** The steps whose learned level an upgrade's words read. */
const EARLY = 'muffin-scavenger-t1';
const EARLY_II = 'muffin-scavenger-t2';
const EARLY_III = 'muffin-scavenger-t3';
const RESTLESS = 'muffin-hardy-t3';

const cards = (n: number) => `${n} more card${n === 1 ? '' : 's'}`;

// ── Scavenger: Early Cat Gets the Bird ──────────────────────────────────────

const morningLuck = (n: number) => `+${n} Luck in the Morning`;
const morningMorale = (l: number) => {
  const n = at(MU.earlyCat.morale, l);
  return n > 0 ? `+${n} Morale at the start of each Morning` : '';
};
/** Early Cat Gets the Bird at a level, with this much Luck (III's level 2 raises it). */
const earlyCat = (l: number, luck: number = MU.earlyCat.luck) => {
  const morale = morningMorale(l);
  return morale ? `${morningLuck(luck)}, and ${morale}.` : `${morningLuck(luck)}.`;
};

const morningCards = (l: number) => {
  const keep = at(MU.earlyCatII.keep, l);
  const shows = `Scavenging in the Morning shows ${cards(at(MU.earlyCatII.cards, l))}`;
  return keep ? `${shows}, and keep ${keep} more.` : `${shows}.`;
};
/** Early Cat Gets the Bird II, with Early Cat Gets the Bird at its learned level. */
const earlyCatII = (l: number) => (lvOf: LevelOf) => `${earlyCat(lvOf(EARLY))} ${morningCards(l)}`;

const ITEMS_LINE = 'Items are likelier when Muffin scavenges in the Morning.';
/** III at a level (its level 2 raises the Luck), with I and II at their learned levels. */
const earlyCatIII = (l: number) => (lvOf: LevelOf) =>
  `${earlyCat(lvOf(EARLY), l >= 2 ? MU.earlyCatIII.luck : MU.earlyCat.luck)} ${morningCards(lvOf(EARLY_II))} ${ITEMS_LINE}`;
const TURN_LINE = 'Muffin gets another turn in the Morning.';

// ── Hardy: Food Finished, Catsumer, Restless ────────────────────────────────

const F = MU.foodFinished;
const FINISHED =
  'When a hiker on Muffin’s tile eats the last bite of a food, Muffin gains its Appetite too.';
const FIRST_LINE = `Their first bite gives Muffin ${F.bite} Appetite.`;
const EVERY_LINE = `Every bite but the last gives Muffin ${F.bite} Appetite.`;
const foodFinished = (l: number) =>
  l >= F.everyFrom
    ? `${FINISHED} ${EVERY_LINE}`
    : l >= F.firstFrom
      ? `${FINISHED} ${FIRST_LINE}`
      : FINISHED;

/** Restless's Energy at a level: full (level 1), then 9, 8 and 7 or more. */
const restlessAt = (l: number) =>
  l <= 1 ? 'full' : `at ${at(MU.restless.atLeast, l - 1)} or more`;
const restless = (l: number) =>
  `Night events can’t happen to Muffin while his Energy is ${restlessAt(l)}.`;
const FULL_ENERGY_TURN =
  'When a phase starts with Muffin’s Energy full, he gets another turn that phase.';

export const TREES_DEC6: readonly HikerTrees[] = [
  {
    hikerId: 'muffin',
    // TODO(wyatt): 52 §8, Claude's call: Energetic, the early riser who's restless at full Energy.
    moraleType: 'energetic',
    trees: [
      tree('muffin-scavenger', 'scavenger', [
        muffinScavenger(1, 'Early Cat Gets the Bird', {
          step: 'new',
          kind: 'passive',
          text: earlyCat(1),
          levels: [
            lv(earlyCat(2), morningMorale(2)),
            lv(earlyCat(3), `+${at(MU.earlyCat.morale, 3)} Morale`),
          ],
        }),
        muffinScavenger(2, 'Early Cat Gets the Bird II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'muffin-scavenger-t1',
          text: earlyCatII(1),
          changed: [morningCards(1)],
          levels: [
            lv(earlyCatII(2), cards(at(MU.earlyCatII.cards, 2))),
            lv(earlyCatII(3), `and keep ${at(MU.earlyCatII.keep, 3)} more`),
          ],
        }),
        muffinScavenger(3, 'Early Cat Gets the Bird III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'muffin-scavenger-t2',
          text: earlyCatIII(1),
          changed: [ITEMS_LINE],
          levels: [lv(earlyCatIII(2), morningLuck(MU.earlyCatIII.luck))],
        }),
        muffinScavenger(4, 'Early Cat Gets the Bird IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'muffin-scavenger-t3',
          text: (lvOf) => `${earlyCatIII(lvOf(EARLY_III))(lvOf)} ${TURN_LINE}`,
          changed: [TURN_LINE],
        }),
      ]),
      tree('muffin-hardy', 'hardy', [
        muffinHardy(1, 'Food Finished', {
          step: 'new',
          kind: 'passive',
          text: foodFinished(1),
          levels: [lv(foodFinished(2), FIRST_LINE), lv(foodFinished(3), 'Every bite but the last')],
        }),
        // TODO(wyatt): 52 §8, Claude's call: Catsumer starts on, like every switch but Minigame Master.
        muffinHardy(2, 'Catsumer', {
          step: 'new',
          kind: 'toggle',
          on: 'Appetite Muffin would gain is Energy instead.',
          off: 'Muffin gains Appetite as usual.',
        }),
        muffinHardy(3, 'Restless', {
          step: 'new',
          kind: 'passive',
          text: restless(1),
          levels: MU.restless.atLeast.map((_, i) => lv(restless(i + 2), restlessAt(i + 2))),
        }),
        muffinHardy(4, 'Restless II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'muffin-hardy-t3',
          text: (lvOf) => `${restless(lvOf(RESTLESS))} ${FULL_ENERGY_TURN}`,
          changed: [FULL_ENERGY_TURN],
        }),
      ]),
    ],
  },
];
