/**
 * The packing screen's rules (docs/design/27-packing-screen.md, sections 3,
 * 4 and 6): a slot machine for the party's starting items, then each
 * hiker's resource bundles. Both looks (TrailMate and the cabinet) draw this
 * one set of rules. Pure and seeded: every function takes a state and
 * returns a new one, and all randomness comes from the state's own stream.
 *
 * - **Items (5 reels):** the party takes 2 items plus 1 per hiker. The first
 *   spin is free but waits for the player to press (29-core-loop.md,
 *   section 8); a respin spins every lit reel and costs 1. Taking an item
 *   puts it in a hiker's bag and darkens its reel until the next spin, which
 *   first lights dark reels again until as many are lit as items are still
 *   owed, up to 5 (59-injuries-slots-and-black-diamond.md, section 9).
 *   Every reel dark with items still owed: Second Wind, that many light up
 *   and spin for free.
 * - **Resources (3 reels):** in party order, each hiker takes 2 bundles, with
 *   a free spin and their own respins each turn.
 * - **Bonuses:** the same type (or bundle size) on lit reels side by side;
 *   a dark reel breaks a row and only the longest row pays.
 * - **Online** (`online`, 87-online-co-op.md, section 3.2): the items machine
 *   is everyone's, with each player's share of the picks; each player has a
 *   resource machine of their own. What a player sees and does is `seenBy`
 *   them; `online.ts` has the rest.
 */
import { BALANCE } from '../config/balance';
import { findableItems } from '../content/items';
import { RESOURCES } from '../content/resources';
import { pick, roll, seedRng, weightedPick } from '../engine/rng';
import type { ItemId, ResourceId, RngState } from '../engine/types';

const P = BALANCE.packing;

/** The item types on the reels (no trinkets). */
export type PackType = 'tool' | 'food' | 'clothes' | 'shelter';
export const PACK_TYPES: readonly PackType[] = ['tool', 'food', 'clothes', 'shelter'];

export interface ItemSymbol {
  kind: 'item';
  itemId: ItemId;
  type: PackType;
  /** Tier I; Tier II (rare, or a row of 3 or 4); Tier III (the jackpot: 39-phase-12c.md, section 25). */
  tier: ReelTier;
}

export type ReelTier = 1 | 2 | 3;

/**
 * A bundle: its resources, and maybe caps (39-phase-12c.md, #1). Its size is
 * how many things it holds; a caps-only bundle has no size and no row.
 * Never in the inventory: the caps go to the party purse.
 */
export interface BundleSymbol {
  kind: 'bundle';
  resources: ResourceId[];
  /** Caps it holds: 1 swapped for a resource, or a caps-only bundle's caps. */
  caps?: number;
  /** A caps-only bundle (no resources). */
  capsOnly?: boolean;
}

/** One thing in a bundle, for drawing it: a resource or a cap. */
export type BundlePart = ResourceId | 'cap';

/** What a bundle shows, resources first, then caps. */
export const bundleParts = (b: BundleSymbol): BundlePart[] => [
  ...b.resources,
  ...Array.from({ length: b.caps ?? 0 }, () => 'cap' as const),
];

/** How many things a bundle holds (its ×N); a caps-only bundle counts its caps. */
export const bundleSize = (b: BundleSymbol): number => b.resources.length + (b.caps ?? 0);

export type ReelSymbol = ItemSymbol | BundleSymbol;

export interface Reel {
  /** What it shows; null before its first spin. */
  value: ReelSymbol | null;
  /** Lit: it spins and can be taken. Dark: taken from (until a spin or Second Wind lights it again). */
  lit: boolean;
  /** After a jackpot, once one is taken the rest lock until the next spin. */
  locked: boolean;
  /** Who took from it (its shutter shows them). */
  takenBy: number | null;
}

/** A hiker at the machine, from a dry run of the hike (seats.ts). */
export interface Seat {
  id: string;
  name: string;
  color: string;
  /** Items they start with anyway (the holiday hikers' Presents): in the bag first, marked START. */
  start: readonly ItemId[];
  /** Bag slots in all, START items included. */
  bagSlots: number;
  /** Resources they can still hold after their kit and gifts. */
  resourceRoom: number;
  /** More item picks they bring the party (Packed Toolbox picked at the start). */
  extraPicks?: number;
}

