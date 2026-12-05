/**
 * The Dec 5 hikers' Skill Trails (48-hikers-games-and-gallery.md, section 4;
 * the words from 48-game-text.md, "New hikers' paths"): Kai, Boss & Gracie and Loki.
 * Their steps' effects are in effectsDec5a.ts, their numbers in BALANCE.trails.
 *
 * As in trees.ts, an upgrade's text starts with the words of the step it
 * upgrades (at that step's last level) and adds its own, so the trait the
 * hiker holds says everything it does.
 */
import { at, B, lv, lvt, pct, step, tree, type HikerTrees, type TrailStep } from './treeKit';

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ── Kai ────────────────────────────────────────────────────────────────────

const K = B.kai;
const kaiSupport = step('kai-support');
const kaiPacker = step('kai-packer');
const kaiController = step('kai-controller');

const hyperText = (l: number) =>
  `Once a phase, for ${at(K.hyper.appetite, l)} Appetite, a hiker on Kai’s tile is Energized for a day.`;
const HYPER_TOP = hyperText(K.hyper.appetite.length);
const hyperII = (l: number) => `They get ${at(K.hyper.stacksII, l)} stacks of Energized.`;
const HYPER_II_TOP = `${HYPER_TOP} ${hyperII(K.hyper.stacksII.length)}`;

const carrierText = (l: number) =>
  `Kai can carry ${s(at(K.carrierDog.resources, l), 'more resource')}.`;
const carrierII = (l: number) =>
  `Kai can carry ${s(at(K.carrierDog.resources, K.carrierDog.resources.length), 'more resource')} and ${s(at(K.carrierDog.itemsII, l), 'more item')}.`;
const CARRIER_II_TOP = carrierII(K.carrierDog.itemsII.length);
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
const COMMANDER_TOP = commanderCore(K.commander.freeAt);
const COMMANDER_II = [
  '',
  'Commander costs them nothing.',
  'Commander costs them nothing and works on every hiker.',
  `Commander costs them nothing, works on every hiker and makes them Motivated for ${s(K.commander.motivatedPhases, 'phase')}.`,
];
const commanderIII = (l: number) =>
  at(K.commander.everyPhasesIII, l) > 1
    ? `Commander can be used once every ${at(K.commander.everyPhasesIII, l)} phases.`
    : 'Commander can be used once a phase.';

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
        text: `${HYPER_TOP} ${hyperII(1)}`,
        changed: [`${at(K.hyper.stacksII, 1)} stacks`],
        levels: [lv(`${HYPER_TOP} ${hyperII(2)}`, `${at(K.hyper.stacksII, 2)} stacks`)],
      }),
      kaiSupport(3, 'Hyper III', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-support-t2',
        uses: '1 per phase',
        text: `${HYPER_II_TOP} They get another turn as well.`,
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
        text: carrierII(1),
        changed: [s(at(K.carrierDog.itemsII, 1), 'more item')],
        levels: [lv(carrierII(2), s(at(K.carrierDog.itemsII, 2), 'more item'))],
      }),
      kaiPacker(3, 'Carrier Dog III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'kai-packer-t2',
        text: `${CARRIER_II_TOP} ${CARRIER_III[1]!}`,
        changed: ['can’t take Kai’s items or resources'],
        levels: [lv(`${CARRIER_II_TOP} ${CARRIER_III[2]!}`, 'bites or durability')],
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
        text: `Once a day, ${COMMANDER_TOP} ${COMMANDER_II[1]!}`,
        changed: ['costs them nothing'],
        levels: [
          lv(`Once a day, ${COMMANDER_TOP} ${COMMANDER_II[2]!}`, 'works on every hiker'),
          lv(`Once a day, ${COMMANDER_TOP} ${COMMANDER_II[3]!}`, 'Motivated'),
        ],
      }),
      kaiController(3, 'Commander III', {
        step: 'upgrade',
        kind: 'usable',
        upgrades: 'kai-controller-t2',
        text: `${COMMANDER_TOP} ${COMMANDER_II[3]!} ${commanderIII(1)}`,
        changed: [`once every ${at(K.commander.everyPhasesIII, 1)} phases`],
        levels: [lv(`${COMMANDER_TOP} ${COMMANDER_II[3]!} ${commanderIII(2)}`, 'once a phase')],
      }),
    ]),
  ],
};

// ── Boss & Gracie ──────────────────────────────────────────────────────────

const G = B.bossGracie;
const bossStep = step('bossgracie-boss');
const gracieStep = step('bossgracie-gracie');

const bossOn = (energy: number, l: number) =>
  energy
    ? `Scavenging costs ${energy} more Energy and shows ${s(at(G.bossMode.cards, l), 'more card')}.`
    : `Scavenging shows ${s(at(G.bossMode.cards, l), 'more card')}.`;
const BOSS_CARDS_TOP = G.bossMode.cards.length;
const bossOff = (l: number) =>
  `A ${pct(at(G.bossModeII.freeChance, l))} chance scavenging costs no Energy.`;
const BOSS_II_TOP = G.bossModeII.energy.length;
const bossOnII = (l: number) => bossOn(at(G.bossModeII.energy, l), BOSS_CARDS_TOP);
const bossFlips = (l: number) => `${s(at(G.bossModeIII.flips, l), 'more flip')} when crafting.`;

