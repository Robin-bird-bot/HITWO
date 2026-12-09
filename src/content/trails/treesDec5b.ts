/**
 * The Dec 5 hikers' Skill Trails, group B (48-hikers-games-and-gallery.md,
 * sections 4.4–4.7; the words from 48-game-text.md, "New hikers' paths"):
 * Melissa, Jackson, Nosework Ellie and Agility Finn. What the steps do is in
 * effectsDec5b.ts, their numbers in BALANCE.trails.
 *
 * As everywhere (42-phase-12e.md, section 11), an upgrade's words are written
 * out: the step it builds on at the level the hiker has learned it (58-hikers-
 * unlocks-and-crafters.md, section 11), then what's new (`changed`).
 * Nosework Ellie's Scout path is Duke's Nose for Trouble, its words naming her.
 */
import { noseForTrouble } from './noseForTrouble';
import { at, B, fromLevel, lv, pct, step, tree, type HikerTrees, type LevelOf } from './treeKit';

const MB = B.melissa;
const JK = B.jackson;
const NE = B.noseworkEllie;
const AF = B.agilityFinn;

const times = (n: number) => `×${n}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const TIER = ['', 'I', 'II', 'III', 'IV', 'V'];

// ── Melissa ────────────────────────────────────────────────────────────────

const melissaBossy = step('melissa-bossy');
const melissaSoccer = step('melissa-soccermom');
const melissaTrekker = step('melissa-trekker');

const bossyText = (l: number) => {
  const energy = at(MB.bossy.energy, l);
  return `Once a day, for ${energy ? `${energy} Energy` : 'nothing'}, Melissa gives her turn to another hiker, anywhere.`;
};
const BOSSY = 'melissa-bossy-t1';
const BOSSY_II = 'melissa-bossy-t2';
const bossyGets = (l: number) => {
  const gains = [
    `+${at(MB.bossyII.luck, l)} Luck this phase`,
    ...(at(MB.bossyII.energy, l) ? [`+${at(MB.bossyII.energy, l)} Energy`] : []),
    ...(at(MB.bossyII.appetite, l) ? [`+${at(MB.bossyII.appetite, l)} Appetite`] : []),
  ];
  const last = gains.pop();
  return `They get ${gains.length ? `${gains.join(', ')} and ${last}` : last}.`;
};
/** Bossy II at its level l, with Bossy at the hiker's level. */
const bossyII = (l: number) => fromLevel(BOSSY, (b) => `${bossyText(b)} ${bossyGets(l)}`);
const BOSSY_III = 'Bossy doesn’t use Melissa’s turn';
/** Bossy III's words before its own part: Bossy II at the hiker's levels. */
const bossyIIBelow = (lv: LevelOf) => bossyII(lv(BOSSY_II))(lv);

const soccerText = (l: number) =>
  `Once a day, for ${at(MB.soccerMom.energy, l)} Energy, a human on her tile gets another turn.`;
const soccerEvery = (l: number) =>
  at(MB.soccerMomII.every, l) === 1
    ? 'Once a phase'
    : `Once every ${at(MB.soccerMomII.every, l)} phases`;
const SOCCER = 'melissa-soccermom-t1';
/** Soccer Mom II at its level l: it costs what Soccer Mom does at the hiker's level. */
const soccerII = (l: number) =>
  fromLevel(
    SOCCER,
    (e) =>
      `${soccerEvery(l)}, for ${at(MB.soccerMom.energy, e)} Energy, a human on her tile gets another turn.`,
  );

const coachFor = (l: number) => {
  const e = MB.coach.energized[Math.min(l, MB.coach.energized.length) - 1]!;
  const days = e.n === 1 ? 'a day' : `${e.n} days`;
  const phases = e.n === 1 ? 'a phase' : `${e.n} phases`;
  const time = e.unit === 'days' ? days : phases;
  return e.stacks > 1 ? `${time}, with ${e.stacks} stacks` : time;
};
const COACH_MOTIVATED = `and Motivated for a day after Tier ${TIER[MB.coach.motivatedFrom.tier]} or higher`;
const coachText = (l: number) =>
  `After beating a challenge, everyone on her tile is Energized for ${coachFor(l)}${l >= MB.coach.motivatedFrom.level ? `, ${COACH_MOTIVATED}` : ''}.`;

const d1Text = (l: number) => {
  const off = at(MB.d1Athlete.moveAllOff, l);
  const own = 'Moving herself in the Morning costs no Appetite.';
  return off ? `${own} Her Move All in the Morning costs ${off} less.` : own;
};
const D1 = 'melissa-trekker-t1';
const D1_II = 'melissa-trekker-t2';
const D1_II_WORDS = [
  '',
  'After her first Morning move she can still do something that isn’t a move.',
  'After her first Morning move she can still do anything.',
  'After her first Morning move she can still do anything, and she’s Motivated.',
];
/** D1 Athlete II at its level l, with D1 Athlete at the hiker's level. */
const d1II = (l: number) => fromLevel(D1, (d) => `${d1Text(d)} ${D1_II_WORDS[l]!}`);
/** D1 Athlete III's words before its own part: D1 Athlete II at the hiker's levels. */
const d1IIBelow = (lv: LevelOf) => d1II(Math.min(lv(D1_II), D1_II_WORDS.length - 1))(lv);
const d1III = (l: number) => `+${at(MB.d1AthleteIII.energy, l)} Energy every Morning.`;

// ── Jackson ────────────────────────────────────────────────────────────────

const jacksonScavenger = step('jackson-scavenger');
const jacksonNaturalist = step('jackson-naturalist');
const jacksonSurvivalist = step('jackson-survivalist');

const ON_MOUNTAIN = 'on Mountain nodes';
const archText = (where: string, l: number) =>
  `When Jackson scavenges, items are ${times(at(JK.archeologist.itemWeight, l))} as likely ${where}.`;
const ARCH = 'jackson-scavenger-t1';
const ARCH_II = 'jackson-scavenger-t2';
/** Archeologist at the hiker's level. */
const archNow = (where: string) => fromLevel(ARCH, (l) => archText(where, l));
const archII = (l: number) => {
  const tiers = at(JK.archeologistII.tiers, l);
  return `Items he scavenges are +${at(JK.archeologistII.quality, l)} Quality${tiers ? ` and +${plural(tiers, 'tier')}` : ''}.`;
};

const paleoText = (l: number) => `Tending adds ${at(JK.paleontologist.tend, l)} more Abundance.`;
const PALEO = 'jackson-naturalist-t1';
const paleoII = (l: number) =>
  at(JK.paleontologistII.rise, l)
    ? `His scavenging adds ${at(JK.paleontologistII.rise, l)} Abundance.`
    : 'His scavenging takes no Abundance.';

const MN = JK.motherNature;
const motherGets = (l: number) => {
  const cards = at(MN.cards, l);
  return `+${at(MN.luck, l)} Luck${cards ? ` and ${plural(cards, 'more card')}` : ''} scavenging and crafting`;
};
const motherText = (l: number) => {
  const q = at(MN.quality, l);
  return `At ${pct(MN.atLeast)} Abundance or more, Jackson gets ${motherGets(l)}${q ? `, and +${q} Quality on items he scavenges or crafts` : ''}.`;
};
const MOTHER = 'jackson-naturalist-t3';
/** Mother Nature II at its level l, with Mother Nature at level `m`. */
const motherII = (l: number, m: number) => {
  const q = at(MN.quality, m);
  return `At ${pct(at(JK.motherNatureII.atLeast, l))} Abundance or more, every hiker gets ${motherGets(m)}${q ? `, and +${q} Quality on items they scavenge or craft` : ''}.`;
};
const motherIIText = (l: number) => fromLevel(MOTHER, (m) => motherII(l, m));

const survText = (l: number) =>
  `Meat, Mushrooms and Fish are ${times(at(JK.survivalist.weight, l))} as likely when Jackson scavenges.`;
const SURV = 'jackson-survivalist-t1';
const SURV_II = 'jackson-survivalist-t2';
const SURV_DRAW = 'Finding Meat shows another card.';
const survII = (l: number) => {
  const meat = `On nodes that aren’t Wildlife, each resource card has a ${pct(at(JK.survivalistII.meatChance, l))} chance to be Meat.`;
  return at(JK.survivalistII.draws, l) ? `${meat} ${SURV_DRAW}` : meat;
};
/** Survivalist II at its level l, with Survivalist at the hiker's level. */
const survIIText = (l: number) => fromLevel(SURV, (w) => `${survText(w)} ${survII(l)}`);
/** Survivalist III's words before its own part: Survivalist II at the hiker's levels. */
const survIIBelow = (lv: LevelOf) => survIIText(lv(SURV_II))(lv);
const survIII = (l: number) => `He can carry ${at(JK.survivalistIII.resources, l)} more resources.`;

// ── Nosework Ellie ─────────────────────────────────────────────────────────

const ellieScavenger = step('noseworkEllie-scavenger');
const ellieChef = step('noseworkEllie-chef');

const truffleText = (l: number) =>
  `On nodes that aren’t Forest, each resource card has a ${pct(at(NE.truffleHunter.chance, l))} chance to be Mushrooms.`;
const TRUFFLE = 'noseworkEllie-scavenger-t1';
const TRUFFLE_FED = `+${at(NE.truffleHunterII.appetite, NE.truffleHunterII.appetite.length)} Appetite after taking Mushrooms.`;
const truffleII = (l: number) => {
  const more = `Mushrooms are ${times(at(NE.truffleHunterII.weight, l))} as likely on Forest nodes.`;
  return at(NE.truffleHunterII.appetite, l) ? `${more} ${TRUFFLE_FED}` : more;
};
/** Truffle Hunter II at its level l, with Truffle Hunter at the hiker's level. */
const truffleIIText = (l: number) => fromLevel(TRUFFLE, (t) => `${truffleText(t)} ${truffleII(l)}`);
const TRUFFLE_KEEP = `Taking Mushrooms lets her keep ${plural(at(NE.truffleHunterIII.keep, 3), 'more card')}.`;
const truffleIII = (l: number) => {
  const T = NE.truffleHunterIII;
  const how = at(T.threes, l) ? 'in pairs or threes' : 'in pairs';
  const pairs = `Mushrooms have a ${pct(at(T.chance, l))} chance to come ${how}.`;
  return at(T.keep, l) ? `${pairs} ${TRUFFLE_KEEP}` : pairs;
};

interface TruffleTable {
  meatOrFish: readonly number[];
  mushroom: readonly number[];
  oil: number;
}
/** "2 Meat or Fish, 1 Mushroom, 1 Oil" at a level of a Truffle Food table. */
const truffleParts = (t: TruffleTable, l: number): string => {
  const mf = at(t.meatOrFish, l);
  const m = at(t.mushroom, l);
  return [
    ...(mf ? [`${mf} Meat or Fish`] : []),
    `${m} Mushroom${m === 1 ? '' : 's'}`,
    `${t.oil} Oil`,
  ].join(', ');
};
const truffleFood = (l: number) =>
  `Learns Truffle Food: ${truffleParts(NE.truffleFood, l)}. Food, +${at(NE.truffleFood.quality, l)} Quality.`;
const truffleFoodII = (l: number) =>
  `Learns Tier II Truffle Food: ${truffleParts(NE.truffleFoodII, l)}, +${at(NE.truffleFoodII.quality, l)} Quality.`;
const truffleFoodIII = (l: number) => `Both recipes +${at(NE.truffleFoodIII.quality, l)} Quality.`;

// ── Agility Finn ───────────────────────────────────────────────────────────

const finnTrekker = step('agilityFinn-trekker');
const finnChallenger = step('agilityFinn-challenger');
const finnMoney = step('agilityFinn-moneymaker');

const TIMES = ['', 'once', 'twice', 'three times'];
const dogTimes = (l: number) => {
  const n = at(AF.dogility.perPhase, l);
  return TIMES[n] ?? `${n} times`;
};
const dogText = (l: number) =>
  `After a challenge, a ${pct(at(AF.dogility.chance, l))} chance Finn can move again (${dogTimes(l)} a phase).`;
const DOG = 'agilityFinn-trekker-t1';
const DOG_FREE = 'That move costs no Appetite.';
const heelText = (l: number) =>
  `Once a day, for ${at(AF.heel.appetite, l)} Appetite, Finn goes to any human. It uses his turn.`;

const speedText = (l: number) => `Finn moves ${pct(at(AF.speedRacer.faster, l))} faster in Dodge.`;
const SPEED = 'agilityFinn-challenger-t1';
const SPEED_II = 'agilityFinn-challenger-t2';
const SPEED_II_WORDS = [
  '',
  'Every hiker in the challenge with him moves as fast.',
  'Every hiker moves as fast, always.',
];
/** Speed Racer II at its level l, with Speed Racer at the hiker's level. */
const speedII = (l: number) => fromLevel(SPEED, (f) => `${speedText(f)} ${SPEED_II_WORDS[l]!}`);
/** Speed Racer III's words before its own part: Speed Racer II at the hiker's levels. */
const speedIIBelow = (lv: LevelOf) =>
  speedII(Math.min(lv(SPEED_II), SPEED_II_WORDS.length - 1))(lv);
const SPEED_III = [
  '',
  'Landing alone on a Dodge challenge: a free Prepare slot.',
  'Landing on a Dodge challenge, alone or not: a free Prepare slot.',
];

const sexyText = (l: number) =>
  `For ${at(AF.beSexy.energy, l)} Energy and his turn, Finn earns ${plural(AF.beSexy.caps, 'cap')}.`;
const SEXY = 'agilityFinn-moneymaker-t1';
const SEXY_II = 'agilityFinn-moneymaker-t2';
/** Be Sexy II at its level l: it costs what Be Sexy does at the hiker's level. */
const sexyII = (l: number) =>
  fromLevel(
    SEXY,
    (e) =>
      `For ${at(AF.beSexy.energy, e)} Energy and his turn, Finn earns ${plural(at(AF.beSexyII.caps, l), 'cap')}.`,
  );
/** Be Sexy III's words before its own part: Be Sexy II at the hiker's levels. */
const sexyIIBelow = (lv: LevelOf) => sexyII(lv(SEXY_II))(lv);
const sexyIII = (l: number) => {
  const T = AF.beSexyIII;
  const more = `Below ${T.below} Energy, ${plural(at(T.more, l), 'more cap')}`;
  return l >= T.atFrom ? `${more}, and at ${T.atOrAbove} Energy too.` : `${more}.`;
};

export const TREES_DEC5_B: readonly HikerTrees[] = [
  {
    hikerId: 'melissa',
    // TODO(wyatt): 48 gives no morale type; Extrovert (a soccer mom who coaches) is Claude's call.
    moraleType: 'extrovert',
    trees: [
      tree('melissa-bossy', 'controller', [
        melissaBossy(1, 'Bossy', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: bossyText(1),
          levels: [lv(bossyText(2), 'nothing')],
        }),
        melissaBossy(2, 'Bossy II', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per day',
          upgrades: 'melissa-bossy-t1',
          text: bossyII(1),
          changed: [bossyGets(1)],
          levels: [
            lv(bossyII(2), `+${at(MB.bossyII.energy, 2)} Energy`),
            lv(bossyII(3), `+${at(MB.bossyII.appetite, 3)} Appetite`),
            lv(bossyII(4), `+${at(MB.bossyII.luck, 4)} Luck`),
          ],
        }),
        melissaBossy(3, 'Bossy III', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per day',
          upgrades: 'melissa-bossy-t2',
          text: (lv) => `${bossyIIBelow(lv)} ${BOSSY_III}.`,
          changed: [BOSSY_III],
          levels: [
            lv(
              (lv) => `${bossyIIBelow(lv)} ${BOSSY_III}, and she’s Motivated after.`,
              'she’s Motivated after',
            ),
          ],
        }),
      ]),
      tree('melissa-soccermom', 'controller', [
        melissaSoccer(1, 'Soccer Mom', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: soccerText(1),
          levels: [2, 3].map((l) => lv(soccerText(l), `${at(MB.soccerMom.energy, l)} Energy`)),
        }),
        melissaSoccer(2, 'Coach', {
          step: 'new',
          kind: 'passive',
          text: coachText(1),
          levels: [
            lv(coachText(2), '2 phases'),
            lv(coachText(3), 'with 2 stacks'),
            lv(coachText(4), 'a day'),
            lv(coachText(5), COACH_MOTIVATED),
          ],
        }),
        melissaSoccer(3, 'Soccer Mom II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'melissa-soccermom-t1',
          text: soccerII(1),
          changed: [soccerEvery(1)],
          levels: [lv(soccerII(2), soccerEvery(2))],
        }),
      ]),
      tree('melissa-trekker', 'trekker', [
        melissaTrekker(1, 'D1 Athlete', {
          step: 'new',
          kind: 'passive',
          text: d1Text(1),
          levels: [
            lv(
              d1Text(2),
              `Her Move All in the Morning costs ${at(MB.d1Athlete.moveAllOff, 2)} less.`,
            ),
            lv(d1Text(3), `${at(MB.d1Athlete.moveAllOff, 3)} less`),
          ],
        }),
        melissaTrekker(2, 'D1 Athlete II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'melissa-trekker-t1',
          text: d1II(1),
          changed: [D1_II_WORDS[1]!],
          levels: [lv(d1II(2), 'anything'), lv(d1II(3), 'and she’s Motivated')],
        }),
        melissaTrekker(3, 'D1 Athlete III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'melissa-trekker-t2',
          text: (lv) => `${d1IIBelow(lv)} ${d1III(1)}`,
          changed: [d1III(1)],
          levels: [lv((lv) => `${d1IIBelow(lv)} ${d1III(2)}`, d1III(2))],
        }),
      ]),
    ],
  },
  {
    hikerId: 'jackson',
    // TODO(wyatt): 48 gives no morale type; Homebody (his old title) is Claude's call.
    moraleType: 'homebody',
    trees: [
      tree('jackson-scavenger', 'scavenger', [
        jacksonScavenger(1, 'Archeologist', {
          step: 'new',
          kind: 'passive',
          text: archText(ON_MOUNTAIN, 1),
          levels: [2, 3].map((l) =>
            lv(archText(ON_MOUNTAIN, l), times(at(JK.archeologist.itemWeight, l))),
          ),
        }),
        jacksonScavenger(2, 'Archeologist II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-scavenger-t1',
          text: (lv) => `${archNow(ON_MOUNTAIN)(lv)} ${archII(1)}`,
          changed: [archII(1)],
          levels: [
            lv((lv) => `${archNow(ON_MOUNTAIN)(lv)} ${archII(2)}`, '+1 tier'),
            lv(
              (lv) => `${archNow(ON_MOUNTAIN)(lv)} ${archII(3)}`,
              `+${at(JK.archeologistII.quality, 3)} Quality`,
            ),
            lv(
              (lv) => `${archNow(ON_MOUNTAIN)(lv)} ${archII(4)}`,
              `+${at(JK.archeologistII.tiers, 4)} tiers`,
            ),
          ],
        }),
        jacksonScavenger(3, 'Archeologist III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-scavenger-t2',
          text: (lv) => `${archNow('on every node')(lv)} ${archII(lv(ARCH_II))}`,
          changed: ['on every node'],
        }),
      ]),
      tree('jackson-naturalist', 'naturalist', [
        jacksonNaturalist(1, 'Paleontologist', {
          step: 'new',
          kind: 'passive',
          text: paleoText(1),
          levels: [lv(paleoText(2), `${at(JK.paleontologist.tend, 2)} more`)],
        }),
        jacksonNaturalist(2, 'Paleontologist II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-naturalist-t1',
          text: fromLevel(PALEO, (p) => `${paleoText(p)} ${paleoII(1)}`),
          changed: [paleoII(1)],
          levels: [
            lv(
              fromLevel(PALEO, (p) => `${paleoText(p)} ${paleoII(2)}`),
              paleoII(2),
            ),
          ],
        }),
        jacksonNaturalist(3, 'Mother Nature', {
          step: 'new',
          kind: 'passive',
          text: motherText(1),
          levels: [
            lv(motherText(2), plural(at(MN.cards, 2), 'more card')),
            lv(motherText(3), `+${at(MN.luck, 3)} Luck`),
            lv(motherText(4), `+${at(MN.quality, 4)} Quality on items he scavenges or crafts`),
          ],
        }),
        jacksonNaturalist(4, 'Mother Nature II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-naturalist-t3',
          text: motherIIText(1),
          changed: ['every hiker'],
          levels: [2, 3].map((l) => lv(motherIIText(l), pct(at(JK.motherNatureII.atLeast, l)))),
        }),
      ]),
      tree('jackson-survivalist', 'scavenger', [
        jacksonSurvivalist(1, 'Survivalist', {
          step: 'new',
          kind: 'passive',
          text: survText(1),
          levels: [2, 3].map((l) => lv(survText(l), times(at(JK.survivalist.weight, l)))),
        }),
        jacksonSurvivalist(2, 'Survivalist II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-survivalist-t1',
          text: survIIText(1),
          changed: [survII(1)],
          levels: [
            lv(survIIText(2), pct(at(JK.survivalistII.meatChance, 2))),
            lv(survIIText(3), SURV_DRAW),
          ],
        }),
        jacksonSurvivalist(3, 'Survivalist III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'jackson-survivalist-t2',
          text: (lv) => `${survIIBelow(lv)} ${survIII(1)}`,
          changed: [survIII(1)],
          levels: [2, 3].map((l) =>
            lv(
              (lv) => `${survIIBelow(lv)} ${survIII(l)}`,
              `${at(JK.survivalistIII.resources, l)} more`,
            ),
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'noseworkEllie',
    // TODO(wyatt): 48 gives no morale type; Foody, like Ellie, is Claude's call.
    moraleType: 'foody',
    trees: [
      tree('noseworkEllie-scavenger', 'scavenger', [
        ellieScavenger(1, 'Truffle Hunter', {
          step: 'new',
          kind: 'passive',
          text: truffleText(1),
          levels: [2, 3, 4].map((l) => lv(truffleText(l), pct(at(NE.truffleHunter.chance, l)))),
        }),
        ellieScavenger(2, 'Truffle Hunter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'noseworkEllie-scavenger-t1',
          text: truffleIIText(1),
          changed: [truffleII(1)],
          levels: [
            lv(truffleIIText(2), times(at(NE.truffleHunterII.weight, 2))),
            lv(truffleIIText(3), TRUFFLE_FED),
          ],
        }),
        ellieScavenger(3, 'Truffle Hunter III', {
          step: 'new',
          kind: 'passive',
          text: truffleIII(1),
          levels: [lv(truffleIII(2), TRUFFLE_KEEP), lv(truffleIII(3), 'in pairs or threes')],
        }),
      ]),
      tree('noseworkEllie-chef', 'chef', [
        ellieChef(1, 'Truffle Food', {
          step: 'new',
          kind: 'passive',
          text: truffleFood(1),
          levels: [
            lv(truffleFood(2), truffleParts(NE.truffleFood, 2)),
            lv(truffleFood(3), `+${at(NE.truffleFood.quality, 3)} Quality`),
            lv(truffleFood(4), truffleParts(NE.truffleFood, 4)),
          ],
        }),
        ellieChef(2, 'Truffle Food II', {
          step: 'new',
          kind: 'passive',
          text: truffleFoodII(1),
          levels: [
            lv(truffleFoodII(2), truffleParts(NE.truffleFoodII, 2)),
            lv(truffleFoodII(3), `+${at(NE.truffleFoodII.quality, 3)} Quality`),
            lv(truffleFoodII(4), truffleParts(NE.truffleFoodII, 4)),
          ],
        }),
        ellieChef(3, 'Truffle Food III', {
          step: 'new',
          kind: 'passive',
          text: truffleFoodIII(1),
          levels: [lv(truffleFoodIII(2), `+${at(NE.truffleFoodIII.quality, 2)} Quality`)],
        }),
      ]),
      // Duke's path and steps (48-game-text.md), its words naming her (52, section 9).
      noseForTrouble('Ellie'),
    ],
  },
  {
    hikerId: 'agilityFinn',
    // TODO(wyatt): 48 gives no morale type; Extrovert is Claude's call.
    moraleType: 'extrovert',
    trees: [
      tree('agilityFinn-trekker', 'trekker', [
        finnTrekker(1, 'Dogility', {
          step: 'new',
          kind: 'passive',
          text: dogText(1),
          levels: [2, 3, 4].map((l) =>
            lv(
              dogText(l),
              at(AF.dogility.perPhase, l) > at(AF.dogility.perPhase, l - 1)
                ? `${pct(at(AF.dogility.chance, l))} chance Finn can move again (${dogTimes(l)} a phase)`
                : pct(at(AF.dogility.chance, l)),
            ),
          ),
        }),
        finnTrekker(2, 'Dogility II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'agilityFinn-trekker-t1',
          text: fromLevel(DOG, (d) => `${dogText(d)} ${DOG_FREE}`),
          changed: [DOG_FREE],
        }),
        finnTrekker(3, 'Heel', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: heelText(1),
          levels: [2, 3].map((l) => lv(heelText(l), `${at(AF.heel.appetite, l)} Appetite`)),
        }),
      ]),
      tree('agilityFinn-challenger', 'challenger', [
        finnChallenger(1, 'Speed Racer', {
          step: 'new',
          kind: 'passive',
          text: speedText(1),
          levels: [2, 3].map((l) => lv(speedText(l), pct(at(AF.speedRacer.faster, l)))),
        }),
        finnChallenger(2, 'Speed Racer II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'agilityFinn-challenger-t1',
          text: speedII(1),
          changed: [SPEED_II_WORDS[1]!],
          levels: [lv(speedII(2), SPEED_II_WORDS[2])],
        }),
        finnChallenger(3, 'Speed Racer III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'agilityFinn-challenger-t2',
          text: (lv) => `${speedIIBelow(lv)} ${SPEED_III[1]}`,
          changed: [SPEED_III[1]!],
          levels: [lv((lv) => `${speedIIBelow(lv)} ${SPEED_III[2]}`, 'alone or not')],
        }),
      ]),
      tree('agilityFinn-moneymaker', 'moneymaker', [
        finnMoney(1, 'Be Sexy', {
          step: 'new',
          kind: 'usable',
          uses: 'Uses his turn',
          text: sexyText(1),
          levels: [2, 3].map((l) => lv(sexyText(l), `${at(AF.beSexy.energy, l)} Energy`)),
        }),
        finnMoney(2, 'Be Sexy II', {
          step: 'upgrade',
          kind: 'usable',
          uses: 'Uses his turn',
          upgrades: 'agilityFinn-moneymaker-t1',
          text: sexyII(1),
          changed: [plural(at(AF.beSexyII.caps, 1), 'cap')],
          levels: [lv(sexyII(2), plural(at(AF.beSexyII.caps, 2), 'cap'))],
        }),
        finnMoney(3, 'Be Sexy III', {
          step: 'upgrade',
          kind: 'usable',
          uses: 'Uses his turn',
          upgrades: 'agilityFinn-moneymaker-t2',
          text: (lv) => `${sexyIIBelow(lv)} ${sexyIII(1)}`,
          changed: [sexyIII(1)],
          levels: [
            lv(
              (lv) => `${sexyIIBelow(lv)} ${sexyIII(2)}`,
              plural(at(AF.beSexyIII.more, 2), 'more cap'),
            ),
            lv(
              (lv) => `${sexyIIBelow(lv)} ${sexyIII(3)}`,
              `at ${AF.beSexyIII.atOrAbove} Energy too`,
            ),
          ],
        }),
      ]),
    ],
  },
];