/** What a hiker has taken. */
export interface Pack {
  items: ItemSymbol[];
  bundles: BundleSymbol[];
  /** Cap bonuses won on this hiker's turn (41-phase-12d.md, section 8): into the party purse. */
  capBonus?: number;
}

export type Step = 'items' | 'resources' | 'done';

/** Rows that pay: 3 or 4 in a row and the jackpot (items); all ×1, ×2 or ×3 (bundles). */
export type BonusKind = 'row3' | 'row4' | 'jackpot' | 'ones' | 'twos' | 'threes';

export interface Bonus {
  kind: BonusKind;
  /** The reels in the row. */
  reels: number[];
  /** The reels the bonus changed (turned Tier II, or grew), in order. */
  changed: number[];
}

export interface SpinReport {
  /** What each reel landed on before any bonus (null: dark). */
  landed: (ReelSymbol | null)[];
  /** Dark reels this spin lit again first, left to right (59, section 9). */
  relit: number[];
  bonus: Bonus | null;
  /** Caps the cap bonus paid: a cap on all 3 resource reels (0: none). */
  capBonus: number;
  /** A respin paid for it (false: a free spin). */
  paid: boolean;
}

export interface PackingState {
  rng: RngState;
  step: Step;
  seats: Seat[];
  packs: Pack[];
  reels: Reel[];
  /** Items the party still takes. */
  picksLeft: number;
  /** The hike's level packing, for the plate's line (missing: as usual). */
  kit?: KitPicks;
  respins: number;
  /** The next spin costs nothing: the first of a step or a turn, and Second Wind's. */
  freeSpin: boolean;
  /** A jackpot just paid: the next take locks the other lit reels. */
  jackpotOpen: boolean;
  /** Whose turn it is in the resource step (party order). */
  turn: number;
  /** The last spin, for the screen's animations. */
  last: SpinReport | null;
  /** Online co-op (87-online-co-op.md, section 3.2); missing: one player packs, as usual. */
  online?: PackOnline;
  /** Online, as this player sees it (`seenBy`): what's owed and who can take are theirs. */
  me?: number;
}

/** A player's own machine in the resource step, for their own hikers. */
export type PackMachine = Pick<
  PackingState,
  'rng' | 'reels' | 'respins' | 'freeSpin' | 'jackpotOpen' | 'turn' | 'last'
>;

/** What packing online adds: whose hikers are whose, and each player's part of it. */
export interface PackOnline {
  /** Each seat's player. */
  playerOf: number[];
  /** Items each player takes in all. */
  share: number[];
  /** Who has pressed SCAN on the items machine. */
  votes: boolean[];
  /** Each player's resource machine, with its own stream from the start. */
  machines: PackMachine[];
}

/** Testing (Settings → Testing → Force next spin): the prototype's buttons. */
export type ForceSpin =
  'row3' | 'row4' | 'jackpot' | 'tier2' | 'ones' | 'twos' | 'threes' | 'big' | 'capBonus';

export const FORCE_ITEMS: readonly { id: ForceSpin; label: string }[] = [
  { id: 'row3', label: '3 in a row' },
  { id: 'row4', label: '4 in a row' },
  { id: 'jackpot', label: 'Jackpot' },
  { id: 'tier2', label: 'A Tier II' },
];

export const FORCE_BUNDLES: readonly { id: ForceSpin; label: string }[] = [
  { id: 'ones', label: '×1 ×1 ×1' },
  { id: 'twos', label: '×2 ×2 ×2' },
  { id: 'threes', label: '×3 ×3 ×3' },
  { id: 'big', label: 'A ×5' },
  { id: 'capBonus', label: 'Cap bonus' },
];

/** Mixed into the run's seed for packing's own stream. */
export const STREAM = 0x9ac4ed;

/** The level's packing (54-difficulty-storm-and-food.md, section 2): items added, and the most. */
export interface KitPicks {
  add: number;
  max: number | null;
  /** The level's name, for the plate's line ("EASY"). */
  level?: string;
  /** A Custom hike's items switched off: the reels never land on them (56, section 9.6). */
  itemsOff?: readonly string[];
}

/**
 * Items the party takes: 2 plus 1 per hiker (Wyatt), from 3 for 1 hiker to 8
 * for 6, plus any extras (Packed Toolbox picked at the start: +2), plus the
 * level's (Easy +1). Black Diamond's most (3) counts the extras too (Claude's
 * call: "at most 3 items, whatever the party size").
 */
