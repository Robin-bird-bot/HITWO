/**
 * Dec 22, part 4 (85-holiday-hikers-skill-trails.md, sections 3 to 6): the
 * Skill Trails of the four holiday hikers, Grammy Clause, Lelf, Redolph and
 * the Grinch. Their effects are in effectsDec22.ts, their numbers in
 * BALANCE.trails.grammyClause, .lelf, .redolf and .grinch, and Presents are in
 * src/engine/items/presents.ts.
 *
 * An upgrade is written out: the steps it builds on at the levels the hiker
 * has learned them (58, section 11), then what's new, in `changed`.
 */
import { BALANCE } from '../../config/balance';
import {
  at,
  B,
  lv,
  lvt,
  pct,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
  type StepLevel,
  type Words,
} from './treeKit';

const G = B.grammyClause;
const L = B.lelf;
const R = B.redolf;
const N = B.grinch;
const P = BALANCE.presents;

/** The step ids the words read (and effectsDec22.ts uses). */
export const DEC22 = {
  red: 'grammyClause-red-t1',
  redII: 'grammyClause-red-t2',
  redIII: 'grammyClause-red-t3',
  redIV: 'grammyClause-red-t4',
  yellow: 'grammyClause-yellow-t1',
  yellowII: 'grammyClause-yellow-t2',
  yellowIII: 'grammyClause-yellow-t3',
  yellowIV: 'grammyClause-yellow-t4',
  purple: 'grammyClause-jack-t1',
  purpleII: 'grammyClause-jack-t2',
  purpleIII: 'grammyClause-jack-t3',
  purpleIV: 'grammyClause-jack-t4',
  peeker: 'lelf-support-t1',
  peekerII: 'lelf-support-t2',
  peekerIII: 'lelf-support-t3',
  peekerIV: 'lelf-support-t4',
  labourer: 'lelf-scavenger-t1',
  labourerII: 'lelf-scavenger-t2',
  workshop: 'lelf-scavenger-t3',
  labourerIII: 'lelf-scavenger-t4',
  advent: 'lelf-chef-t1',
  adventII: 'lelf-chef-t2',
  adventIII: 'lelf-chef-t3',
  adventIV: 'lelf-chef-t4',
  sleigh: 'redolf-leader-t1',
  sleighII: 'redolf-leader-t2',
  sleighIII: 'redolf-leader-t3',
  sleighIV: 'redolf-leader-t4',
  redNose: 'redolf-scout-t1',
  redNoseII: 'redolf-scout-t2',
  redNoseIII: 'redolf-scout-t3',
  redNoseIV: 'redolf-scout-t4',
  express: 'redolf-packer-t1',
  stocking: 'redolf-packer-t2',
  expressII: 'redolf-packer-t3',
  expressIII: 'redolf-packer-t4',
  feaster: 'grinch-feaster-t1',
  feasterII: 'grinch-feaster-t2',
  feasterIII: 'grinch-feaster-t3',
  feasterIV: 'grinch-feaster-t4',
  slop: 'grinch-slop-t1',
  slopII: 'grinch-slop-t2',
  black: 'grinch-slop-t3',
  heart: 'grinch-slop-t4',
  grouch: 'grinch-grouch-t1',
  rotten: 'grinch-grouch-t2',
  grouchII: 'grinch-grouch-t3',
  pheromones: 'grinch-grouch-t4',
} as const;
const S = DEC22;

/** The Grinch's fixed trait (src/content/traits/fixed.ts). */
export const TWO_SIZES = 'twoSizesTooSmall';

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Levels 2 to n of a step: its words at each level and what changed, each
 * read with the hiker's learned levels.
 */
const levelsFrom = (
  count: number,
  words: (l: number) => Words,
  changed: (l: number) => Words | readonly Words[],
): StepLevel[] =>
  Array.from({ length: count - 1 }, (_, i) => {
    const l = i + 2;
    const c = changed(l);
    return { text: words(l), changed: (Array.isArray(c) ? c : [c]) as readonly Words[] };
  });

/** Words read from the learned levels of the steps below. */
const below =
  (ids: readonly string[], words: (levels: number[]) => string): Words =>
  (lvOf: LevelOf) =>
    words(ids.map((id) => lvOf(id)));

