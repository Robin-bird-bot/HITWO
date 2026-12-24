/**
 * Reward crates after a challenge space (49-tutorial-gallery-and-rewards.md,
 * section 6). They replaced the old reward (an item, Lucky or double XP).
 *
 * - When a challenge space's (or an extreme space's) challenge is over and at
 *   least one hiker passed, the crates come out: 3 for one hiker, 1 more for
 *   each more hiker who passed, and 1 more on an extreme space.
 * - Each crate has a random label (Resources, Energy, Appetite, Morale or
 *   Item; repeats allowed). What's inside is rolled now, by the challenge's
 *   shown tier, but only shows when the crates open.
 * - The hikers who passed pick in party order, one crate each. Picks are final.
 * - CONTINUE gives each hiker their crate the usual way: a full pack leaves
 *   resources behind, a full bag leaves the item, and full bars stay full.
 *
 * Nothing else can happen while the crates wait (applyAction blocks it), and
 * a tile landed on meanwhile opens after they're claimed.
 */
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { findableItems } from '../../content/items';
import { RESOURCES } from '../../content/resources';
import { bagSlots, resourceCount, resourceLimit } from '../inventory';
import { makeItem } from '../items/make';
import { hasQuality, type Quality } from '../items/quality';
import { pushEvent } from '../log';
import { int, pick, weightedPick } from '../rng';
import { changeStat } from '../stats';
import {
  CRATE_LABELS,
  type Action,
  type Crate,
  type CrateOffer,
  type GameState,
  type Hiker,
  type HikerId,
  type OpenChallenge,
  type ResourceId,
  type TileId,
} from '../types';
import { ownerOf, setWindow, type PlayerIndex } from '../coop';
import { openNext } from './reveal';

const C = BALANCE.rewards.crates;

/** The item types a crate's item can be (as a found item's). */
const ITEM_TYPES = ['tool', 'food', 'clothes', 'shelter', 'trinket'] as const;

/** How many crates: 3 for one hiker who passed, 1 more for each more, 1 more on an extreme space. */
export function crateCount(hikers: number, extreme: boolean): number {
  if (hikers < 1) return 0;
  return C.base + C.perExtraHiker * (hikers - 1) + (extreme ? C.extremeBonus : 0);
}

/** What a crate holds at a shown tier. A Tier I challenge counts as Tier II. */
export function crateAmounts(tier: number): (typeof C.amounts)[2] {
  const t = Math.max(2, Math.min(5, Math.round(tier))) as 2 | 3 | 4 | 5;
  return C.amounts[t];
}

/** The tier of a crate's item at a shown tier: no higher than the cap (no Tier V items yet). */
export const crateItemTier = (tier: number): number =>
  Math.min(C.itemTierCap, crateAmounts(tier).item);

/** One crate, rolled: its label, then what's inside. */
export function rollCrate(state: GameState, tier: number, extreme: boolean): Crate {
  const label = weightedPick(
    state.rng,
    CRATE_LABELS.map((item) => ({ item, weight: C.labelWeights[item] })),
  );
  const a = crateAmounts(tier);
  if (label === 'item') {
    // Items of the tier that take a Quality (none fixed below it); a lower tier if there are none.
    let options: ReturnType<typeof findableItems> = [];
    for (let t = crateItemTier(tier); t >= 1 && !options.length; t--) {
      options = ITEM_TYPES.flatMap((type) => findableItems(type, t, state)).filter(
        (d) => hasQuality(d) && d.fixedQuality === undefined,
      );
    }
    const quality: Quality = extreme ? C.extremeQuality : pick(state.rng, C.itemQuality);
    const def = options.length ? pick(state.rng, options) : undefined;
    // No item at all (never with today's list): Energy instead.
    if (!def) return { label: 'energy', amount: int(state.rng, a.energy[0], a.energy[1]) };
    return { label, amount: 1, itemId: def.id, quality };
  }
  const [lo, hi] = a[label];
  const amount = int(state.rng, lo, hi);
  if (label === 'resources') return { label, amount, resource: pick(state.rng, RESOURCES).id };
  return { label, amount };
}

/** A crate offer for these hikers (in party order), its crates rolled now. */
export function makeCrateOffer(
  state: GameState,
  at: { tileId: TileId; cardId: string; tier: number; extreme: boolean },
  passed: readonly HikerId[],
): CrateOffer | undefined {
  const pickers = state.hikers
    .filter((h) => passed.includes(h.id) && h.status !== 'abandoned')
    .map((h) => h.id);
  if (!pickers.length) return undefined;
  const count = crateCount(pickers.length, at.extreme);
  const crates = Array.from({ length: count }, () => rollCrate(state, at.tier, at.extreme));
  return {
    id: state.nextEventId,
    tileId: at.tileId,
    cardId: at.cardId,
    tier: at.tier,
    ...(at.extreme ? { extreme: true as const } : {}),
    crates,
    pickers,
    picks: {},
  };
}