export const picksFor = (hikers: number, extra = 0, kit?: KitPicks): number => {
  const n = P.picks.base + P.picks.perHiker * hikers + extra + (kit?.add ?? 0);
  return kit?.max != null ? Math.min(kit.max, n) : n;
};

/** Free bag slots a seat has before packing. */
export const roomOf = (seat: Seat): number => Math.max(0, seat.bagSlots - seat.start.length);

const pools = new Map<string, readonly ItemId[]>();

/** The items a reel can land on: offered table items of the type and tier, never trait-only ones. */
export function itemPool(
  type: PackType,
  tier: ReelTier,
  off?: readonly string[],
): readonly ItemId[] {
  const key = `${type}${tier}`;
  let pool = pools.get(key);
  if (!pool) {
    pool = findableItems(type, tier).map((d) => d.id);
    pools.set(key, pool);
  }
  return off?.length ? pool.filter((id) => !off.includes(id)) : pool;
}

/**
 * A random item of a type at a tier, or the nearest lower tier that has one.
 * With a Custom hike's items off, and none left of the type at or below the
 * tier, the nearest higher tier; then (never, with 3 of a type kept on) any.
 */
export function itemOf(
  rng: RngState,
  type: PackType,
  tier: ReelTier,
  off?: readonly string[],
): ItemSymbol {
  let t: ReelTier = tier;
  while (t > 1 && !itemPool(type, t, off).length) t = (t - 1) as ReelTier;
  while (t < 3 && !itemPool(type, t, off).length) t = (t + 1) as ReelTier;
  const pool = itemPool(type, t, off);
  return {
    kind: 'item',
    itemId: pick(rng, pool.length ? pool : itemPool(type, tier)),
    type,
    tier: pool.length ? t : tier,
  };
}

function rollType(rng: RngState): PackType {
  return weightedPick(
    rng,
    PACK_TYPES.map((t) => ({ item: t, weight: P.itemTypeOdds[t] })),
  );
}

/** A reel's item: the type by its odds, then a rare Tier II. */
export function rollItem(rng: RngState, off?: readonly string[]): ItemSymbol {
  const type = rollType(rng);
  return itemOf(rng, type, roll(rng, P.tier2Chance) ? 2 : 1, off);
}

function bundleOf(rng: RngState, size: number): BundleSymbol {
  return {
    kind: 'bundle',
    resources: Array.from({ length: size }, () => pick(rng, RESOURCES).id),
  };
}

/**
 * A reel's bundle: now and then only caps; otherwise its size by the odds,
 * each resource any of the 16 (repeats allowed), and sometimes one resource
 * swapped for a cap (39-phase-12c.md, #1).
 */
export function rollBundle(rng: RngState): BundleSymbol {
  if (roll(rng, P.caps.capsOnly.chance)) {
    return { kind: 'bundle', resources: [], caps: P.caps.capsOnly.caps, capsOnly: true };
  }
  const sizes = Object.entries(P.bundleOdds).map(([size, weight]) => ({
    item: Number(size),
    weight,
  }));
  const b = bundleOf(rng, weightedPick(rng, sizes));
  // A swap needs something left: a ×1 bundle stays a resource (Claude's call).
  if (b.resources.length >= 2 && roll(rng, P.caps.swapChance)) {
    b.resources.pop();
    b.caps = 1;
  }
  return b;
}

/** What a row compares: the item's type, or the bundle's size (caps-only bundles match each other). */
export const keyOf = (v: ReelSymbol): string =>
  v.kind === 'item' ? v.type : v.capsOnly ? 'caps' : `x${bundleSize(v)}`;

const freshReels = (n: number): Reel[] =>
  Array.from({ length: n }, () => ({ value: null, lit: true, locked: false, takenBy: null }));

export interface NewPacking {
  seed: number;
  seats: readonly Seat[];
  /** The level's packing (Easy +1 item; Black Diamond at most 3). */
  kit?: KitPicks;
}

/** The machine before its first spin: 5 lit reels, the first spin free. */
export function newPacking({ seed, seats, kit }: NewPacking): PackingState {
  const room = seats.reduce((sum, seat) => sum + roomOf(seat), 0);
  return {
    rng: seedRng((seed ^ STREAM) >>> 0),
    step: 'items',
    seats: seats.map((s) => ({ ...s, start: [...s.start] })),
    packs: seats.map(() => ({ items: [], bundles: [] })),
    reels: freshReels(P.itemReels),
    // Presents can fill bags: never owe more items than there's room for.
    picksLeft: Math.min(
      picksFor(
        seats.length,
        seats.reduce((sum, seat) => sum + (seat.extraPicks ?? 0), 0),
        kit,
      ),
      room,
    ),
    ...(kit && (kit.add || kit.max != null || kit.itemsOff?.length) ? { kit } : {}),
    respins: P.itemRespins,
    freeSpin: true,
    jackpotOpen: false,
    turn: 0,
    last: null,
  };
}

