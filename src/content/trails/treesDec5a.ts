/**
 * The Dec 5 hikers' Skill Trails (48-hikers-games-and-gallery.md, section 4;
 * the words from 48-game-text.md, "New hikers' paths"): Kai, Boss & Gracie and Loki.
 * Their steps' effects are in effectsDec5a.ts, their numbers in BALANCE.trails.
 *
 * As in trees.ts, an upgrade's text starts with the words of the step it
 * upgrades (at the level the hiker has learned it: 58-hikers-unlocks-and-
 * crafters.md, section 11) and adds its own, so the trait the hiker holds
 * says everything it does.
 */
import {
  at,
  B,
  fromLevel,
  lv,
  lvt,
  pct,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
  type TrailStep,
} from './treeKit';

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ── Kai ────────────────────────────────────────────────────────────────────

const K = B.kai;
const kaiSupport = step('kai-support');
const kaiPacker = step('kai-packer');
const kaiController = step('kai-controller');

// The steps an upgrade's words read the learned level of (58, section 11).
const HYPER = 'kai-support-t1';
const HYPER_II = 'kai-support-t2';
const CARRIER = 'kai-packer-t1';
const CARRIER_II = 'kai-packer-t2';
const COMMANDER = 'kai-controller-t1';
const COMMANDER_II = 'kai-controller-t2';

const hyperText = (l: number) =>
  `Once a phase, for ${at(K.hyper.appetite, l)} Appetite, a hiker on Kai’s tile is Energized for a day.`;
const hyperII = (l: number) => `They get ${at(K.hyper.stacksII, l)} stacks of Energized.`;
/** Hyper II at its level l, with Hyper at the hiker's level. */
const hyperIIText = (l: number) => (lv: LevelOf) => `${hyperText(lv(HYPER))} ${hyperII(l)}`;

const carrierText = (l: number) =>
  `Kai can carry ${s(at(K.carrierDog.resources, l), 'more resource')}.`;
/** Carrier Dog II at its level l, with Carrier Dog at level `r`. */
const carrierII = (r: number, l: number) =>
  `Kai can carry ${s(at(K.carrierDog.resources, r), 'more resource')} and ${s(at(K.carrierDog.itemsII, l), 'more item')}.`;
const carrierIIText = (l: number) => fromLevel(CARRIER, (r) => carrierII(r, l));
const CARRIER_III = [
  '',
  'Challenges and night events can’t take Kai’s items or resources (he can still spend them).',
  'Challenges and night events can’t take Kai’s items or resources (he can still spend them), or their bites or durability either.',
];

/** What Commander costs Kai at each level of it. */
const commanderCost = (l: number) =>
  l >= K.commander.freeAt
    ? 'nothing'
    : at(K.commander.extra, l)
      ? `${at(K.commander.extra, l)} more Appetite than it costs them`
      : 'the same';
const commanderCore = (l: number) =>
  `Kai moves Grandpa Sherman or Pearl. It costs Kai ${commanderCost(l)}, and they pay their usual cost too. It doesn’t use their turn.`;
const COMMANDER_II_WORDS = [
  '',
  'Commander costs them nothing.',
  'Commander costs them nothing and works on every hiker.',
  `Commander costs them nothing, works on every hiker and makes them Motivated for ${s(K.commander.motivatedPhases, 'phase')}.`,
];
const commanderIII = (l: number) =>
  at(K.commander.everyPhasesIII, l) > 1
    ? `Commander can be used once every ${at(K.commander.everyPhasesIII, l)} phases.`
    : 'Commander can be used once a phase.';
/** Commander II's own part at a level. */
const commanderTwo = (l: number) => COMMANDER_II_WORDS[Math.min(l, COMMANDER_II_WORDS.length - 1)]!;
/** Commander II at its level l, with Commander at the hiker's level. */
const commanderII = (l: number) =>
  fromLevel(COMMANDER, (c) => `Once a day, ${commanderCore(c)} ${commanderTwo(l)}`);
/** Commander III at its level l, with Commander and Commander II at the hiker's levels. */
const commanderIIIText = (l: number) => (lv: LevelOf) =>
  `${commanderCore(lv(COMMANDER))} ${commanderTwo(lv(COMMANDER_II))} ${commanderIII(l)}`;

