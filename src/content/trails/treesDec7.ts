/**
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, Part C; the words from
 * 55-game-text.md, "Part C: five new hikers"): the Skill Trails of Mindy,
 * Wywee, Graduate Mom, Pepper and Goldie. Their steps' effects are in
 * effectsDec7.ts, their numbers in BALANCE.trails (mindy, wywee, graduateMom,
 * pepper and goldie).
 *
 * An upgrade is written out (42-phase-12e.md, section 11): the step it builds
 * on at the level the hiker has learned it (58-hikers-unlocks-and-crafters.md,
 * section 11; Level 1 with no hiker), then what's new, with the new part in
 * `changed`.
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
  type StepLevel,
} from './treeKit';

const MI = B.mindy;
const WY = B.wywee;
const GM = B.graduateMom;
const PE = B.pepper;
const GO = B.goldie;

const mindyLeader = step('mindy-leader');
const mindySmith = step('mindy-smith');
const mindySupport = step('mindy-support');
const wyweeTrekker = step('wywee-trekker');
const wyweeController = step('wywee-controller');
const wyweeScout = step('wywee-scout');
const gradAcademic = step('graduateMom-academic');
const gradMoneymaker = step('graduateMom-moneymaker');
const gradPacker = step('graduateMom-packer');
const pepperTrekker = step('pepper-trekker');
const pepperHardy = step('pepper-hardy');
const goldieSupport = step('goldie-support');
const goldieCrafter = step('goldie-crafter');

/** The steps whose learned level an upgrade's words read. */
const BF_I = 'mindy-leader-t1';
const BF_II = 'mindy-leader-t2';
const LLL_I = 'mindy-support-t1';
const TROOPER_I = 'wywee-trekker-t1';
const TROOPER_II = 'wywee-trekker-t2';
const AW_I = 'graduateMom-academic-t1';
const AW_II = 'graduateMom-academic-t2';
const SD_I = 'graduateMom-moneymaker-t1';
const SS_I = 'graduateMom-packer-t1';
const SHIFTY = 'pepper-trekker-t1';
const TROUBLE = 'pepper-hardy-t1';
const AWAKE_I = 'pepper-hardy-t3';
const CHILD = 'goldie-support-t1';
const HAND = 'goldie-support-t2';

const top = (values: readonly unknown[]) => values.length;

// ── Mindy: Leader (Best Friend) ─────────────────────────────────────────────

const BF = MI.bestFriend;
const others = (n: number) => (n <= 1 ? 'only 1 other hiker' : `up to ${n} other hikers`);
const brings = (n: number) => (n <= 1 ? 'the hiker she brings' : 'the hikers she brings');
/** Best Friend at a level, for this many others (Best Friend III raises it). */
const bestFriend = (l: number, n = 1) => {
  const cost = l >= 3 ? 'it costs no Appetite' : `it costs ${BF.appetiteOff} less Appetite`;
  const head = `When Mindy moves the group with ${others(n)}, ${cost}`;
  if (l >= 4) return `${head}, and Mindy and ${brings(n)} each gain ${BF.energy} Energy.`;
  if (l >= 2) return `${head}, and Mindy gains ${BF.energy} Energy.`;
  return `${head}.`;
};
const keepsTurns = (n: number) =>
  n <= 1
    ? 'A Best Friend move doesn’t use the other hiker’s turn'
    : 'A Best Friend move doesn’t use the other hikers’ turns';
const NO_EXTRAS_BF = 'it pays no extra costs for special lines';
const AGAIN = 'Mindy gets another turn after it, but can’t move again this phase.';
/** Best Friend II, with Best Friend at its learned level. */
const bestFriendII =
  (l: number, n = 1) =>
  (lvOf: LevelOf): string => {
    const keeps = l >= 2 ? `${keepsTurns(n)}, and ${NO_EXTRAS_BF}.` : `${keepsTurns(n)}.`;
    return `${bestFriend(lvOf(BF_I), n)} ${keeps}${l >= 3 ? ` ${AGAIN}` : ''}`;
  };
/** Best Friend III, with Best Friend and Best Friend II at their learned levels. */
const bestFriendIII = (l: number) => (lvOf: LevelOf) =>
  bestFriendII(lvOf(BF_II), at(BF.maxBrought.slice(1), l))(lvOf);