/** Items a player still takes, online: their share, less what their hikers have. */
export function picksLeftFor(s: PackingState, player: number): number {
  if (!s.online) return s.picksLeft;
  const taken = s.packs.reduce(
    (n, pack, i) => n + (s.online?.playerOf[i] === player ? pack.items.length : 0),
    0,
  );
  return Math.max(0, (s.online.share[player] ?? 0) - taken);
}

/** Something is still owed: items for the party (or this player), or bundles for this turn's hiker. */
export function owed(s: PackingState): boolean {
  if (s.step === 'items') return (s.me === undefined ? s.picksLeft : picksLeftFor(s, s.me)) > 0;
  if (s.step === 'resources') {
    const pack = s.packs[s.turn];
    return !!pack && pack.bundles.length < P.bundlesEach;
  }
  return false;
}

/** Every item is taken: the items step is over ("ALL PACKED"). */
export const itemsDone = (s: PackingState): boolean => s.step === 'items' && s.picksLeft <= 0;

/** Every hiker has their bundles ("READY"). */
export const bundlesDone = (s: PackingState): boolean =>
  s.step === 'resources' && s.packs.every((p) => p.bundles.length >= P.bundlesEach);

/** The lever works: a reel is lit, something is owed, and the spin is free or paid for. */
export function canSpin(s: PackingState): boolean {
  if (!owed(s) || !s.reels.some((r) => r.lit)) return false;
  return s.freeSpin || s.respins > 0;
}

/** The hikers who can take from a reel now (by seat). */
export function targets(s: PackingState): number[] {
  if (s.step === 'items') {
    if (!owed(s)) return [];
    return s.seats.flatMap((seat, i) =>
      (s.me === undefined || s.online?.playerOf[i] === s.me) &&
      (s.packs[i]?.items.length ?? 0) < roomOf(seat)
        ? [i]
        : [],
    );
  }
  if (s.step === 'resources' && owed(s)) return [s.turn];
  return [];
}

/** A reel's value can be taken now. */
export function canTake(s: PackingState, reel: number): boolean {
  const r = s.reels[reel];
  return !!r && r.lit && !r.locked && r.value !== null && targets(s).length > 0;
}

/** The longest row of 3 or more: the same key on lit reels side by side. */
export function bestRow(reels: readonly Reel[]): number[] | null {
  let best: number[] | null = null;
  let cur: number[] = [];
  let curKey = '';
  reels.forEach((r, i) => {
    const key = r.lit && r.value ? keyOf(r.value) : null;
    if (key !== null && cur.length && key === curKey) cur.push(i);
    else {
      cur = key !== null ? [i] : [];
      curKey = key ?? '';
    }
    if (cur.length >= 3 && (!best || cur.length > best.length)) best = [...cur];
  });
  return best;
}

/**
 * Turns a reel's item into a random one of its type at this tier (Tier II, or
 * the jackpot's Tier III). One already at that tier or above stays as it is.
 */
export function upgrade(s: PackingState, reel: number, tier: ReelTier = 2): boolean {
  const r = s.reels[reel];
  const v = r?.value;
  const off = s.kit?.itemsOff;
  if (!r || v?.kind !== 'item' || v.tier >= tier || !itemPool(v.type, tier, off).length) {
    return false;
  }
  r.value = itemOf(s.rng, v.type, tier, off);
  return true;
}

/** Grows a bundle to `size` with more random resources. */
function grow(s: PackingState, reel: number, size: number): boolean {
  const v = s.reels[reel]?.value;
  if (v?.kind !== 'bundle' || v.capsOnly || bundleSize(v) >= size) return false;
  while (bundleSize(v) < size) v.resources.push(pick(s.rng, RESOURCES).id);
  return true;
}

const BUNDLE_ROWS: Readonly<Record<number, BonusKind>> = { 1: 'ones', 2: 'twos', 3: 'threes' };