const KAI: HikerTrees = {
  hikerId: 'kai',
  // TODO(wyatt): the spec gives no morale type for Kai; Claude's guess.
  moraleType: 'energetic',
  trees: [
    tree('kai-support', 'support', [
      kaiSupport(1, 'Hyper', {
        step: 'new',
        kind: 'usable',
        uses: '1 per phase',
        text: hyperText(1),
        levels: [2, 3].map((l) => lv(hyperText(l), `${at(K.hyper.appetite, l)} Appetite`)),
      }),
      kaiSupport(2, 'Hyper II', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-support-t1',
        uses: '1 per phase',
        text: hyperIIText(1),
        changed: [`${at(K.hyper.stacksII, 1)} stacks`],
        levels: [lv(hyperIIText(2), `${at(K.hyper.stacksII, 2)} stacks`)],
      }),
      kaiSupport(3, 'Hyper III', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-support-t2',
        uses: '1 per phase',
        text: (lv) => `${hyperIIText(lv(HYPER_II))(lv)} They get another turn as well.`,
        changed: ['another turn'],
      }),
    ]),
    tree('kai-packer', 'packer', [
      kaiPacker(1, 'Carrier Dog', {
        step: 'new',
        kind: 'passive',
        text: carrierText(1),
        levels: [2, 3, 4].map((l) => lv(carrierText(l), `${at(K.carrierDog.resources, l)} more`)),
      }),
      kaiPacker(2, 'Carrier Dog II', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'kai-packer-t1',
        text: carrierIIText(1),
        changed: [s(at(K.carrierDog.itemsII, 1), 'more item')],
        levels: [lv(carrierIIText(2), s(at(K.carrierDog.itemsII, 2), 'more item'))],
      }),
      kaiPacker(3, 'Carrier Dog III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'kai-packer-t2',
        text: (lv) => `${carrierIIText(lv(CARRIER_II))(lv)} ${CARRIER_III[1]!}`,
        changed: ['can’t take Kai’s items or resources'],
        levels: [
          lv(
            (lv) => `${carrierIIText(lv(CARRIER_II))(lv)} ${CARRIER_III[2]!}`,
            'bites or durability',
          ),
        ],
      }),
    ]),
    tree('kai-controller', 'controller', [
      kaiController(1, 'Commander', {
        step: 'new',
        kind: 'usable',
        uses: '1 per day',
        text: `Once a day, ${commanderCore(1)}`,
        levels: [2, 3].map((l) => lv(`Once a day, ${commanderCore(l)}`, commanderCost(l))),
      }),
      kaiController(2, 'Commander II', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-controller-t1',
        uses: '1 per day',
        text: commanderII(1),
        changed: ['costs them nothing'],
        levels: [lv(commanderII(2), 'works on every hiker'), lv(commanderII(3), 'Motivated')],
      }),
      kaiController(3, 'Commander III', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-controller-t2',
        text: commanderIIIText(1),
        changed: [`once every ${at(K.commander.everyPhasesIII, 1)} phases`],
        levels: [lv(commanderIIIText(2), 'once a phase')],
      }),
    ]),
  ],
};

// ── Boss & Gracie ──────────────────────────────────────────────────────────

const G = B.bossGracie;
const bossStep = step('bossgracie-boss');
const gracieStep = step('bossgracie-gracie');

const BOSS = 'bossgracie-boss-t1';
const BOSS_II = 'bossgracie-boss-t2';
const GRACIE = 'bossgracie-gracie-t1';
const GRACIE_II = 'bossgracie-gracie-t2';

const bossOn = (energy: number, l: number) =>
  energy
    ? `Scavenging costs ${energy} more Energy and shows ${s(at(G.bossMode.cards, l), 'more card')}.`
    : `Scavenging shows ${s(at(G.bossMode.cards, l), 'more card')}.`;
const bossOff = (l: number) =>
  `A ${pct(at(G.bossModeII.freeChance, l))} chance scavenging costs no Energy.`;
/** Boss Mode II, on, at its level l, with Boss Mode's cards at the hiker's level. */
const bossOnII = (l: number) => fromLevel(BOSS, (b) => bossOn(at(G.bossModeII.energy, l), b));
const bossFlips = (l: number) => `${s(at(G.bossModeIII.flips, l), 'more flip')} when crafting.`;