const gracieOn = (l: number) => {
  const cost = at(G.gracieMode.appetite, l);
  const cheaper = at(G.gracieMode.cheaper, l);
  const chance = cheaper ? ` (a ${pct(cheaper)} chance it costs ${cost - 1})` : '';
  return `Scavenging costs ${cost} Appetite${chance} and you keep ${s(G.gracieMode.keep, 'more card')}.`;
};
const GRACIE_TOP = gracieOn(G.gracieMode.appetite.length);
const GRACIE_OFF_II = [
  '',
  'Wild cards are likelier.',
  'Wild cards are even likelier.',
  'Wild cards are even likelier, and Choice cards are likelier.',
  'Wild cards and Choice cards are even likelier.',
];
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
        on: `${bossOnII(BOSS_II_TOP)} ${bossFlips(1)}`,
        off: bossOff(BOSS_II_TOP),
        changed: [bossFlips(1)],
        levels: [2, 3].map((l) =>
          lvt(
            `${bossOnII(BOSS_II_TOP)} ${bossFlips(l)}`,
            bossOff(BOSS_II_TOP),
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
        on: GRACIE_TOP,
        off: GRACIE_OFF_II[1]!,
        changed: [GRACIE_OFF_II[1]!],
        levels: [
          lvt(GRACIE_TOP, GRACIE_OFF_II[2]!, 'even likelier'),
          lvt(GRACIE_TOP, GRACIE_OFF_II[3]!, 'Choice cards are likelier'),
          lvt(GRACIE_TOP, GRACIE_OFF_II[4]!, 'Choice cards are even likelier'),
        ],
      }),
      gracieStep(3, 'Gracie Mode III', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'bossgracie-gracie-t2',
        on: `${GRACIE_TOP} ${GRACIE_ON_III[1]!}`,
        off: GRACIE_OFF_II[4]!,
        changed: [GRACIE_ON_III[1]!],
        levels: [
          lvt(`${GRACIE_TOP} ${GRACIE_ON_III[2]!}`, GRACIE_OFF_II[4]!, 'Choice item cards'),
          lvt(`${GRACIE_TOP} ${GRACIE_ON_III[3]!}`, GRACIE_OFF_II[4]!, 'even likelier'),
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
const BOSS_CAT_TOP = bossCatText(L.bossCat.energy.length);
const BOSS_CAT_II = `${BOSS_CAT_TOP} The hikers she brings gain it too.`;

const WEATHER_WORDS = [
  'Energized in Rain.',
  'Energized in Rain, and in Snow too.',
  'Energized in any weather.',
];
const THUNDER_TOP = WEATHER_WORDS[WEATHER_WORDS.length - 1]!;
const thunderII = (l: number) => {
  const luck = at(L.thunderGod.luckII, l);
  const parts = [
    `${L.thunderGod.stacksII} stacks`,
    ...(luck ? [`+${luck} Luck while Energized`] : []),
    ...(l >= L.thunderGod.motivatedFromII ? ['Motivated the first day'] : []),
  ];
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)!}` : parts[0]!;
  return `${THUNDER_TOP.slice(0, -1)}: ${list}.`;
};
const THUNDER_II_TOP = thunderII(L.thunderGod.luckII.length);
const THUNDER_III = [
  '',
  'Every hiker on her tile gets it.',
  'Every hiker within 1 tile of her gets it.',
  'Every hiker gets it, everywhere.',
];

const garfieldText = (l: number) =>
  `A ${pct(at(L.garfield.chance, l))} chance of +${L.garfield.appetite} Appetite from food.`;
const GARFIELD_TOP = garfieldText(L.garfield.chance.length);
const GARFIELD_II = [
  '',
  `+${L.garfield.moraleII} Morale from food.`,
  `+${L.garfield.moraleII} Morale from food, and +${L.garfield.luckII} Luck while at max Morale.`,
];
const GARFIELD_II_TOP = `${GARFIELD_TOP} ${GARFIELD_II[2]!}`;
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
        text: BOSS_CAT_II,
        changed: ['The hikers she brings gain it too.'],
      }),
      lokiLeader(3, 'Boss Cat III', {
        step: 'upgrade',
        kind: 'toggle',
        upgrades: 'loki-leader-t2',
        on: BOSS_CAT_II,
        off: `${BOSS_CAT_II} Boss Cat’s Energy is Appetite instead.`,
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
        text: thunderII(1),
        changed: [`${L.thunderGod.stacksII} stacks`],
        levels: [
          lv(thunderII(2), `+${at(L.thunderGod.luckII, 2)} Luck`),
          lv(thunderII(3), 'Motivated the first day'),
          lv(thunderII(4), `+${at(L.thunderGod.luckII, 4)} Luck`),
        ],
      }),
      lokiNaturalist(3, 'Thunder God III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-naturalist-t2',
        text: `${THUNDER_II_TOP} ${THUNDER_III[1]!}`,
        changed: ['on her tile'],
        levels: [
          lv(`${THUNDER_II_TOP} ${THUNDER_III[2]!}`, 'within 1 tile'),
          lv(`${THUNDER_II_TOP} ${THUNDER_III[3]!}`, 'everywhere'),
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
        text: `${GARFIELD_TOP} ${GARFIELD_II[1]!}`,
        changed: [`+${L.garfield.moraleII} Morale`],
        levels: [lv(GARFIELD_II_TOP, `+${L.garfield.luckII} Luck while at max Morale`)],
      }),
      lokiHardy(3, 'Garfield III', {
        step: 'upgrade',
        kind: 'passive',
        upgrades: 'loki-hardy-t2',
        text: `${GARFIELD_II_TOP} ${garfieldIII(1)}`,
        changed: [`${at(L.garfield.lastBiteIII, 1)} more Appetite`],
        levels: [
          lv(
            `${GARFIELD_II_TOP} ${garfieldIII(2)}`,
            `${at(L.garfield.lastBiteIII, 2)} more Appetite`,
          ),
        ],
      }),
    ]),
  ],
};

export const TREES_DEC5_A: readonly HikerTrees[] = [KAI, BOSS_GRACIE, LOKI];