/** Pays the longest row after a spin (27, sections 3.1 and 4). */
function payBonus(s: PackingState): Bonus | null {
  const row = bestRow(s.reels);
  const first = row && s.reels[row[0] ?? -1]?.value;
  if (!row || !first) return null;
  const changed: number[] = [];
  let kind: BonusKind;
  if (first.kind === 'item') {
    if (row.length >= 5) {
      // The jackpot: all five turn Tier III (39-phase-12c.md, section 25).
      kind = 'jackpot';
      for (const i of row) if (upgrade(s, i, P.bonuses.jackpotTier)) changed.push(i);
      // Only one of the five can be taken this round.
      s.jackpotOpen = true;
    } else {
      // A row of 3 turns one of its Tier I reels Tier II; a row of 4 turns all four.
      kind = row.length === 4 ? 'row4' : 'row3';
      const plain = row.filter((i) => {
        const v = s.reels[i]?.value;
        return v?.kind === 'item' && v.tier === 1;
      });
      const n = P.bonuses.rowUpgrades[row.length] ?? 0;
      for (let k = 0; k < n && plain.length; k++) {
        const i = pick(s.rng, plain);
        plain.splice(plain.indexOf(i), 1);
        if (upgrade(s, i)) changed.push(i);
      }
    }
  } else {
    const size = bundleSize(first);
    // A row of caps-only bundles isn't on the paytable either.
    const rowKind = first.capsOnly ? undefined : BUNDLE_ROWS[size];
    // A row of ×5 bundles isn't on the paytable.
    if (!rowKind) return null;
    kind = rowKind;
    const to = P.bonuses.grow[size];
    if (to !== undefined) {
      const i = pick(s.rng, row);
      if (grow(s, i, to)) changed.push(i);
    }
  }
  s.respins += P.bonuses.respins;
  return { kind, reels: row, changed };
}

/** Caps a bundle shows: a caps-only bundle's, or a swapped cap. */
export const capsShown = (v: ReelSymbol | null | undefined): number =>
  v?.kind === 'bundle' ? (v.caps ?? 0) : 0;

/**
 * The cap bonus is due (41-phase-12d.md, section 8): all 3 resource reels
 * show at least 1 cap (a caps-only bundle or a swapped cap). A dark reel
 * shows nothing, so it needs all 3 lit.
 */
export const capBonusDue = (landed: readonly (ReelSymbol | null)[]): boolean =>
  landed.length === P.bundleReels && landed.every((v) => capsShown(v) > 0);

/** Pays the cap bonus once per spin, on top of any row bonus, to the hiker whose turn it is. */
function payCapBonus(s: PackingState, landed: readonly (ReelSymbol | null)[]): number {
  if (s.step !== 'resources' || !capBonusDue(landed)) return 0;
  const pack = s.packs[s.turn];
  if (!pack) return 0;
  pack.capBonus = (pack.capBonus ?? 0) + P.caps.allThreeBonus;
  return P.caps.allThreeBonus;
}

const ROW_FORCE: Partial<Record<ForceSpin, number>> = { row3: 3, row4: 4, jackpot: 5 };
const BUNDLE_FORCE: Partial<Record<ForceSpin, number>> = { ones: 1, twos: 2, threes: 3 };

/** Testing: rigs the reels just spun (the prototype's `applyRig`). */
function applyForce(s: PackingState, force: ForceSpin): void {
  const lit = s.reels.flatMap((r, i) => (r.lit ? [i] : []));
  if (!lit.length) return;
  const set = (i: number, v: ReelSymbol) => {
    const r = s.reels[i];
    if (r) r.value = v;
  };
  if (s.step === 'resources') {
    const size = BUNDLE_FORCE[force];
    if (force === 'big') set(pick(s.rng, lit), bundleOf(s.rng, 5));
    // A cap on every reel, in mixed bundles so no row pays: caps-only, then swaps.
    else if (force === 'capBonus' && lit.length === s.reels.length) {
      lit.forEach((i, k) => {
        if (k === 0) {
          set(i, { kind: 'bundle', resources: [], caps: P.caps.capsOnly.caps, capsOnly: true });
          return;
        }
        const b = bundleOf(s.rng, k + 1);
        b.resources.pop();
        b.caps = 1;
        set(i, b);
      });
    }
    // A bundle row needs all 3 reels lit.
    else if (size && lit.length === s.reels.length) {
      for (const i of lit) set(i, bundleOf(s.rng, size));
    }
    return;
  }
  if (force === 'tier2') {
    const i = pick(s.rng, lit);
    const v = s.reels[i]?.value;
    set(i, itemOf(s.rng, v?.kind === 'item' ? v.type : rollType(s.rng), 2, s.kit?.itemsOff));
    return;
  }
  const n = ROW_FORCE[force];
  if (!n) return;
  // The first n reels side by side that are all lit.
  for (let start = 0; start + n <= s.reels.length; start++) {
    const idx = Array.from({ length: n }, (_, j) => start + j);
    if (!idx.every((i) => s.reels[i]?.lit)) continue;
    const type = pick(s.rng, PACK_TYPES.slice(0, 3));
    for (const i of idx) set(i, itemOf(s.rng, type, 1, s.kit?.itemsOff));
    // The neighbors break the row, so it's exactly n long.
    const others = PACK_TYPES.filter((t) => t !== type);
    for (const i of [start - 1, start + n]) {
      if (s.reels[i]?.lit) set(i, itemOf(s.rng, pick(s.rng, others), 1, s.kit?.itemsOff));
    }
    return;
  }
}