const gracieOn = (l: number) => {
  const cost = at(G.gracieMode.appetite, l);
  const cheaper = at(G.gracieMode.cheaper, l);
  const chance = cheaper ? ` (a ${pct(cheaper)} chance it costs ${cost - 1})` : '';
  return `Scavenging costs ${cost} Appetite${chance} and you keep ${s(G.gracieMode.keep, 'more card')}.`;
};
/** Gracie Mode, on, at the hiker's level of it. */
const gracieOnNow = fromLevel(GRACIE, gracieOn);
const GRACIE_OFF_II = [
  '',
  'Wild cards are likelier.',
  'Wild cards are even likelier.',
  'Wild cards are even likelier, and Choice cards are likelier.',
  'Wild cards and Choice cards are even likelier.',
];
/** Gracie Mode II, off, at the hiker's level of it. */
const gracieOffNow = fromLevel(
  GRACIE_II,
  (l) => GRACIE_OFF_II[Math.min(l, GRACIE_OFF_II.length - 1)]!,
);
const GRACIE_ON_III = [
  '',
  'Item cards are likelier.',
  'Item cards and Choice item cards are likelier.',
  'Item cards are likelier, and Choice item cards even likelier.',
];

/** Double Trouble: the Tier 4 both paths share, at the end of Boss Mode's (it needs both Tier 3s). */
const DOUBLE_TROUBLE: TrailStep = {
  id: 'bossgracie-double-t4',
  tier: 4,
  name: 'Double Trouble',
  step: 'new',
  kind: 'passive',
  joins: 'bossgracie-gracie',
  text: `With Boss Mode and Gracie Mode both on: ${s(G.doubleTrouble.cards, 'more card')}, and keep ${G.doubleTrouble.keep} more.`,
};

const BOSS_GRACIE: HikerTrees = {
  hikerId: 'bossGracie',
  // TODO(wyatt): the spec gives no morale type for Boss & Gracie; Claude's guess.
  moraleType: 'extrovert',
  trees: [
    tree('bossgracie-boss', 'scavenger', [
      bossStep(1, 'Boss Mode', {
        step: 'new',
        kind: 'toggle',
        // TODO(wyatt): Claude's call: both modes start off, since each costs more when on.
        startsOff: true,
        on: bossOn(G.bossMode.energy, 1),
        off: 'Nothing.',
        levels: [2, 3].map((l) =>
          lvt(bossOn(G.bossMode.energy, l), 'Nothing.', s(at(G.bossMode.cards, l), 'more card')),
        ),
      }),
      bossStep(2, 'Boss Mode II', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'bossgracie-boss-t1',
        on: bossOnII(1),
        off: bossOff(1),
        changed: [`${at(G.bossModeII.energy, 1)} more Energy`, bossOff(1)],
        levels: [lvt(bossOnII(2), bossOff(2), pct(at(G.bossModeII.freeChance, 2)))],
      }),
      bossStep(3, 'Boss Mode III', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'bossgracie-boss-t2',
        on: (lv) => `${bossOnII(lv(BOSS_II))(lv)} ${bossFlips(1)}`,
        off: fromLevel(BOSS_II, bossOff),
        changed: [bossFlips(1)],
        levels: [2, 3].map((l) =>
          lvt(
            (lv) => `${bossOnII(lv(BOSS_II))(lv)} ${bossFlips(l)}`,
            fromLevel(BOSS_II, bossOff),
            s(at(G.bossModeIII.flips, l), 'more flip'),
          ),
        ),
      }),
      DOUBLE_TROUBLE,
    ]),
    tree('bossgracie-gracie', 'scavenger', [
      gracieStep(1, 'Gracie Mode', {
        step: 'new',
        kind: 'toggle',
        startsOff: true,
        on: gracieOn(1),
        off: 'Nothing.',
        levels: [2, 3, 4, 5].map((l) =>
          lvt(
            gracieOn(l),
            'Nothing.',
            at(G.gracieMode.cheaper, l)
              ? pct(at(G.gracieMode.cheaper, l))
              : `${at(G.gracieMode.appetite, l)} Appetite`,
          ),
        ),
      }),
      gracieStep(2, 'Gracie Mode II', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'bossgracie-gracie-t1',
        on: gracieOnNow,
        off: GRACIE_OFF_II[1]!,
        changed: [GRACIE_OFF_II[1]!],
        levels: [
          lvt(gracieOnNow, GRACIE_OFF_II[2]!, 'even likelier'),
          lvt(gracieOnNow, GRACIE_OFF_II[3]!, 'Choice cards are likelier'),
          lvt(gracieOnNow, GRACIE_OFF_II[4]!, 'Choice cards are even likelier'),
        ],
      }),
      gracieStep(3, 'Gracie Mode III', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'bossgracie-gracie-t2',
        on: (lv) => `${gracieOnNow(lv)} ${GRACIE_ON_III[1]!}`,
        off: gracieOffNow,
        changed: [GRACIE_ON_III[1]!],
        levels: [
          lvt((lv) => `${gracieOnNow(lv)} ${GRACIE_ON_III[2]!}`, gracieOffNow, 'Choice item cards'),
          // Its own part: Gracie Mode II's off words can say "even likelier" too.
          lvt(
            (lv) => `${gracieOnNow(lv)} ${GRACIE_ON_III[3]!}`,
            gracieOffNow,
            'Choice item cards even likelier',
          ),
        ],
      }),
    ]),
  ],
};

