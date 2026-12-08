/**
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, Part C; the words from
 * 55-game-text.md, "Part C: five new hikers"): the Skill Trails of Pepper and
 * Goldie. Their steps' effects are in effectsDec7.ts, their numbers in
 * BALANCE.trails.pepper and BALANCE.trails.goldie.
 *
 * An upgrade is written out (42-phase-12e.md, section 11): the step it builds
 * on at its top level, then what's new, with the new part in `changed`.
 */
import { at, B, lv, lvt, pct, step, tree, type HikerTrees, type StepLevel } from './treeKit';

const PE = B.pepper;
const GO = B.goldie;

const pepperTrekker = step('pepper-trekker');
const pepperHardy = step('pepper-hardy');
const goldieSupport = step('goldie-support');
const goldieCrafter = step('goldie-crafter');

const top = (values: readonly unknown[]) => values.length;

// ── Pepper: Trekker (Shifty, Hidden, Teleport) ──────────────────────────────

const SNEAK = 'When no one else is on his tile, Pepper can move to';
const SHIFTY_REST =
  'A challenge he triggers or beats alone stays on its tile. He can’t check in by himself.';
const NO_EXTRAS = 'His moves pay no extra costs for special lines.';
const reach = (lines: number) =>
  lines <= 1 ? 'a tile next to his' : `a tile up to ${lines} lines away`;
const shifty = (lines: number, extras: boolean) =>
  `${SNEAK} ${reach(lines)}. ${SHIFTY_REST}${extras ? ` ${NO_EXTRAS}` : ''}`;
/** Shifty II at its level: how far, with Shifty's top level. */
const shiftyII = (l: number) => shifty(at(PE.shifty.range.slice(1), l), true);

const HIDDEN_ON =
  'Pepper doesn’t trigger challenges, and sits out a challenge the group brings him into.';
// "Off: as usual" (55-game-text.md), said out: no step reads "As …" (42, section 11).
const HIDDEN_OFF = 'Pepper faces challenges as usual.';
const BEATEN = 'a challenge he beats is removed, even when he’s alone';

const teleport = (l: number) => {
  const words = `${at(PE.teleport.stuffing, l)} Stuffing, Pepper moves to any tile in this biome.`;
  const perPhase = PE.teleport.per[Math.min(l, PE.teleport.per.length) - 1] === 'phase';
  return perPhase ? `Once a phase, for ${words}` : `For ${words}`;
};

// ── Pepper: Hardy (Troublemaker, Always Awake) ──────────────────────────────

const T = PE.troublemaker;
const NEXT_TO = `hikers on tiles next to his are ${pct(T.nextTo - 1)} more likely`;
const troublemaker = (l: number) =>
  l >= 2
    ? `Alone, night events can’t happen to Pepper, but ${NEXT_TO} to have one.`
    : `Alone, Pepper is ${pct(1 - T.alone)} less likely to have a night event, but ${NEXT_TO}.`;
const TROUBLE_TOP = troublemaker(2);
const tileLess = (l: number) =>
  `Everyone on Pepper’s tile is ${pct(1 - at(T.tile, l))} less likely to have a night event.`;
const troublemakerII = (l: number) => `${TROUBLE_TOP} ${tileLess(l)}`;

const AWAKE = 'Pepper gets another turn at Night';
const NIGHT_LUCK = `+${PE.alwaysAwake.luck} Luck at Night`;
const alwaysAwake = (l: number) => (l >= 2 ? `${AWAKE}, and ${NIGHT_LUCK}.` : `${AWAKE}.`);
const EVERY_TURN = 'Every hiker on Pepper’s tile gets another turn at Night.';

// ── Goldie: Support (Golden Child, Golden Hand) ─────────────────────────────