/** A level's value from a BALANCE list of anything. */
const pickAt = <T>(values: readonly T[], l: number): T => values[Math.min(l, values.length) - 1]!;
/** "a 25%", "an 85%". */
const aPct = (n: number) => `${/^(8|11|18)/.test(pct(n)) ? 'an' : 'a'} ${pct(n)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** "1 phase", "2 phases", "1 day". */
const long = (d: { n: number; unit: string }) =>
  plural(d.n, d.unit === 'days' ? 'day' : 'phase', d.unit === 'days' ? 'days' : 'phases');
const tilesAway = (n: number) => plural(n, 'tile', 'tiles');
/** "Quality 2 or less", "any Quality". */
const limit = (q: number) => (q >= 5 ? 'any Quality' : `Quality ${q} or less`);

// ── Grammy Clause: Red Present, II, III, IV (Crafter) ───────────────────────

const FLIP = `Flip ${P.flips} and keep ${P.keeps}.`;
const redPlus = (l: number) => {
  const q = at(G.red.quality, l);
  return q > 0 ? ` Her Red Presents are +${q} Quality.` : '';
};
const RED_OPENS = ` Opened, one shows 9 cards of one random item type: Food, Clothes, Tools or Shelters. ${FLIP}`;
const redI = (l: number) => `Tier I from ${at(G.red.cost, l)} resources of one node`;
const redTwo = (l: number) =>
  `Tier II from ${at(G.redII.cost, l)} (${limit(at(G.redII.limit, l))})`;
const redThree = (l: number) =>
  `Tier III from ${at(G.redIII.cost, l)} (${limit(at(G.redIII.limit, l))})`;
const red = (l: number) => `Grammy can craft Red Presents: ${redI(l)}.${redPlus(l)}${RED_OPENS}`;
const redChanged = (l: number): string[] => {
  const out: string[] = [];
  if (at(G.red.cost, l) !== at(G.red.cost, l - 1)) out.push(`${at(G.red.cost, l)} resources`);
  if (at(G.red.quality, l) !== at(G.red.quality, l - 1)) {
    out.push(`+${at(G.red.quality, l)} Quality`);
  }
  return out;
};
const redII = (l1: number, l2: number) =>
  `Grammy can craft Red Presents: ${redI(l1)}, and ${redTwo(l2)}.${redPlus(l1)}${RED_OPENS}`;
const redIIIList = (l1: number, l2: number, l3: number) =>
  `Grammy can craft Red Presents: ${redI(l1)}, ${redTwo(l2)}, and ${redThree(l3)}.${redPlus(l1)}`;
const redIII = (l1: number, l2: number, l3: number) => `${redIIIList(l1, l2, l3)}${RED_OPENS}`;
const RED_ROWS = [
  '',
  'The bottom row is another item type.',
  'The bottom row is another item type, and so is the top row.',
] as const;
const redRows = (l: number) => RED_ROWS[at(G.redIV.rows, l)] ?? '';
const redIV = (l1: number, l2: number, l3: number, l4: number) =>
  `${redIII(l1, l2, l3)} ${redRows(l4)}`;

// ── Grammy Clause: Yellow Present, II, III, IV (Crafter) ────────────────────

const atMorale = (m: number) => (m >= 10 ? `at ${m} Morale` : `at ${m} Morale or more`);
const YELLOW_I = `Tier I from ${G.yellow.same} of the same resource`;
const YELLOW_II = `Tier II from ${G.yellowII.pairs} pairs of resources`;
const YELLOW_III = `Tier III from ${G.yellowIII.pairs} pairs`;
/** The chance of a tier higher, for the item (or each card of Yellow Present IV's deal). */
const yellowHigher = (l: number, what = 'its item') => {
  const chance = at(G.yellow.higherChance, l);
  return chance > 0
    ? ` Opened ${atMorale(at(G.yellow.atMorale, l))}, ${what} has ${aPct(chance)} chance to be a tier higher.`
    : '';
};
const YELLOW_HOLDS = ' They’re always Quality 5, and hold 1 random item of their tier.';
const yellow = (l: number) =>
  `Grammy can craft Yellow Presents: ${YELLOW_I}.${YELLOW_HOLDS}${yellowHigher(l)}`;
const yellowChanged = (l: number): string => {
  const Y = G.yellow;
  if (at(Y.atMorale, l) !== at(Y.atMorale, l - 1)) return atMorale(at(Y.atMorale, l));
  return `${aPct(at(Y.higherChance, l))} chance`;
};
/** The more items a Yellow Present holds: II's line, and III's (which can meet it at one Morale). */
const yellowMore = (l2: number, l3 = 0, verb = 'they hold') => {
  const two = at(G.yellowII.atMorale, l2);
  if (!l3) return ` Opened ${atMorale(two)}, ${verb} 1 more.`;
  const three = at(G.yellowIII.atMorale, l3);
  return two === three
    ? ` Opened ${atMorale(two)}, ${verb} 2 more.`
    : ` Opened ${atMorale(Math.min(two, three))}, ${verb} 1 more; ${atMorale(Math.max(two, three))}, 2 more.`;
};
const yellowII = (l1: number, l2: number) =>
  `Grammy can craft Yellow Presents: ${YELLOW_I}, and ${YELLOW_II}.${YELLOW_HOLDS}${yellowHigher(l1)}${yellowMore(l2)}`;
const YELLOW_ALL = `Grammy can craft Yellow Presents: ${YELLOW_I}, ${YELLOW_II}, and ${YELLOW_III}.`;
const yellowIII = (l1: number, l2: number, l3: number) =>
  `${YELLOW_ALL}${YELLOW_HOLDS}${yellowHigher(l1)}${yellowMore(l2, l3)}`;
const YELLOW_GRID: Readonly<Record<'one' | 'rows', string>> = {
  one: 'show 9 cards of one random item type',
  rows: 'show 9 cards, each row a different item type',
};
const yellowGrid = (l: number) => YELLOW_GRID[pickAt(G.yellowIV.grid, l) as 'one' | 'rows'];
const yellowIV = (l1: number, l2: number, l3: number, l4: number) =>
  `${YELLOW_ALL} They’re always Quality 5. Opened, they ${yellowGrid(l4)}. ${FLIP}${yellowHigher(l1, 'each card')}${yellowMore(l2, l3, 'keep')}`;

// ── Grammy Clause: Purple Present, II, III, IV (Jack) ───────────────────────

const purplePlus = (l: number) => {
  const q = at(G.purple.quality, l);
  return q > 0 ? ` Her Purple Presents are +${q} Quality.` : '';
};
/** Which flips keep the Present's Quality, and that each after is 1 less. */
const purpleSteady = (l: number) =>
  pickAt(G.purple.keep3rd, l)
    ? 'The first 3 flipped are at its Quality'
    : pickAt(G.purple.keep2nd, l)
      ? 'The first 2 flipped are at its Quality'
      : 'The first one flipped is at its Quality';
const purpleOpens = (l: number) =>
  ` Opened, one shows 9 cards, each a random item type, Trinkets too. ${FLIP} ${purpleSteady(l)}, and each one after is 1 less.`;
const purpleI = (l: number) => `Tier I from ${at(G.purple.cost, l)} different resources`;
const purpleTwo = (l: number) =>
  `Tier II from ${at(G.purpleII.cost, l)} (${limit(at(G.purpleII.limit, l))})`;
const purpleThree = (l: number) =>
  `Tier III from ${at(G.purpleIII.cost, l)} (${limit(at(G.purpleIII.limit, l))})`;
const purple = (l: number) =>
  `Grammy can craft Purple Presents: ${purpleI(l)}.${purplePlus(l)}${purpleOpens(l)}`;
const purpleChanged = (l: number): string[] => {
  const U = G.purple;
  const out: string[] = [];
  if (at(U.cost, l) !== at(U.cost, l - 1)) out.push(`${at(U.cost, l)} different resources`);
  if (at(U.quality, l) !== at(U.quality, l - 1)) out.push(`+${at(U.quality, l)} Quality`);
  if (purpleSteady(l) !== purpleSteady(l - 1)) out.push(purpleSteady(l));
  return out;
};
const purpleII = (l1: number, l2: number) =>
  `Grammy can craft Purple Presents: ${purpleI(l1)}, and ${purpleTwo(l2)}.${purplePlus(l1)}${purpleOpens(l1)}`;
const purpleIII = (l1: number, l2: number, l3: number) =>
  `Grammy can craft Purple Presents: ${purpleI(l1)}, ${purpleTwo(l2)}, and ${purpleThree(l3)}.${purplePlus(l1)}${purpleOpens(l1)}`;
const purpleGood = (l: number) => long(pickAt(G.purpleIV.last, l));
const purpleIV = (l1: number, l2: number, l3: number, l4: number) =>
  `${purpleIII(l1, l2, l3)} Opening one gives the opener a random good condition for ${purpleGood(l4)}.`;

// ── Lelf: Present Peeker, II, III, IV (Support) ─────────────────────────────

const peekCost = (l: number) => {
  const e = at(L.peeker.energy, l);
  return e > 0 ? `for ${e} Energy` : 'for free';
};
const peeker = (l: number) => {
  const own = at(L.peeker.morale, l);
  const tile = at(L.peeker.tile, l);
  return (
    `Lelf opens Presents ${peekCost(l)}.` +
    (own > 0 ? ` She gains ${own} Morale when she opens one.` : '') +
    (tile > 0 ? ` Every other hiker on her tile gains ${tile} Morale too.` : '')
  );
};
const peekerChanged = (l: number): string => {
  const K = L.peeker;
  if (at(K.energy, l) !== at(K.energy, l - 1)) return peekCost(l);
  if (at(K.morale, l) !== at(K.morale, l - 1)) return `gains ${at(K.morale, l)} Morale`;
  return `Every other hiker on her tile gains ${at(K.tile, l)} Morale too`;
};
const peekXp = (l: number) => `${at(L.peekerII.xp, l)} XP`;
const peekerII = (l1: number, l2: number) =>
  `${peeker(l1)} She earns ${peekXp(l2)} for each Present she opens.`;
const peekFlips = (l: number) => `${at(L.peekerIII.flips, l)} more`;
const peekerIII = (l1: number, l2: number, l3: number) =>
  `${peekerII(l1, l2)} When a Present shows cards, she flips ${peekFlips(l3)}.`;
const PEEK_KEEPS = `She keeps ${plural(L.peekerIV.keeps, 'more card', 'more cards')} from Red and Purple Presents.`;

// ── Lelf: Little Labourer, II, Wittle Workshop, III (Scavenger) ─────────────

const times = (n: number) => `×${n}`;
const lessChoice = (l: number) =>
  `Choice cards are ${times(at(L.labourer.choiceWeight, l))} as likely when she scavenges` +
  (pickAt(L.labourer.pickOfTheWild, l) ? ', and each one is a Pick of the Wild' : '');
const labourer = (l: number) => `While Lelf carries a Present, ${lessChoice(l)}.`;
const labourerChanged = (l: number): string =>
  pickAt(L.labourer.pickOfTheWild, l) && !pickAt(L.labourer.pickOfTheWild, l - 1)
    ? 'each one is a Pick of the Wild'
    : `${times(at(L.labourer.choiceWeight, l))} as likely`;
const labourerOff = (l: number) => {
  const more = at(L.labourerII.tripleChance, l);
  const T = L.labourerII.times;
  return (
    `Choice cards are as likely as usual. While Lelf carries a Present, the resource she picks from a Choice card or a Pick of the Wild comes ${times(T)}` +
    (more > 0 ? `, with ${aPct(more)} chance of ${times(T + 1)}.` : '.')
  );
};
const labourerOn = below([S.labourer], ([l1]) => labourer(l1!));
const workshopQuality = (l: number) => {
  const drop = at(L.workshop.qualityDrop, l);
  return drop > 0 ? `at ${drop} less Quality` : 'at the same Quality';
};
const workshop = (l: number) => {
  const less = at(L.workshop.lessCost, l);
  return (
    `Lelf can craft a Green Present from any other Present but a Black one, and a few resources. It’s the same tier, ${workshopQuality(l)}, and she picks what’s inside: Food, Clothes, Tools or Shelters.` +
    (less > 0 ? ` It takes ${less} less resource.` : '')
  );
};
const workshopChanged = (l: number): string =>
  at(L.workshop.qualityDrop, l) !== at(L.workshop.qualityDrop, l - 1)
    ? workshopQuality(l)
    : `takes ${at(L.workshop.lessCost, l)} less resource`;
const labourerGift = (l: number) =>
  plural(at(L.labourerIII.resources, l), 'random resource', 'random resources');
const labourerIII = (l1: number, l4: number) =>
  `${labourer(l1)} Opening a Present gives her ${labourerGift(l4)}.`;

// ── Lelf: Advent Calendar, II, III, IV (Chef) ───────────────────────────────

/** "Quality 1 ones give 2 more Appetite, and Quality 2 ones 1 more." */
const adventMore = (l: number) => {
  const A = L.advent;
  const base = P.chocolate.appetite;
  const parts = [
    { q: 1, n: at(A.q1, l) - (base[0] ?? 0) },
    { q: 2, n: at(A.q2, l) - (base[1] ?? 0) },
    { q: 5, n: at(A.q5, l) - (base[4] ?? 0) },
  ].filter((p) => p.n > 0);
  if (!parts.length) return '';
  const [first, ...rest] = parts;
  const more = rest.map((p) => `Quality ${p.q} ones ${p.n} more`);
  const list =
    more.length > 1 ? `, ${more[0]}, and ${more[1]}` : more.length ? `, and ${more[0]}` : '';
  return ` Quality ${first!.q} ones give ${first!.n} more Appetite${list}.`;
};
const ADVENT = 'Each morning, Lelf gets an Advent Chocolate of a random Quality.';
const advent = (l: number) => `${ADVENT}${adventMore(l)}`;
const adventLast = (l: number) => long(pickAt(L.adventII.last, l));
const BITES = plural(L.adventII.bites, 'more bite', 'more bites');
const adventII = (l1: number, l2: number) =>
  `${advent(l1)} They have ${BITES}, and their conditions last ${adventLast(l2)}.`;
const SPARES: Readonly<Record<'self' | 'tile' | 'party', string>> = {
  self: 'Lelf gets no bad conditions from them.',
  tile: 'Hikers on Lelf’s tile, Lelf too, get no bad conditions from them.',
  party: 'Nobody gets bad conditions from them.',
};
const adventSpares = (l: number) => SPARES[pickAt(L.adventIII.who, l) as 'self' | 'tile' | 'party'];
const adventIII = (l1: number, l2: number, l3: number) => `${adventII(l1, l2)} ${adventSpares(l3)}`;
const HANDS: Readonly<Record<'tile' | 'party', string>> = {
  tile: 'Every other hiker on her tile gets one each morning too.',
  party: 'Every other hiker gets one each morning too, wherever they are.',
};
const adventHands = (l: number) => HANDS[pickAt(L.adventIV.who, l) as 'tile' | 'party'];
const adventIV = (l1: number, l2: number, l3: number, l4: number) =>
  `${adventIII(l1, l2, l3)} ${adventHands(l4)}`;

// ── Redolph: Sleigh Puller, II, III, IV (Leader) ────────────────────────────

const sleighLess = (l: number) => `${at(R.sleigh.less, l)} less Appetite`;
const sleigh = (l: number) =>
  `When Redolph moves all with ${R.sleigh.with} others, it costs ${sleighLess(l)}.`;
const BESIDE = 'He can move all to a tile beside his with no trail between them.';
const sleighII = (l1: number) => `${sleigh(l1)} ${BESIDE}`;
const again = (l: number) => {
  const free = pickAt(R.sleighIII.free, l);
  const reach = at(R.sleighIII.reach, l);
  return (
    'After he moves all, he can move again alone that phase without using an action' +
    (reach > 1 ? `, up to ${tilesAway(reach)}` : '') +
    (free ? '. That move costs no Appetite.' : '.')
  );
};
const againChanged = (l: number): string =>
  at(R.sleighIII.reach, l) !== at(R.sleighIII.reach, l - 1)
    ? `up to ${tilesAway(at(R.sleighIII.reach, l))}`
    : 'That move costs no Appetite.';
const sleighIII = (l1: number, l3: number) => `${sleighII(l1)} ${again(l3)}`;
const ride = (l: number) =>
  `Once per ${pickAt(R.sleighIV.per, l)}, he can move all to a tile ${tilesAway(R.sleighIV.reach)} away in one move. It costs what both moves would.`;
const sleighIV = (l1: number, l3: number, l4: number) => `${sleighIII(l1, l3)} ${ride(l4)}`;

// ── Redolph: Red Nose, II, III, IV (Scout) ──────────────────────────────────

/** The tiles Red Nose smells, by how far it reaches (0 to 3). */
const NOSE_REACH = [
  'each tile in the row ahead that’s joined to his',
  'each tile in the row ahead',
  'each tile in the row ahead or beside him',
  'each tile in the 2 rows ahead or beside him',
] as const;
/** Red Nose's reach at a level: the joined tiles, the row, beside him, and the row beyond. */
export const noseReach = (l: number): number => Math.min(l, NOSE_REACH.length) - 1;
/** Red Nose II's reach: the joined tiles, then Red Nose III's. */
export const noseIIReach = (l3: number): number => (l3 <= 0 ? 0 : Math.min(l3, 3));
const redNose = (l: number) =>
  `At the start of each phase, ${NOSE_REACH[noseReach(l)]} has ${aPct(at(R.noseChance, l))} chance to show Redolph if it holds a challenge (a red !), and 1 of its nodes.`;
const noseChanged = (l: number): string[] => {
  const out = [`${pct(at(R.noseChance, l))} chance`];
  if (noseReach(l) !== noseReach(l - 1)) out.push(NOSE_REACH[noseReach(l)]!);
  return out;
};
const nosy = (l2: number, l3 = 0) =>
  `${l3 > 0 ? NOSE_REACH[noseIIReach(l3)]!.replace(/^each/, 'Each') : 'Each tile in the row ahead that’s joined to his'} with a red ! then has ${aPct(at(R.noseIIChance, l2))} chance to show the challenge and all its nodes.`;
const redNoseII = (l1: number, l2: number) => `${redNose(l1)} ${nosy(l2)}`;
const redNoseIII = (l1: number, l2: number, l3: number) => `${redNose(l1)} ${nosy(l2, l3)}`;
const NOSE_IV = 'A new red ! shows the challenge and all its nodes at once.';

// ── Redolph: Express Delivery, Stuffed Stocking, II, III (Packer) ───────────

const CARRIES = ['Presents', 'Presents and items', 'Presents, items and resources'] as const;
const carries = (l: number) => CARRIES[Math.min(l, CARRIES.length) - 1]!;
const carriesNew = (l: number) => ['Presents', 'items', 'resources'][l - 1]!;
const reachOf = (n: number) => (Number.isFinite(n) ? `up to ${tilesAway(n)} away` : 'anywhere');
const EXPRESS_REACH = reachOf(R.express);
const express = (l: number, reach: string = EXPRESS_REACH) =>
  `Hikers ${reach} can give Redolph ${carries(l)}, as if they were on his tile.`;
const stocking = (l: number) => {
  const items = plural(at(R.stocking.items, l), 'more item', 'more items');
  const more = at(R.stocking.resources, l);
  return more > 0
    ? `Redolph can hold ${items} and ${plural(more, 'more resource', 'more resources')}.`
    : `Redolph can hold ${items}.`;
};
const stockingChanged = (l: number): string =>
  at(R.stocking.items, l) !== at(R.stocking.items, l - 1)
    ? plural(at(R.stocking.items, l), 'more item', 'more items')
    : plural(at(R.stocking.resources, l), 'more resource', 'more resources');
const expressII = (l1: number, l3: number, reach: string = EXPRESS_REACH) =>
  `${express(l1, reach)} He can give them ${carries(l3)}.`;
const expressIII = (l1: number, l3: number, l4: number) =>
  expressII(l1, l3, reachOf(at(R.expressReach, l4)));

// ── The Grinch: Feaster, II, III, IV (Hardy) ────────────────────────────────

const feasts = (appetite: number, energy: number) =>
  `${appetite} Appetite${energy > 0 ? ` and ${energy} Energy` : ''}`;
const feaster = (l: number) =>
  `The Grinch can eat an unopened Present for ${feasts(N.feaster.appetite, at(N.feaster.energy, l))}. It doesn’t use her action.`;
const upTo = (q: number) => (q <= 1 ? 'Quality 1' : `Quality ${q} or lower`);
const feasterII = (l2: number, q: number = N.feasterII.upTo) =>
  `When the Grinch eats ${upTo(q)} food, she gains ${feasts(at(N.feasterII.appetite, l2), at(N.feasterII.energy, l2)).replace(' Appetite', ' more Appetite')}.`;
const feasterIIChanged = (l: number): string =>
  at(N.feasterII.appetite, l) !== at(N.feasterII.appetite, l - 1)
    ? `${at(N.feasterII.appetite, l)} more Appetite`
    : `${at(N.feasterII.energy, l)} Energy`;
const feasterIII = (l2: number, l3: number) => feasterII(l2, at(N.feasterIII.upTo, l3));
const feasterKeep = (l: number) => {
  const c = at(N.feasterIV.keepBite, l);
  return c > 0 ? ` There’s ${aPct(c)} chance the bite isn’t used up.` : '';
};
const feasterIV = (l2: number, l3: number, l4: number) =>
  `${feasterIII(l2, l3)} The food’s Quality goes up by ${N.feasterIV.quality} after each bite.${feasterKeep(l4)}`;

// ── The Grinch: Slop Lover, II, Black Present, Unshriveled Heart (Hardy) ────

const slop = (l: number) =>
  `When the Grinch opens a Quality 1 Present, what’s inside is Quality ${at(N.slop.quality, l)}.`;
const slopII = (l: number) =>
  `The Grinch gains ${at(N.slopII.morale, l)} Morale when she opens a Quality 1 Present.`;
const black = (l: number) =>
  `When the Grinch opens a Present above Quality 1, she also gets a Quality ${at(N.black.quality, l)} Black Present of its tier. She can’t open Black Presents, but she can give them away.`;

// ── The Grinch: Grouch, Rotten, Grouch II, Pheromones (Hardy) ───────────────

const grouchAt = (l: number) => {
  const m = at(N.grouch.atLeast, l);
  return m >= 10 ? `At ${m} Morale` : `At ${m} Morale or more`;
};
const lowAt = (l: number) => {
  const m = at(N.grouchII.atMost, l);
  return m <= 0 ? `at ${m} Morale` : `at ${m} or less`;
};
const SAFE = 'night events do nothing bad to the Grinch.';
const grouch = (l: number) => `${grouchAt(l)}, ${SAFE}`;
const grouchII = (l1: number, l3: number) => `${grouchAt(l1)}, and ${lowAt(l3)}, ${SAFE}`;
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const rotten = (l: number) =>
  `Morale works backwards on the Grinch’s Luck: ${signed(at(N.rotten.atZero, l))} Luck at 0 Morale, down to ${
    pickAt(N.rotten.floorFromFive, l) ? 'no Luck lost' : `${signed(at(N.rotten.atTen, l))} Luck`
  } at 10.`;
const rottenChanged = (l: number): string => {
  const T = N.rotten;
  if (at(T.atZero, l) !== at(T.atZero, l - 1)) return `${signed(at(T.atZero, l))} Luck at 0 Morale`;
  return pickAt(T.floorFromFive, l) ? 'no Luck lost' : `${signed(at(T.atTen, l))} Luck at 10`;
};
const pheromones = (l: number) => {
  const m = at(N.pheromones.morale, l);
  const e = at(N.pheromones.energy, l);
  const NONE = 'She gains none from them.';
  return m > 0
    ? `At the end of each phase, other hikers on the Grinch’s tile gain ${m} Morale${e > 0 ? ` and ${e} Energy` : ''}, in place of losing Morale to Stinky. ${NONE}`
    : `Other hikers on the Grinch’s tile lose no Morale to Stinky. ${NONE}`;
};
const pheromonesChanged = (l: number): string => {
  const e = at(N.pheromones.energy, l);
  return e !== at(N.pheromones.energy, l - 1)
    ? `${e} Energy`
    : `gain ${at(N.pheromones.morale, l)} Morale`;
};

// ── The trees ──────────────────────────────────────────────────────────────

const gRed = step('grammyClause-red');
const gYellow = step('grammyClause-yellow');
const gPurple = step('grammyClause-jack');
const lSupport = step('lelf-support');
const lScavenger = step('lelf-scavenger');
const lChef = step('lelf-chef');
const rLeader = step('redolf-leader');
const rScout = step('redolf-scout');
const rPacker = step('redolf-packer');
const nFeaster = step('grinch-feaster');
const nSlop = step('grinch-slop');
const nGrouch = step('grinch-grouch');

export const TREES_DEC22: readonly HikerTrees[] = [
  {
    hikerId: 'grammyClause',
    // Her base hiker's (Gdog); Wyatt's answer, Dec 22.
    moraleType: 'ambivert',
    trees: [
      tree(
        'grammyClause-red',
        'crafter',
        [
          gRed(1, 'Red Present', {
            step: 'new',
            kind: 'passive',
            text: red(1),
            levels: levelsFrom(G.red.cost.length, red, redChanged),
          }),
          gRed(2, 'Red Present II', {
            step: 'upgrade',
            upgrades: S.red,
            kind: 'passive',
            text: below([S.red], ([a]) => redII(a!, 1)),
            changed: [redTwo(1)],
            levels: levelsFrom(
              G.redII.cost.length,
              (l) => below([S.red], ([a]) => redII(a!, l)),
              redTwo,
            ),
          }),
          gRed(3, 'Red Present III', {
            step: 'upgrade',
            upgrades: S.redII,
            kind: 'passive',
            text: below([S.red, S.redII], ([a, b]) => redIII(a!, b!, 1)),
            changed: [redThree(1)],
            levels: levelsFrom(
              G.redIII.cost.length,
              (l) => below([S.red, S.redII], ([a, b]) => redIII(a!, b!, l)),
              redThree,
            ),
          }),
          gRed(4, 'Red Present IV', {
            step: 'upgrade',
            upgrades: S.redIII,
            kind: 'passive',
            text: below([S.red, S.redII, S.redIII], ([a, b, c]) => redIV(a!, b!, c!, 1)),
            changed: [redRows(1)],
            levels: levelsFrom(
              G.redIV.rows.length,
              (l) => below([S.red, S.redII, S.redIII], ([a, b, c]) => redIV(a!, b!, c!, l)),
              () => 'and so is the top row',
            ),
          }),
        ],
        'Red Present Path',
      ),
      tree(
        'grammyClause-yellow',
        'crafter',
        [
          gYellow(1, 'Yellow Present', {
            step: 'new',
            kind: 'passive',
            text: yellow(1),
            levels: levelsFrom(G.yellow.higherChance.length, yellow, yellowChanged),
          }),
          gYellow(2, 'Yellow Present II', {
            step: 'upgrade',
            upgrades: S.yellow,
            kind: 'passive',
            text: below([S.yellow], ([a]) => yellowII(a!, 1)),
            changed: [YELLOW_II, yellowMore(1).trim()],
            levels: levelsFrom(
              G.yellowII.atMorale.length,
              (l) => below([S.yellow], ([a]) => yellowII(a!, l)),
              (l) => yellowMore(l).trim(),
            ),
          }),
          gYellow(3, 'Yellow Present III', {
            step: 'upgrade',
            upgrades: S.yellowII,
            kind: 'passive',
            text: below([S.yellow, S.yellowII], ([a, b]) => yellowIII(a!, b!, 1)),
            changed: [YELLOW_III, below([S.yellowII], ([b]) => yellowMore(b!, 1).trim())],
            levels: levelsFrom(
              G.yellowIII.atMorale.length,
              (l) => below([S.yellow, S.yellowII], ([a, b]) => yellowIII(a!, b!, l)),
              (l) => below([S.yellowII], ([b]) => yellowMore(b!, l).trim()),
            ),
          }),
          gYellow(4, 'Yellow Present IV', {
            step: 'upgrade',
            upgrades: S.yellowIII,
            kind: 'passive',
            text: below([S.yellow, S.yellowII, S.yellowIII], ([a, b, c]) =>
              yellowIV(a!, b!, c!, 1),
            ),
            changed: [`${yellowGrid(1)}. ${FLIP}`],
            levels: levelsFrom(
              G.yellowIV.grid.length,
              (l) =>
                below([S.yellow, S.yellowII, S.yellowIII], ([a, b, c]) => yellowIV(a!, b!, c!, l)),
              () => 'each row a different item type',
            ),
          }),
        ],
        'Yellow Present Path',
      ),
      tree('grammyClause-jack', 'jack', [
        gPurple(1, 'Purple Present', {
          step: 'new',
          kind: 'passive',
          text: purple(1),
          levels: levelsFrom(G.purple.cost.length, purple, purpleChanged),
        }),
        gPurple(2, 'Purple Present II', {
          step: 'upgrade',
          upgrades: S.purple,
          kind: 'passive',
          text: below([S.purple], ([a]) => purpleII(a!, 1)),
          changed: [purpleTwo(1)],
          levels: levelsFrom(
            G.purpleII.cost.length,
            (l) => below([S.purple], ([a]) => purpleII(a!, l)),
            purpleTwo,
          ),
        }),
        gPurple(3, 'Purple Present III', {
          step: 'upgrade',
          upgrades: S.purpleII,
          kind: 'passive',
          text: below([S.purple, S.purpleII], ([a, b]) => purpleIII(a!, b!, 1)),
          changed: [purpleThree(1)],
          levels: levelsFrom(
            G.purpleIII.cost.length,
            (l) => below([S.purple, S.purpleII], ([a, b]) => purpleIII(a!, b!, l)),
            purpleThree,
          ),
        }),
        gPurple(4, 'Purple Present IV', {
          step: 'upgrade',
          upgrades: S.purpleIII,
          kind: 'passive',
          text: below([S.purple, S.purpleII, S.purpleIII], ([a, b, c]) => purpleIV(a!, b!, c!, 1)),
          changed: [`a random good condition for ${purpleGood(1)}`],
          levels: levelsFrom(
            G.purpleIV.last.length,
            (l) =>
              below([S.purple, S.purpleII, S.purpleIII], ([a, b, c]) => purpleIV(a!, b!, c!, l)),
            (l) => `for ${purpleGood(l)}`,
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'lelf',
    moraleType: 'ambivert', // Leah's.
    trees: [
      tree('lelf-support', 'support', [
        lSupport(1, 'Present Peeker', {
          step: 'new',
          kind: 'passive',
          text: peeker(1),
          levels: levelsFrom(L.peeker.energy.length, peeker, peekerChanged),
        }),
        lSupport(2, 'Present Peeker II', {
          step: 'upgrade',
          upgrades: S.peeker,
          kind: 'passive',
          text: below([S.peeker], ([a]) => peekerII(a!, 1)),
          changed: [`She earns ${peekXp(1)} for each Present she opens.`],
          levels: levelsFrom(
            L.peekerII.xp.length,
            (l) => below([S.peeker], ([a]) => peekerII(a!, l)),
            peekXp,
          ),
        }),
        lSupport(3, 'Present Peeker III', {
          step: 'upgrade',
          upgrades: S.peekerII,
          kind: 'passive',
          text: below([S.peeker, S.peekerII], ([a, b]) => peekerIII(a!, b!, 1)),
          changed: [`When a Present shows cards, she flips ${peekFlips(1)}.`],
          levels: levelsFrom(
            L.peekerIII.flips.length,
            (l) => below([S.peeker, S.peekerII], ([a, b]) => peekerIII(a!, b!, l)),
            (l) => `flips ${peekFlips(l)}`,
          ),
        }),
        lSupport(4, 'Present Peeker IV', {
          step: 'upgrade',
          upgrades: S.peekerIII,
          kind: 'passive',
          text: below(
            [S.peeker, S.peekerII, S.peekerIII],
            ([a, b, c]) => `${peekerIII(a!, b!, c!)} ${PEEK_KEEPS}`,
          ),
          changed: [PEEK_KEEPS],
        }),
      ]),
      tree('lelf-scavenger', 'scavenger', [
        lScavenger(1, 'Little Labourer', {
          step: 'new',
          kind: 'passive',
          text: labourer(1),
          levels: levelsFrom(L.labourer.choiceWeight.length, labourer, labourerChanged),
        }),
        lScavenger(2, 'Little Labourer II', {
          step: 'new',
          kind: 'toggle',
          on: labourerOn,
          off: labourerOff(1),
          levels: L.labourerII.tripleChance
            .slice(1)
            .map((c, i) => lvt(labourerOn, labourerOff(i + 2), `${aPct(c)} chance`)),
        }),
        lScavenger(3, 'Wittle Workshop', {
          step: 'new',
          kind: 'passive',
          text: workshop(1),
          levels: levelsFrom(L.workshop.qualityDrop.length, workshop, workshopChanged),
        }),
        lScavenger(4, 'Little Labourer III', {
          step: 'upgrade',
          upgrades: S.labourer,
          kind: 'passive',
          text: below([S.labourer], ([a]) => labourerIII(a!, 1)),
          changed: [`Opening a Present gives her ${labourerGift(1)}.`],
          levels: levelsFrom(
            L.labourerIII.resources.length,
            (l) => below([S.labourer], ([a]) => labourerIII(a!, l)),
            labourerGift,
          ),
        }),
      ]),
      tree('lelf-chef', 'chef', [
        lChef(1, 'Advent Calendar', {
          step: 'new',
          kind: 'passive',
          text: advent(1),
          levels: levelsFrom(L.advent.q1.length, advent, (l) => adventMore(l).trim()),
        }),
        lChef(2, 'Advent Calendar II', {
          step: 'upgrade',
          upgrades: S.advent,
          kind: 'passive',
          text: below([S.advent], ([a]) => adventII(a!, 1)),
          changed: [`They have ${BITES}`],
          levels: levelsFrom(
            L.adventII.last.length,
            (l) => below([S.advent], ([a]) => adventII(a!, l)),
            (l) => `last ${adventLast(l)}`,
          ),
        }),
        lChef(3, 'Advent Calendar III', {
          step: 'upgrade',
          upgrades: S.adventII,
          kind: 'passive',
          text: below([S.advent, S.adventII], ([a, b]) => adventIII(a!, b!, 1)),
          changed: [adventSpares(1)],
          levels: levelsFrom(
            L.adventIII.who.length,
            (l) => below([S.advent, S.adventII], ([a, b]) => adventIII(a!, b!, l)),
            adventSpares,
          ),
        }),
        lChef(4, 'Advent Calendar IV', {
          step: 'upgrade',
          upgrades: S.adventIII,
          kind: 'passive',
          text: below([S.advent, S.adventII, S.adventIII], ([a, b, c]) => adventIV(a!, b!, c!, 1)),
          changed: [adventHands(1)],
          levels: levelsFrom(
            L.adventIV.who.length,
            (l) =>
              below([S.advent, S.adventII, S.adventIII], ([a, b, c]) => adventIV(a!, b!, c!, l)),
            adventHands,
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'redolf',
    moraleType: 'foody', // Cody's.
    trees: [
      tree('redolf-leader', 'leader', [
        rLeader(1, 'Sleigh Puller', {
          step: 'new',
          kind: 'passive',
          text: sleigh(1),
          levels: levelsFrom(R.sleigh.less.length, sleigh, sleighLess),
        }),
        rLeader(2, 'Sleigh Puller II', {
          step: 'upgrade',
          upgrades: S.sleigh,
          kind: 'passive',
          text: below([S.sleigh], ([a]) => sleighII(a!)),
          changed: [BESIDE],
        }),
        rLeader(3, 'Sleigh Puller III', {
          step: 'upgrade',
          upgrades: S.sleighII,
          kind: 'passive',
          text: below([S.sleigh], ([a]) => sleighIII(a!, 1)),
          changed: [again(1)],
          levels: levelsFrom(
            R.sleighIII.free.length,
            (l) => below([S.sleigh], ([a]) => sleighIII(a!, l)),
            againChanged,
          ),
        }),
        rLeader(4, 'Sleigh Puller IV', {
          step: 'upgrade',
          upgrades: S.sleighIII,
          kind: 'passive',
          text: below([S.sleigh, S.sleighIII], ([a, c]) => sleighIV(a!, c!, 1)),
          changed: [ride(1)],
          levels: levelsFrom(
            R.sleighIV.per.length,
            (l) => below([S.sleigh, S.sleighIII], ([a, c]) => sleighIV(a!, c!, l)),
            (l) => `Once per ${pickAt(R.sleighIV.per, l)}`,
          ),
        }),
      ]),
      tree('redolf-scout', 'scout', [
        rScout(1, 'Red Nose', {
          step: 'new',
          kind: 'passive',
          text: redNose(1),
          levels: levelsFrom(R.noseChance.length, redNose, noseChanged),
        }),
        rScout(2, 'Red Nose II', {
          step: 'upgrade',
          upgrades: S.redNose,
          kind: 'passive',
          text: below([S.redNose], ([a]) => redNoseII(a!, 1)),
          changed: [nosy(1)],
          levels: levelsFrom(
            R.noseIIChance.length,
            (l) => below([S.redNose], ([a]) => redNoseII(a!, l)),
            (l) => `${aPct(at(R.noseIIChance, l))} chance to show the challenge`,
          ),
        }),
        rScout(3, 'Red Nose III', {
          step: 'upgrade',
          upgrades: S.redNoseII,
          kind: 'passive',
          text: below([S.redNose, S.redNoseII], ([a, b]) => redNoseIII(a!, b!, 1)),
          changed: ['Each tile in the row ahead with a red !'],
          levels: levelsFrom(
            NOSE_REACH.length - 1,
            (l) => below([S.redNose, S.redNoseII], ([a, b]) => redNoseIII(a!, b!, l)),
            (l) => `${NOSE_REACH[noseIIReach(l)]!.replace(/^each/, 'Each')} with a red !`,
          ),
        }),
        rScout(4, 'Red Nose IV', {
          step: 'upgrade',
          upgrades: S.redNoseIII,
          needsFull: S.redNoseIII,
          kind: 'passive',
          text: below(
            [S.redNose, S.redNoseII, S.redNoseIII],
            ([a, b, c]) => `${redNoseIII(a!, b!, c!)} ${NOSE_IV}`,
          ),
          changed: [NOSE_IV],
        }),
      ]),
      tree('redolf-packer', 'packer', [
        rPacker(1, 'Express Delivery', {
          step: 'new',
          kind: 'passive',
          text: express(1),
          levels: levelsFrom(CARRIES.length, (l) => express(l), carriesNew),
        }),
        // TODO(wyatt): 85, section 5.3: "Stuffed Stocking" is Claude's name for the unnamed Tier II.
        rPacker(2, 'Stuffed Stocking', {
          step: 'new',
          kind: 'passive',
          text: stocking(1),
          levels: levelsFrom(R.stocking.items.length, stocking, stockingChanged),
        }),
        rPacker(3, 'Express Delivery II', {
          step: 'upgrade',
          upgrades: S.express,
          kind: 'passive',
          text: below([S.express], ([a]) => expressII(a!, 1)),
          changed: [`He can give them ${carries(1)}.`],
          levels: levelsFrom(
            CARRIES.length,
            (l) => below([S.express], ([a]) => expressII(a!, l)),
            (l) => `He can give them ${carries(l)}.`,
          ),
        }),
        rPacker(4, 'Express Delivery III', {
          step: 'upgrade',
          upgrades: S.expressII,
          kind: 'passive',
          text: below([S.express, S.expressII], ([a, c]) => expressIII(a!, c!, 1)),
          changed: [reachOf(at(R.expressReach, 1))],
          levels: levelsFrom(
            R.expressReach.length,
            (l) => below([S.express, S.expressII], ([a, c]) => expressIII(a!, c!, l)),
            (l) => reachOf(at(R.expressReach, l)),
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'grinch',
    moraleType: 'stinky',
    fixed: [TWO_SIZES],
    trees: [
      tree(
        'grinch-feaster',
        'hardy',
        [
          nFeaster(1, 'Feaster', {
            step: 'new',
            kind: 'usable',
            text: feaster(1),
            levels: levelsFrom(N.feaster.energy.length, feaster, (l) =>
              feasts(N.feaster.appetite, at(N.feaster.energy, l)),
            ),
          }),
          nFeaster(2, 'Feaster II', {
            step: 'new',
            kind: 'passive',
            text: feasterII(1),
            levels: levelsFrom(N.feasterII.appetite.length, (l) => feasterII(l), feasterIIChanged),
          }),
          nFeaster(3, 'Feaster III', {
            step: 'upgrade',
            upgrades: S.feasterII,
            kind: 'passive',
            text: below([S.feasterII], ([b]) => feasterIII(b!, 1)),
            changed: [upTo(at(N.feasterIII.upTo, 1))],
            levels: levelsFrom(
              N.feasterIII.upTo.length,
              (l) => below([S.feasterII], ([b]) => feasterIII(b!, l)),
              (l) => upTo(at(N.feasterIII.upTo, l)),
            ),
          }),
          nFeaster(4, 'Feaster IV', {
            step: 'upgrade',
            upgrades: S.feasterIII,
            kind: 'passive',
            text: below([S.feasterII, S.feasterIII], ([b, c]) => feasterIV(b!, c!, 1)),
            changed: [`The food’s Quality goes up by ${N.feasterIV.quality} after each bite.`],
            levels: levelsFrom(
              N.feasterIV.keepBite.length,
              (l) => below([S.feasterII, S.feasterIII], ([b, c]) => feasterIV(b!, c!, l)),
              (l) => feasterKeep(l).trim(),
            ),
          }),
        ],
        'Feaster Path',
      ),
      tree(
        'grinch-slop',
        'hardy',
        [
          nSlop(1, 'Slop Lover', {
            step: 'new',
            kind: 'passive',
            text: slop(1),
            levels: N.slop.quality.slice(1).map((q, i) => lv(slop(i + 2), `is Quality ${q}`)),
          }),
          nSlop(2, 'Slop Lover II', {
            step: 'new',
            kind: 'passive',
            text: slopII(1),
            levels: N.slopII.morale.slice(1).map((m, i) => lv(slopII(i + 2), `${m} Morale`)),
          }),
          nSlop(3, 'Black Present', {
            step: 'new',
            kind: 'passive',
            text: black(1),
            levels: N.black.quality
              .slice(1)
              .map((q, i) => lv(black(i + 2), `Quality ${q} Black Present`)),
          }),
          nSlop(4, 'Unshriveled Heart', {
            step: 'new',
            ends: TWO_SIZES,
            kind: 'passive',
            text: 'The Grinch can give and trade items like any hiker. Two Sizes Too Small is off.',
          }),
        ],
        'Slop Lover Path',
      ),
      tree(
        'grinch-grouch',
        'hardy',
        [
          nGrouch(1, 'Grouch', {
            step: 'new',
            kind: 'passive',
            text: grouch(1),
            levels: levelsFrom(N.grouch.atLeast.length, grouch, grouchAt),
          }),
          // TODO(wyatt): 85, section 6.5: how Levels 3 and 4 of Rotten were read.
          nGrouch(2, 'Rotten', {
            step: 'new',
            kind: 'passive',
            text: rotten(1),
            levels: levelsFrom(N.rotten.atZero.length, rotten, rottenChanged),
          }),
          nGrouch(3, 'Grouch II', {
            step: 'upgrade',
            upgrades: S.grouch,
            kind: 'passive',
            text: below([S.grouch], ([a]) => grouchII(a!, 1)),
            changed: [`and ${lowAt(1)}`],
            levels: levelsFrom(
              N.grouchII.atMost.length,
              (l) => below([S.grouch], ([a]) => grouchII(a!, l)),
              (l) => `and ${lowAt(l)}`,
            ),
          }),
          nGrouch(4, 'Pheromones', {
            step: 'new',
            kind: 'toggle',
            startsOff: true,
            on: pheromones(1),
            off: 'Stinky works as usual.',
            levels: N.pheromones.morale
              .slice(1)
              .map((_, i) =>
                lvt(pheromones(i + 2), 'Stinky works as usual.', pheromonesChanged(i + 2)),
              ),
          }),
        ],
        'Grouch Path',
      ),
    ],
  },
];