// ── Mindy: Smith (First Aid, Seen Some Things, Field Medic) ─────────────────

/**
 * The medical recipes Mindy's steps teach, by level (55, section 28): First
 * Aid's four, then Field Medic's two (its levels 2 and 3).
 */
export const MINDY_RECIPES = {
  firstAid: ['bandaid', 'helloKittyBandaid', 'ointment', 'bandages'],
  fieldMedic: ['healingSpray', 'medkit'],
} as const;
/** What the words call them. */
const RECIPE_WORDS: Readonly<Record<string, string>> = {
  bandaid: 'Bandaids',
  helloKittyBandaid: 'Hello Kitty Bandaids',
  ointment: 'Ointment',
  bandages: 'Bandages',
  healingSpray: 'Healing Spray',
  medkit: 'the Medkit',
};
const listed = (ids: readonly string[]) => {
  const words = ids.map((id) => RECIPE_WORDS[id] ?? id);
  return words.length <= 1
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
};
const recipes = (who: string, ids: readonly string[]) =>
  `${who} the recipe${ids.length === 1 ? '' : 's'} for ${listed(ids)}`;
const firstAid = (l: number) => `${recipes('Mindy knows', MINDY_RECIPES.firstAid.slice(0, l))}.`;

const MED = MI.medical;
const LIKELIER = 'Medical tools are likelier when Mindy crafts tools';
const EVEN = 'Medical tools are even likelier when Mindy crafts tools';
const MED_QUALITY = `the ones she crafts get +${MED.quality} Quality`;
const MED_FLIPS = `Her tool crafts reveal ${MED.flips} more cards.`;
const seenSomeThings = (l: number) => {
  const head = l >= 3 ? EVEN : LIKELIER;
  const quality = l >= 2 ? `${head}, and ${MED_QUALITY}.` : `${head}.`;
  return l >= 4 ? `${quality} ${MED_FLIPS}` : quality;
};
const MED_USE = `Medical tools Mindy crafts get +${MED.uses} use`;
const fieldMedic = (l: number) =>
  l >= 2
    ? `${MED_USE}, and ${recipes('she knows', MINDY_RECIPES.fieldMedic.slice(0, l - 1))}.`
    : `${MED_USE}.`;

// ── Mindy: Support (Live Laugh Love) ────────────────────────────────────────

const LLL = MI.liveLaughLove;
const STATS = 'Morale, Appetite or Energy';
const liveLaughLove = (l: number) =>
  `At the start of each phase, a ${pct(at(LLL.chance, l))} chance a random hiker on Mindy’s tile gains ${LLL.amount[0]} ${STATS}.`;
const EACH = 'each hiker on Mindy’s tile';
const gains = (n: number) => `gain ${n} ${STATS}`;
/** Live Laugh Love II and III, with Live Laugh Love's chance at its learned level. */
const eachRolls = (n: number) => (lvOf: LevelOf) =>
  `At the start of each phase, ${EACH} has a ${pct(at(LLL.chance, lvOf(LLL_I)))} chance to ${gains(n)}.`;

// ── Wywee: Trekker (Trooper, Super Trooper) ─────────────────────────────────

const TROOPER = 'Wywee pays no extra costs for special lines';
const TROOPER_MORALE = `+${WY.trooper.morale} Morale each time he crosses one (paved too)`;
const trooper = (l: number) => (l >= 2 ? `${TROOPER}, and gets ${TROOPER_MORALE}.` : `${TROOPER}.`);
const BAD_TO_NORMAL = 'a steep, muddy or rough line he crosses turns normal afterwards';
const NORMAL_TO_PAVED = 'a normal line turns paved';
const EVERY_PAVED = 'every line he crosses turns paved afterwards';
const ANY_MORALE = 'At any Morale';
/** Trooper II's sentence at a level (at any Morale with Trooper III's level 2). */
const lineTurns = (l: number, anyMorale = false) => {
  const when = anyMorale ? ANY_MORALE : `At ${at(WY.trooperII.atMorale, l)} or more Morale`;
  if (l >= 4) return `${when}, ${EVERY_PAVED}.`;
  if (l >= 3) return `${when}, ${BAD_TO_NORMAL}, and ${NORMAL_TO_PAVED}.`;
  return `${when}, ${BAD_TO_NORMAL}.`;
};
/** Trooper II, with Trooper at its learned level. */
const trooperII = (l: number) => (lvOf: LevelOf) => `${trooper(lvOf(TROOPER_I))} ${lineTurns(l)}`;
const GROUP = 'Trooper covers the whole group on a Move All he’s in.';
/** Trooper III, with Trooper and Trooper II at their learned levels. */
const trooperIII = (l: number) => (lvOf: LevelOf) =>
  `${trooper(lvOf(TROOPER_I))} ${lineTurns(lvOf(TROOPER_II), l >= 2)} ${GROUP}`;