// ── Loki ───────────────────────────────────────────────────────────────────

const L = B.loki;
const lokiLeader = step('loki-leader');
const lokiNaturalist = step('loki-naturalist');
const lokiHardy = step('loki-hardy');

const bossCatText = (l: number) => {
  const more = at(L.bossCat.more, l);
  return `Loki gains ${at(L.bossCat.energy, l)} Energy leading a Move All${
    more ? `, with a ${pct(more)} chance of 1 more` : ''
  }.`;
};
const BOSS_CAT = 'loki-leader-t1';
/** Boss Cat II, with Boss Cat at the hiker's level. */
const bossCatII = fromLevel(
  BOSS_CAT,
  (l) => `${bossCatText(l)} The hikers she brings gain it too.`,
);

const WEATHER_WORDS = [
  'Energized in Rain.',
  'Energized in Rain, and in Snow too.',
  'Energized in any weather.',
];
const THUNDER = 'loki-naturalist-t1';
const THUNDER_II = 'loki-naturalist-t2';
/** Thunder God II at its level l, with Thunder God's weather at level `w`. */
const thunderII = (l: number, w: number) => {
  const luck = at(L.thunderGod.luckII, l);
  const parts = [
    `${L.thunderGod.stacksII} stacks`,
    ...(luck ? [`+${luck} Luck while Energized`] : []),
    ...(l >= L.thunderGod.motivatedFromII ? ['Motivated the first day'] : []),
  ];
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)!}` : parts[0]!;
  const weather = WEATHER_WORDS[Math.min(w, WEATHER_WORDS.length) - 1]!;
  return `${weather.slice(0, -1)}: ${list}.`;
};
const thunderIIText = (l: number) => fromLevel(THUNDER, (w) => thunderII(l, w));
/** Thunder God III's words before its own part: Thunder God II at the hiker's levels. */
const thunderIIBelow = (lv: LevelOf) => thunderII(lv(THUNDER_II), lv(THUNDER));
const THUNDER_III = [
  '',
  'Every hiker on her tile gets it.',
  'Every hiker within 1 tile of her gets it.',
  'Every hiker gets it, everywhere.',
];

const garfieldText = (l: number) =>
  `A ${pct(at(L.garfield.chance, l))} chance of +${L.garfield.appetite} Appetite from food.`;
const GARFIELD = 'loki-hardy-t1';
const GARFIELD_II = 'loki-hardy-t2';
const GARFIELD_II_WORDS = [
  '',
  `+${L.garfield.moraleII} Morale from food.`,
  `+${L.garfield.moraleII} Morale from food, and +${L.garfield.luckII} Luck while at max Morale.`,
];
/** Garfield II at its level l, with Garfield at the hiker's level. */
const garfieldII = (l: number) =>
  fromLevel(GARFIELD, (g) => `${garfieldText(g)} ${GARFIELD_II_WORDS[l]!}`);
/** Garfield III's words before its own part: Garfield II at the hiker's levels. */
const garfieldIIBelow = (lv: LevelOf) =>
  garfieldII(Math.min(lv(GARFIELD_II), GARFIELD_II_WORDS.length - 1))(lv);
const garfieldIII = (l: number) =>
  `A food’s last bite gives ${at(L.garfield.lastBiteIII, l)} more Appetite.`;

const LOKI: HikerTrees = {
  hikerId: 'loki',
  // TODO(wyatt): the spec gives no morale type for Loki; Claude's guess.
  moraleType: 'introvert',
  trees: [
    tree('loki-leader', 'leader', [
      lokiLeader(1, 'Boss Cat', {
        step: 'new',
        kind: 'passive',
        text: bossCatText(1),
        levels: [2, 3, 4, 5].map((l) =>
          lv(
            bossCatText(l),
            at(L.bossCat.energy, l) !== at(L.bossCat.energy, l - 1)
              ? `${at(L.bossCat.energy, l)} Energy`
              : pct(at(L.bossCat.more, l)),
          ),
        ),
      }),
      lokiLeader(2, 'Boss Cat II', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-leader-t1',
        text: bossCatII,
        changed: ['The hikers she brings gain it too.'],
      }),
      lokiLeader(3, 'Boss Cat III', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'loki-leader-t2',
        on: bossCatII,
        off: (lv) => `${bossCatII(lv)} Boss Cat’s Energy is Appetite instead.`,
        changed: ['Boss Cat’s Energy is Appetite instead.'],
      }),
    ]),
    tree('loki-naturalist', 'naturalist', [
      lokiNaturalist(1, 'Thunder God', {
        step: 'new',
        kind: 'passive',
        text: WEATHER_WORDS[0]!,
        levels: [lv(WEATHER_WORDS[1]!, 'in Snow too'), lv(WEATHER_WORDS[2]!, 'any weather')],
      }),
      lokiNaturalist(2, 'Thunder God II', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-naturalist-t1',
        text: thunderIIText(1),
        changed: [`${L.thunderGod.stacksII} stacks`],
        levels: [
          lv(thunderIIText(2), `+${at(L.thunderGod.luckII, 2)} Luck`),
          lv(thunderIIText(3), 'Motivated the first day'),
          lv(thunderIIText(4), `+${at(L.thunderGod.luckII, 4)} Luck`),
        ],
      }),
      lokiNaturalist(3, 'Thunder God III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-naturalist-t2',
        text: (lv) => `${thunderIIBelow(lv)} ${THUNDER_III[1]!}`,
        changed: ['on her tile'],
        levels: [
          lv((lv) => `${thunderIIBelow(lv)} ${THUNDER_III[2]!}`, 'within 1 tile'),
          lv((lv) => `${thunderIIBelow(lv)} ${THUNDER_III[3]!}`, 'everywhere'),
        ],
      }),
    ]),
    tree('loki-hardy', 'hardy', [
      lokiHardy(1, 'Garfield', {
        step: 'new',
        kind: 'passive',
        text: garfieldText(1),
        levels: [2, 3, 4].map((l) => lv(garfieldText(l), pct(at(L.garfield.chance, l)))),
      }),
      lokiHardy(2, 'Garfield II', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-hardy-t1',
        text: garfieldII(1),
        changed: [`+${L.garfield.moraleII} Morale`],
        levels: [lv(garfieldII(2), `+${L.garfield.luckII} Luck while at max Morale`)],
      }),
      lokiHardy(3, 'Garfield III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-hardy-t2',
        text: (lv) => `${garfieldIIBelow(lv)} ${garfieldIII(1)}`,
        changed: [`${at(L.garfield.lastBiteIII, 1)} more Appetite`],
        levels: [
          lv(
            (lv) => `${garfieldIIBelow(lv)} ${garfieldIII(2)}`,
            `${at(L.garfield.lastBiteIII, 2)} more Appetite`,
          ),
        ],
      }),
    ]),
  ],
};

export const TREES_DEC5_A: readonly HikerTrees[] = [KAI, BOSS_GRACIE, LOKI];