/**
 * After a challenge: a challenge space's or an extreme space's crates, for
 * the hikers who passed. Nothing after an ordinary challenge, or when nobody
 * passed.
 */
export function offerCrates(
  state: GameState,
  open: OpenChallenge,
  passed: readonly HikerId[],
): void {
  if (open.special !== 'challenge' && open.special !== 'extreme') return;
  const at = {
    tileId: open.tileId,
    cardId: open.cardId,
    tier: open.shownTier ?? open.tier,
    extreme: open.special === 'extreme',
  };
  // Online (87, section 4.2): each player has crates of their own, for their hikers who passed.
  if (state.coop?.flow) {
    state.coop.players.forEach((_, i) => {
      const p = i as PlayerIndex;
      const theirs = passed.filter((id) => ownerOf(state, id) === p);
      const offer = theirs.length ? makeCrateOffer(state, at, theirs) : undefined;
      if (offer) setWindow(state, p, 'crates', offer);
    });
    return;
  }
  const offer = makeCrateOffer(state, at, passed);
  if (offer) state.crates = offer;
}

/** Whose pick it is: the first hiker in order who hasn't picked, or none when all have. */
export function nextPicker(offer: CrateOffer): HikerId | undefined {
  return offer.pickers.find((id) => offer.picks[id] === undefined);
}

/** Has someone picked this crate? */
export const crateTaken = (offer: CrateOffer, index: number): boolean =>
  Object.values(offer.picks).includes(index);

type PickCrate = Extract<Action, { type: 'pickCrate' }>;

export function validatePickCrate(state: GameState, action: PickCrate): string | undefined {
  const offer = state.crates;
  if (!offer) return 'There are no crates to pick from.';
  const next = nextPicker(offer);
  if (!next) return 'Everyone has picked a crate.';
  if (action.hikerId !== next) {
    const name = state.hikers.find((h) => h.id === next)?.name ?? next;
    return `It’s ${name}’s pick.`;
  }
  if (!Number.isInteger(action.index) || !offer.crates[action.index]) return 'Pick a crate.';
  if (crateTaken(offer, action.index)) return 'That crate is taken.';
  return undefined;
}

export function applyPickCrate(state: GameState, action: PickCrate): void {
  if (state.crates) state.crates.picks[action.hikerId] = action.index;
}

export function validateClaimCrates(state: GameState): string | undefined {
  const offer = state.crates;
  if (!offer) return 'There are no crates to open.';
  if (nextPicker(offer)) return 'Everyone picks a crate first.';
  return undefined;
}

/** CONTINUE: each hiker gets their crate, then the next tile waiting opens. */
export function applyClaimCrates(state: GameState): void {
  const offer = state.crates;
  if (!offer) return;
  const cause = `${CARDS[offer.cardId]?.name ?? 'Reward'}: crate`;
  for (const id of offer.pickers) {
    const h = state.hikers.find((x) => x.id === id);
    const crate = offer.crates[offer.picks[id] ?? -1];
    if (h && crate && h.status !== 'abandoned') giveCrate(state, h, crate, cause);
  }
  delete state.crates;
  openNext(state);
}

/** What's in a crate, into a hiker's pack or bars as anything else would go. */
export function giveCrate(state: GameState, h: Hiker, crate: Crate, cause: string): void {
  switch (crate.label) {
    case 'energy':
    case 'appetite':
    case 'morale':
      changeStat(state, h, crate.label, crate.amount, cause);
      return;
    case 'resources': {
      const id = crate.resource as ResourceId | undefined;
      if (!id) return;
      const room = Math.max(0, resourceLimit(state, h) - resourceCount(h));
      const got = Math.min(room, crate.amount);
      if (got > 0) h.inventory.resources[id] = (h.inventory.resources[id] ?? 0) + got;
      const noRoom = crate.amount - got;
      pushEvent(state, {
        kind: 'gained',
        hikerId: h.id,
        resources: Array.from({ length: got }, () => id),
        items: [],
        ...(noRoom > 0 ? { noRoom, noRoomIds: Array.from({ length: noRoom }, () => id) } : {}),
        cause,
      });
      return;
    }
    case 'item': {
      const itemId = crate.itemId;
      if (!itemId) return;
      // A full bag leaves it behind, as a found item would be.
      if (h.inventory.bag.length >= bagSlots(state, h).total) {
        pushEvent(state, {
          kind: 'lost',
          hikerId: h.id,
          resources: [],
          items: [itemId],
          cause: `${cause}, no room in the bag`,
        });
        return;
      }
      h.inventory.bag.push(
        makeItem(state, itemId, {
          prefix: 'crate',
          ...(crate.quality ? { quality: crate.quality } : {}),
        }),
      );
      pushEvent(state, { kind: 'gained', hikerId: h.id, resources: [], items: [itemId], cause });
      return;
    }
  }
}