const ST = WY.superTrooper.perPhase;
const PAVED_TURN = 'Crossing a paved line doesn’t use Wywee’s turn';
const MOVE_ALL_TURN = 'a Move All across one uses no one’s turn';
const EVERY_ST = 'Every hiker has Super Trooper';
const superTrooper = (l: number) => {
  if (l >= 3) {
    return `${EVERY_ST}: crossing a paved line doesn’t use their turn, and ${MOVE_ALL_TURN} (up to ${ST} a phase each).`;
  }
  if (l >= 2) return `${PAVED_TURN}, and ${MOVE_ALL_TURN} (up to ${ST} a phase).`;
  return `${PAVED_TURN} (up to ${ST} a phase).`;
};

// ── Wywee: Controller (Dictator, LAH!) ──────────────────────────────────────

const DI = WY.dictator;
const DICTATED = `another hiker on Wywee’s tile draws ${DI.cards} more cards when they scavenge, or reveals ${DI.flips} more when they craft, this phase`;
const DI_LUCK = `They get +${DI.luck} Luck this phase too.`;
const dictator = (l: number) => {
  const words = `For ${at(DI.energy, l)} Energy, ${DICTATED}.`;
  return l >= 3 ? `${words} ${DI_LUCK}` : words;
};
const lah = (l: number) =>
  `For ${at(WY.lah.appetite, l)} Appetite, another hiker on Wywee’s tile gets another turn.`;
const FREE = 'Dictator and LAH! cost nothing';
const ANYWHERE = 'reach any hiker, on any tile';
const times = (n: number) => (n === 2 ? 'twice' : `${n} times`);
const TWICE = `Dictator and LAH! can each be used ${times(top(DI.uses) > 1 ? DI.uses[1]! : 2)} a phase.`;

// ── Wywee: Scout (Hike and Seek, Seeker; 58, section 5) ─────────────────────
// Written with the levels he has learned (58, section 11): an upgrade reads
// the step below at the level he has it.

const HAS = WY.hikeAndSeek;
const SLIP = 'Moving from a tile with other hikers to one with none costs Wywee no Appetite';
const SLIP_ENERGY = `and he gains ${HAS.energy} Energy`;
const SLIP_APPETITE = `and ${HAS.appetite} Appetite`;
const hikeAndSeek = (l: number) =>
  l >= 3
    ? `${SLIP}, ${SLIP_ENERGY} ${SLIP_APPETITE}.`
    : l >= 2
      ? `${SLIP}, ${SLIP_ENERGY}.`
      : `${SLIP}.`;
const COME = 'Hikers moving onto a tile where Wywee is alone pay no Appetite';
const EVEN_IF = 'even if others are there too';
const hikeAndSeekII = (l: number) =>
  fromLevel(
    'wywee-scout-t1',
    (one) => `${hikeAndSeek(one)} ${COME}${l >= 2 ? `, ${EVEN_IF}` : ''}.`,
  );
const SEEK = 'Wywee learns whether a connected tile has a challenge';
const AND_TIER = 'and its Tier';
const ONCE_A_PHASE = 'Once a phase';
const seeker = (l: number) =>
  `${l >= 3 ? ONCE_A_PHASE : 'Once a day'}, ${SEEK}${l >= 2 ? `, ${AND_TIER}` : ''}. It doesn’t use his turn.`;