const GC = GO.goldenChild;
const goldenChild = (l: number) => {
  const base = `+${GC.luck[0]} Luck for every hiker on Goldie’s tile`;
  if (l < 2) return `${base}.`;
  return `${base}, +${at(GC.luck, l)} while Goldie has ${at(GC.atMorale, l)} or more Morale.`;
};
const CHILD_TOP = goldenChild(top(GC.luck));
const craftedHere = (l: number) =>
  `Items crafted on Goldie’s tile get +${at(GC.quality, l)} Quality.`;

const GH = GO.goldenHand;
const cards = (n: number) => `${n} more card${n === 1 ? '' : 's'}`;
const goldenHand = (l: number) => {
  const crafts = `Goldie’s crafts reveal ${cards(at(GH.flips, l))}`;
  const draws = at(GH.cards, l);
  return draws > 0 ? `${crafts}, and his scavenges draw ${cards(draws)}.` : `${crafts}.`;
};
const HAND_TOP = goldenHand(top(GH.flips));
const SHARED = [
  'Every hiker on Goldie’s tile has Golden Hand.',
  'Every hiker on Goldie’s tile, and on the tiles next to Goldie’s, has Golden Hand.',
  'Every hiker, everywhere, has Golden Hand.',
];
const handII = (l: number) => `${HAND_TOP} ${SHARED[l - 1]}`;

// ── Goldie: Crafter (Golden Crafter, Super Golden Crafter) ──────────────────

const CR = GO.crafter;
const COUNT = ['one random type', 'two random types', 'three random types', 'four random types'];
const limit = (q: number) => (q >= 5 ? 'any Quality' : `Quality ${q} or less`);
const rolls = (roman: string, l: number) =>
  `Goldie crafts ${COUNT[l - 1]} at Tier ${roman}, at ${limit(CR.qualityLimit[0]!)}.`;
/** Levels 2 to 4 of a rolling step: another type each, at the costs Wyatt set. */
const rollLevels = (roman: string): StepLevel[] =>
  CR.levelCost.map((cost, i) => ({
    ...lv(rolls(roman, i + 2), COUNT[i + 1]),
    cost,
  }));
const raised = (name: string, roman: string, l: number) =>
  `Goldie crafts his ${name} types at Tier ${roman}, at ${limit(at(CR.qualityLimit.slice(1), l))}.`;