/**
 * Reels the items step keeps lit: as many as items still owed, up to every
 * reel (59-injuries-slots-and-black-diamond.md, section 9).
 */
export const litMinimum = (s: PackingState): number =>
  s.step === 'items' ? Math.max(0, Math.min(s.reels.length, s.picksLeft)) : 0;

/**
 * Lights dark reels again, left to right, until at least `n` are lit; their
 * shutters lift (no taker). The reels it lit, in order.
 */
function relightTo(s: PackingState, n: number): number[] {
  const relit: number[] = [];
  let lit = s.reels.filter((r) => r.lit).length;
  for (const [i, r] of s.reels.entries()) {
    if (lit >= n) break;
    if (r.lit) continue;
    r.lit = true;
    r.locked = false;
    r.takenBy = null;
    relit.push(i);
    lit++;
  }
  return relit;
}

/**
 * Pulls the lever: in the items step, dark reels light up again first until
 * as many are lit as items are still owed (up to 5); then every lit reel
 * spins (other dark ones stay dark) and the longest row pays. Free when due;
 * otherwise it costs a respin, and with none left it does nothing.
 */
export function spin(s0: PackingState, force?: ForceSpin): PackingState {
  if (!canSpin(s0)) return s0;
  const s = structuredClone(s0);
  const paid = !s.freeSpin;
  if (paid) s.respins -= 1;
  s.freeSpin = false;
  s.jackpotOpen = false;
  const relit = relightTo(s, litMinimum(s));
  for (const r of s.reels) {
    r.locked = false;
    if (r.lit) {
      r.value = s.step === 'items' ? rollItem(s.rng, s.kit?.itemsOff) : rollBundle(s.rng);
    }
  }
  if (force) applyForce(s, force);
  const landed = s.reels.map((r) => (r.lit && r.value ? structuredClone(r.value) : null));
  const bonus = payBonus(s);
  const capBonus = payCapBonus(s, landed);
  s.last = { landed, relit, bonus, capBonus, paid };
  return s;
}

/**
 * Second Wind: every reel is dark with items still owed. As many reels as
 * items owed (up to 5) light up again, left to right and empty, with a free
 * spin due: nothing old can be taken before the player presses for it
 * (29-core-loop.md, section 8; 59, section 9). The rest stay dark.
 */
function secondWind(s: PackingState): void {
  for (const i of relightTo(s, litMinimum(s))) {
    const r = s.reels[i];
    if (r) r.value = null;
  }
  s.freeSpin = true;
  s.jackpotOpen = false;
  // Everyone has to be ready for it again (87, section 3.2).
  if (s.online) s.online.votes = s.online.votes.map(() => false);
}

/** The next hiker to take bundles, or null: the first who hasn't all of theirs (online, of this player's). */
export function nextUp(s: PackingState): number | null {
  const at = s.seats.findIndex(
    (_, i) =>
      (s.me === undefined || s.online?.playerOf[i] === s.me) &&
      (s.packs[i]?.bundles.length ?? 0) < P.bundlesEach,
  );
  return at < 0 ? null : at;
}

/** A hiker's resource turn: 3 fresh reels, their own respins, a free spin. */
export function startTurn(s: PackingState, turn: number): void {
  s.turn = turn;
  s.reels = freshReels(P.bundleReels);
  s.respins = P.bundleRespins;
  s.freeSpin = true;
  s.jackpotOpen = false;
  s.last = null;
}