const EVERY_TILE = 'It checks every connected tile at once';
const REVEALS = 'and reveals the challenges';
const seekerII = (l: number) =>
  fromLevel(
    'wywee-scout-t3',
    (three) => `${seeker(three)} ${EVERY_TILE}${l >= 2 ? `, ${REVEALS}` : ''}.`,
  );

// ── Graduate Mom: Academic (Academic Weapon) ────────────────────────────────

const AW = GM.academicWeapon;
/** Who Academic Weapon inspires, by its level. */
const AW_WHO = [
  'Graduate Mom is Inspired',
  'Graduate Mom and 1 other random hiker on her tile are Inspired',
  'every hiker on Graduate Mom’s tile is Inspired',
  'every hiker is Inspired',
];
const AW_CHANGED = [
  '1 other random hiker on her tile',
  'every hiker on Graduate Mom’s tile',
  'every hiker is Inspired',
];
const academicWeapon = (l: number) =>
  `${AW.energy} Energy each phase, and ${AW_WHO[l - 1]} that phase.`;
const lasting = (t: { n: number; unit: string }) =>
  `${t.n} ${t.n === 1 ? t.unit.replace(/s$/, '') : t.unit}`;
const AW_AGAIN = 'again each time it runs out';
/** Who Academic Weapon inspires at its learned level, and for how long (II's level). */
const awWho = (lvOf: LevelOf, l: number) =>
  `${AW_WHO[Math.min(lvOf(AW_I), AW_WHO.length) - 1]} for ${lasting(AW.lasts[Math.min(l, AW.lasts.length - 1)]!)}`;
/** Academic Weapon II, with Academic Weapon at its learned level. */
const awII = (l: number) => (lvOf: LevelOf) =>
  `${AW.energy} Energy, and ${awWho(lvOf, l)}; ${AW_AGAIN}.`;
const AW_ALWAYS = 'costs no Energy and is always on';
/** Academic Weapon III, with Academic Weapon and Academic Weapon II at their learned levels. */
const awIII = (lvOf: LevelOf) =>
  `Academic Weapon ${AW_ALWAYS}: ${awWho(lvOf, lvOf(AW_II))}, ${AW_AGAIN}.`;

// ── Graduate Mom: Moneymaker (Supply and Demand, Insider Trading) ───────────

const SD = GM.supplyAndDemand;
const capsMore = (n: number) => `${n} more cap${n === 1 ? '' : 's'}`;
const supplyAndDemand = (l: number) =>
  `Resources in demand at a ranger station pay Graduate Mom ${capsMore(at(SD.caps, l))} each.`;
const moreInDemand = (n: number) => `${n} more resource${n === 1 ? '' : 's'} in demand`;
/** Supply and Demand II, with Supply and Demand at its learned level. */
const supplyAndDemandII = (l: number) => (lvOf: LevelOf) =>
  `${supplyAndDemand(lvOf(SD_I))} Each ranger station has ${moreInDemand(at(SD.moreInDemand, l))}.`;
const insider = (l: number) =>
  `For ${at(GM.insiderTrading.energy, l)} Energy, see 1 resource that will be in demand at the next ranger station.`;

// ── Graduate Mom: Packer (Surplus Seller, Long Distance Logistics) ──────────

const SS = GM.surplusSeller;
const capsWord = (n: number) => `${n} cap${n === 1 ? '' : 's'}`;
const surplus = (caps: number, max: number) =>
  `When resources Graduate Mom gains don’t fit, she gets ${capsWord(caps)} for each one over, up to ${max} each time.`;
const threeChance = (l: number) =>
  `Each has a ${pct(at(SS.threeChance, l))} chance to be ${capsWord(SS.three)}.`;
/** Surplus Seller II, with Surplus Seller's most at once at its learned level. */
const surplusII = (l: number) => (lvOf: LevelOf) => {
  const words = surplus(at(SS.caps, 2), at(SS.max, lvOf(SS_I)));
  return l >= 2 ? `${words} ${threeChance(l)}` : words;
};
const LOGISTICS = 'When Graduate Mom drops an item, the party gets';
const logistics = (l: number) => {
  const less = at(GM.logistics.less, l);
  return less > 0
    ? `${LOGISTICS} its sell price, less ${less}, in caps.`
    : `${LOGISTICS} its whole sell price in caps.`;
};