export const TREES_DEC7: readonly HikerTrees[] = [
  {
    hikerId: 'pepper',
    // 55 §26 (Wyatt): Introvert.
    moraleType: 'introvert',
    trees: [
      tree('pepper-trekker', 'trekker', [
        pepperTrekker(1, 'Shifty', {
          step: 'new',
          kind: 'passive',
          text: shifty(1, false),
          levels: [lv(shifty(1, true), NO_EXTRAS)],
        }),
        pepperTrekker(2, 'Shifty II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pepper-trekker-t1',
          text: shiftyII(1),
          changed: [reach(at(PE.shifty.range.slice(1), 1))],
          levels: [2, 3].map((l) => lv(shiftyII(l), reach(at(PE.shifty.range.slice(1), l)))),
        }),
        // TODO(wyatt): 55 §31, Claude's call: Hidden starts on (hidden), like every switch but Minigame Master.
        pepperTrekker(3, 'Hidden', {
          step: 'new',
          kind: 'toggle',
          on: HIDDEN_ON,
          off: HIDDEN_OFF,
          levels: [lvt(HIDDEN_ON, `Pepper faces challenges as usual, and ${BEATEN}.`, BEATEN)],
        }),
        pepperTrekker(4, 'Teleport', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: teleport(1),
          levels: [
            lv(teleport(2), `${at(PE.teleport.stuffing, 2)} Stuffing`),
            lv(teleport(3), 'Once a phase'),
          ],
        }),
      ]),
      tree('pepper-hardy', 'hardy', [
        pepperHardy(1, 'Troublemaker', {
          step: 'new',
          kind: 'passive',
          text: troublemaker(1),
          levels: [lv(troublemaker(2), 'night events can’t happen to Pepper')],
        }),
        pepperHardy(2, 'Troublemaker II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pepper-hardy-t1',
          text: troublemakerII(1),
          changed: [tileLess(1)],
          levels: [2, 3].map((l) => lv(troublemakerII(l), pct(1 - at(T.tile, l)))),
        }),
        pepperHardy(3, 'Always Awake', {
          step: 'new',
          kind: 'passive',
          text: alwaysAwake(1),
          levels: [lv(alwaysAwake(2), NIGHT_LUCK)],
        }),
        pepperHardy(4, 'Always Awake II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pepper-hardy-t3',
          text: `${alwaysAwake(2)} ${EVERY_TURN}`,
          changed: [EVERY_TURN],
        }),
      ]),
    ],
  },
  {
    hikerId: 'goldie',
    // 55 §26 (Wyatt): Extrovert.
    moraleType: 'extrovert',
    trees: [
      tree('goldie-support', 'support', [
        goldieSupport(1, 'Golden Child', {
          step: 'new',
          kind: 'passive',
          text: goldenChild(1),
          levels: [
            lv(
              goldenChild(2),
              `+${at(GC.luck, 2)} while Goldie has ${at(GC.atMorale, 2)} or more Morale`,
            ),
            lv(goldenChild(3), `${at(GC.atMorale, 3)} or more`),
          ],
        }),
        goldieSupport(2, 'Golden Hand', {
          step: 'new',
          kind: 'passive',
          text: goldenHand(1),
          levels: [
            lv(goldenHand(2), `his scavenges draw ${cards(at(GH.cards, 2))}`),
            lv(goldenHand(3), cards(at(GH.flips, 3))),
          ],
        }),
        goldieSupport(3, 'Golden Child II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'goldie-support-t1',
          text: `${CHILD_TOP} ${craftedHere(1)}`,
          changed: [craftedHere(1)],
          levels: [lv(`${CHILD_TOP} ${craftedHere(2)}`, `+${at(GC.quality, 2)} Quality`)],
        }),
        goldieSupport(4, 'Golden Hand II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'goldie-support-t2',
          text: handII(1),
          changed: [SHARED[0]!],
          levels: [
            lv(handII(2), 'and on the tiles next to Goldie’s'),
            lv(handII(3), 'Every hiker, everywhere,'),
          ],
        }),
      ]),
      tree('goldie-crafter', 'crafter', [
        goldieCrafter(1, 'Golden Crafter', {
          step: 'new',
          kind: 'passive',
          text: rolls('II', 1),
          levels: rollLevels('II'),
          rolls: { tier: 'II' },
        }),
        goldieCrafter(2, 'Golden Crafter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'goldie-crafter-t1',
          text: raised('Golden Crafter', 'II', 1),
          changed: [limit(at(CR.qualityLimit.slice(1), 1))],
          levels: [lv(raised('Golden Crafter', 'II', 2), limit(at(CR.qualityLimit.slice(1), 2)))],
          rolls: { tier: 'II', from: 'goldie-crafter-t1' },
        }),
        goldieCrafter(3, 'Super Golden Crafter', {
          step: 'new',
          kind: 'passive',
          text: rolls('III', 1),
          // TODO(wyatt): 55 §32, Claude's call: its levels cost like Golden Crafter's.
          levels: rollLevels('III'),
          rolls: { tier: 'III' },
        }),
        goldieCrafter(4, 'Super Golden Crafter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'goldie-crafter-t3',
          text: raised('Super Golden Crafter', 'III', 1),
          changed: [limit(at(CR.qualityLimit.slice(1), 1))],
          levels: [
            lv(raised('Super Golden Crafter', 'III', 2), limit(at(CR.qualityLimit.slice(1), 2))),
          ],
          rolls: { tier: 'III', from: 'goldie-crafter-t3' },
        }),
      ]),
    ],
  },
];