/**
 * Takes a reel's item (to any hiker with room) or bundle (only to the hiker
 * whose turn it is). Its reel goes dark. Then: Second Wind when every reel is
 * dark and items are still owed, or the next hiker's turn after a second bundle.
 */
export function take(s0: PackingState, reel: number, hiker: number): PackingState {
  if (!canTake(s0, reel) || !targets(s0).includes(hiker)) return s0;
  const s = structuredClone(s0);
  const r = s.reels[reel];
  const pack = s.packs[hiker];
  const v = r?.value;
  if (!r || !pack || !v) return s0;
  if (v.kind === 'item') {
    pack.items.push(v);
    s.picksLeft -= 1;
  } else pack.bundles.push(v);
  r.lit = false;
  r.takenBy = hiker;
  if (s.jackpotOpen) {
    s.jackpotOpen = false;
    for (const other of s.reels) if (other.lit) other.locked = true;
  }
  if (s.step === 'items') {
    // Second Wind (Claude's idea): every reel dark and items still owed, the reels come back.
    if (s.picksLeft > 0 && !s.reels.some((x) => x.lit)) secondWind(s);
  } else if (pack.bundles.length >= P.bundlesEach) {
    const next = nextUp(s);
    if (next !== null) startTurn(s, next);
  }
  return s;
}

/**
 * Second Wind just fired: its reels are back on, empty, and the free spin is
 * due (only Second Wind leaves a lit reel empty after the first spin).
 */
export const secondWindDue = (s: PackingState): boolean =>
  s.step === 'items' &&
  s.picksLeft > 0 &&
  s.freeSpin &&
  s.last !== null &&
  s.reels.some((r) => r.lit) &&
  s.reels.every((r) => !r.lit || (r.value === null && r.takenBy === null));

/** NEXT: RESOURCES, once every item is taken. */
export function toResources(s0: PackingState): PackingState {
  if (!itemsDone(s0)) return s0;
  const s = structuredClone(s0);
  s.step = 'resources';
  startTurn(s, 0);
  return s;
}

/** START THE HIKE, once every hiker has their bundles. */
export function finish(s0: PackingState): PackingState {
  if (!bundlesDone(s0)) return s0;
  const s = structuredClone(s0);
  s.step = 'done';
  for (const r of s.reels) r.lit = false;
  return s;
}

/** What each hiker takes into the hike (by seat): item ids, and the resources their bundles open into. */
export interface Packed {
  items: ItemId[];
  resources: ResourceId[];
  /** Caps from the hiker's bundles, for the party purse. */
  caps: number;
}

export function handover(s: PackingState): Packed[] {
  return s.packs.map((p) => ({
    items: p.items.map((i) => i.itemId),
    resources: p.bundles.flatMap((b) => b.resources),
    caps: p.bundles.reduce((n, b) => n + (b.caps ?? 0), 0) + (p.capBonus ?? 0),
  }));
}

/** Resources a hiker's bundles hold past their room: dropped when the hike starts. */
export function overLimit(s: PackingState, hiker: number): number {
  const seat = s.seats[hiker];
  const n = s.packs[hiker]?.bundles.reduce((sum, b) => sum + b.resources.length, 0) ?? 0;
  return seat ? Math.max(0, n - seat.resourceRoom) : 0;
}

/**
 * Testing → Skip packing: random picks, no respins, straight to the hike.
 * The same seed and party always pack the same way.
 */
export function autoPack(start: NewPacking): Packed[] {
  let s = newPacking(start);
  const takeRandom = () => {
    const reels = s.reels.flatMap((_, i) => (canTake(s, i) ? [i] : []));
    const who = targets(s);
    if (!reels.length || !who.length) return false;
    s = take(s, pick(s.rng, reels), pick(s.rng, who));
    return true;
  };
  // Every step ends: each take is one less owed, and a dark machine relights for free.
  // Only a jackpot's locked reels need a respin (and the jackpot paid one).
  for (let guard = 0; guard < 200 && s.step !== 'done'; guard++) {
    if (itemsDone(s)) s = toResources(s);
    else if (bundlesDone(s)) s = finish(s);
    else if (s.freeSpin) s = spin(s);
    else if (!takeRandom()) {
      if (!canSpin(s)) break;
      s = spin(s);
    }
  }
  return handover(s);
}