// ── Pepper: Trekker (Shifty, Hidden, Teleport) ──────────────────────────────

const SNEAK = 'When no one else is on his tile, Pepper can move to';
const SHIFTY_REST =
  'A challenge he triggers or beats alone stays on its tile. He can’t check in by himself.';
const NO_EXTRAS = 'His moves pay no extra costs for special lines.';
const reach = (lines: number) =>
  lines <= 1 ? 'a tile next to his' : `a tile up to ${lines} lines away`;
const shifty = (lines: number, extras: boolean) =>
  `${SNEAK} ${reach(lines)}. ${SHIFTY_REST}${extras ? ` ${NO_EXTRAS}` : ''}`;
/** Shifty II at its level: how far, with Shifty at its learned level (level 2: no extras). */
const shiftyII = (l: number) => (lvOf: LevelOf) =>
  shifty(at(PE.shifty.range.slice(1), l), lvOf(SHIFTY) >= 2);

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
const tileLess = (l: number) =>
  `Everyone on Pepper’s tile is ${pct(1 - at(T.tile, l))} less likely to have a night event.`;
/** Troublemaker II, with Troublemaker at its learned level. */
const troublemakerII = (l: number) => (lvOf: LevelOf) =>
  `${troublemaker(lvOf(TROUBLE))} ${tileLess(l)}`;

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
/** Golden Child II, with Golden Child at its learned level. */
const childII = (l: number) => (lvOf: LevelOf) => `${goldenChild(lvOf(CHILD))} ${craftedHere(l)}`;
const craftedHere = (l: number) =>
  `Items crafted on Goldie’s tile get +${at(GC.quality, l)} Quality.`;

const GH = GO.goldenHand;
const cards = (n: number) => `${n} more card${n === 1 ? '' : 's'}`;
const goldenHand = (l: number) => {
  const crafts = `Goldie’s crafts reveal ${cards(at(GH.flips, l))}`;
  const draws = at(GH.cards, l);
  return draws > 0 ? `${crafts}, and his scavenges draw ${cards(draws)}.` : `${crafts}.`;
};
const SHARED = [
  'Every hiker on Goldie’s tile has Golden Hand.',
  'Every hiker on Goldie’s tile, and on the tiles next to Goldie’s, has Golden Hand.',
  'Every hiker, everywhere, has Golden Hand.',
];
/** Golden Hand II, with Golden Hand at its learned level. */
const handII = (l: number) => (lvOf: LevelOf) => `${goldenHand(lvOf(HAND))} ${SHARED[l - 1]}`;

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
    hikerId: 'mindy',
    // 55 §26 (Claude's call, kept): Ambivert.
    moraleType: 'ambivert',
    trees: [
      tree('mindy-leader', 'leader', [
        mindyLeader(1, 'Best Friend', {
          step: 'new',
          kind: 'passive',
          text: bestFriend(1),
          levels: [
            lv(bestFriend(2), `Mindy gains ${BF.energy} Energy`),
            lv(bestFriend(3), 'no Appetite'),
            lv(bestFriend(4), brings(1)),
          ],
        }),
        mindyLeader(2, 'Best Friend II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mindy-leader-t1',
          text: bestFriendII(1),
          changed: [`${keepsTurns(1)}.`],
          levels: [lv(bestFriendII(2), NO_EXTRAS_BF), lv(bestFriendII(3), AGAIN)],
        }),
        mindyLeader(3, 'Best Friend III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mindy-leader-t2',
          text: bestFriendIII(1),
          changed: [others(at(BF.maxBrought.slice(1), 1))],
          levels: [lv(bestFriendIII(2), others(at(BF.maxBrought.slice(1), 2)))],
        }),
      ]),
      tree('mindy-smith', 'smith', [
        mindySmith(1, 'First Aid', {
          step: 'new',
          kind: 'passive',
          text: firstAid(1),
          levels: [2, 3, 4].map((l) =>
            lv(firstAid(l), RECIPE_WORDS[MINDY_RECIPES.firstAid[l - 1]!]),
          ),
        }),
        mindySmith(2, 'Seen Some Things', {
          step: 'new',
          kind: 'passive',
          text: seenSomeThings(1),
          levels: [
            lv(seenSomeThings(2), MED_QUALITY),
            lv(seenSomeThings(3), 'even likelier'),
            lv(seenSomeThings(4), MED_FLIPS),
          ],
        }),
        mindySmith(3, 'Field Medic', {
          step: 'new',
          kind: 'passive',
          text: fieldMedic(1),
          levels: [
            lv(fieldMedic(2), recipes('she knows', MINDY_RECIPES.fieldMedic.slice(0, 1))),
            lv(fieldMedic(3), RECIPE_WORDS.medkit),
          ],
        }),
      ]),
      tree('mindy-support', 'support', [
        mindySupport(1, 'Live Laugh Love', {
          step: 'new',
          kind: 'passive',
          text: liveLaughLove(1),
          levels: [2, 3, 4].map((l) => lv(liveLaughLove(l), pct(at(LLL.chance, l)))),
        }),
        mindySupport(2, 'Live Laugh Love II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mindy-support-t1',
          text: eachRolls(at(LLL.amount, 1)),
          changed: [EACH],
        }),
        mindySupport(3, 'Live Laugh Love III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mindy-support-t2',
          text: eachRolls(at(LLL.amount, 2)),
          changed: [gains(at(LLL.amount, 2))],
          levels: [lv(eachRolls(at(LLL.amount, 3)), gains(at(LLL.amount, 3)))],
        }),
      ]),
    ],
  },
  {
    hikerId: 'wywee',
    // 55 §26 (Claude's call, kept): Energetic, like Wyatt.
    moraleType: 'energetic',
    trees: [
      tree('wywee-trekker', 'trekker', [
        wyweeTrekker(1, 'Trooper', {
          step: 'new',
          kind: 'passive',
          text: trooper(1),
          levels: [lv(trooper(2), TROOPER_MORALE)],
        }),
        wyweeTrekker(2, 'Trooper II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wywee-trekker-t1',
          text: trooperII(1),
          changed: [lineTurns(1)],
          levels: [
            lv(trooperII(2), `At ${at(WY.trooperII.atMorale, 2)} or more Morale`),
            lv(trooperII(3), NORMAL_TO_PAVED),
            lv(trooperII(4), EVERY_PAVED),
          ],
        }),
        wyweeTrekker(3, 'Trooper III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wywee-trekker-t2',
          text: trooperIII(1),
          changed: [GROUP],
          levels: [lv(trooperIII(2), ANY_MORALE)],
        }),
        wyweeTrekker(4, 'Super Trooper', {
          step: 'new',
          kind: 'passive',
          text: superTrooper(1),
          levels: [lv(superTrooper(2), MOVE_ALL_TURN), lv(superTrooper(3), EVERY_ST)],
        }),
      ]),
      tree('wywee-controller', 'controller', [
        wyweeController(1, 'Dictator', {
          step: 'new',
          kind: 'usable',
          uses: '1 per phase',
          text: dictator(1),
          levels: [
            lv(dictator(2), `${at(DI.energy, 2)} Energy`),
            lv(dictator(3), DI_LUCK),
            lv(dictator(4), `${at(DI.energy, 4)} Energy`),
          ],
        }),
        wyweeController(2, 'LAH!', {
          step: 'new',
          kind: 'usable',
          uses: '1 per phase',
          text: lah(1),
          levels: [2, 3].map((l) => lv(lah(l), `${at(WY.lah.appetite, l)} Appetite`)),
        }),
        // 55 §29: "changes both", so a step of its own (not an upgrade of one of them).
        wyweeController(3, 'Dictator II', {
          step: 'new',
          kind: 'passive',
          text: `${FREE}.`,
          levels: [lv(`${FREE}, and ${ANYWHERE}.`, ANYWHERE)],
        }),
        wyweeController(4, 'Dictator III', {
          step: 'new',
          kind: 'passive',
          text: TWICE,
        }),
      ]),
      // Dec 9 (58, section 5): a third tree.
      tree('wywee-scout', 'scout', [
        wyweeScout(1, 'Hike and Seek', {
          step: 'new',
          kind: 'passive',
          text: hikeAndSeek(1),
          levels: [lv(hikeAndSeek(2), SLIP_ENERGY), lv(hikeAndSeek(3), SLIP_APPETITE)],
        }),
        wyweeScout(2, 'Hike and Seek II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wywee-scout-t1',
          text: hikeAndSeekII(1),
          changed: [COME],
          levels: [lv(hikeAndSeekII(2), EVEN_IF)],
        }),
        wyweeScout(3, 'Seeker', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: seeker(1),
          levels: [lv(seeker(2), AND_TIER), lv(seeker(3), ONCE_A_PHASE)],
        }),
        wyweeScout(4, 'Seeker II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'wywee-scout-t3',
          uses: '1 per day',
          text: seekerII(1),
          changed: [EVERY_TILE],
          levels: [lv(seekerII(2), REVEALS)],
        }),
      ]),
    ],
  },
  {
    hikerId: 'graduateMom',
    // 55 §26 (Wyatt): Homebody.
    moraleType: 'homebody',
    trees: [
      tree('graduateMom-academic', 'academic', [
        gradAcademic(1, 'Academic Weapon', {
          step: 'new',
          kind: 'toggle',
          on: academicWeapon(1),
          off: 'Nothing.',
          levels: [2, 3, 4].map((l) => lvt(academicWeapon(l), 'Nothing.', AW_CHANGED[l - 2])),
        }),
        gradAcademic(2, 'Academic Weapon II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'graduateMom-academic-t1',
          on: awII(1),
          off: 'Nothing.',
          changed: [`Inspired for ${lasting(AW.lasts[1]!)}`],
          levels: [lvt(awII(2), 'Nothing.', lasting(AW.lasts[2]!))],
        }),
        gradAcademic(3, 'Academic Weapon III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'graduateMom-academic-t2',
          text: awIII,
          changed: [AW_ALWAYS],
        }),
      ]),
      tree('graduateMom-moneymaker', 'moneymaker', [
        gradMoneymaker(1, 'Supply and Demand', {
          step: 'new',
          kind: 'passive',
          text: supplyAndDemand(1),
          levels: [lv(supplyAndDemand(2), capsMore(at(SD.caps, 2)))],
        }),
        gradMoneymaker(2, 'Supply and Demand II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'graduateMom-moneymaker-t1',
          text: supplyAndDemandII(1),
          changed: [`Each ranger station has ${moreInDemand(at(SD.moreInDemand, 1))}.`],
          levels: [lv(supplyAndDemandII(2), moreInDemand(at(SD.moreInDemand, 2)))],
        }),
        gradMoneymaker(3, 'Insider Trading', {
          step: 'new',
          kind: 'usable',
          uses: 'No limit',
          text: insider(1),
          levels: [2, 3].map((l) => lv(insider(l), `${at(GM.insiderTrading.energy, l)} Energy`)),
        }),
      ]),
      tree('graduateMom-packer', 'packer', [
        gradPacker(1, 'Surplus Seller', {
          step: 'new',
          kind: 'passive',
          text: surplus(at(SS.caps, 1), at(SS.max, 1)),
          levels: [2, 3, 4].map((l) =>
            lv(surplus(at(SS.caps, 1), at(SS.max, l)), `up to ${at(SS.max, l)}`),
          ),
        }),
        gradPacker(2, 'Surplus Seller II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'graduateMom-packer-t1',
          text: surplusII(1),
          changed: [capsWord(at(SS.caps, 2))],
          levels: [lv(surplusII(2), threeChance(2)), lv(surplusII(3), pct(at(SS.threeChance, 3)))],
        }),
        gradPacker(3, 'Long Distance Logistics', {
          step: 'new',
          kind: 'passive',
          text: logistics(1),
          levels: [lv(logistics(2), 'its whole sell price')],
        }),
      ]),
    ],
  },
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
          // The number with its words: Troublemaker's level 1 has a "50% less likely" of its own.
          levels: [2, 3].map((l) =>
            lv(troublemakerII(l), `${pct(1 - at(T.tile, l))} less likely to have a night event.`),
          ),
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
          text: (lvOf) => `${alwaysAwake(lvOf(AWAKE_I))} ${EVERY_TURN}`,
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
          text: childII(1),
          changed: [craftedHere(1)],
          levels: [lv(childII(2), `+${at(GC.quality, 2)} Quality`)],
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
