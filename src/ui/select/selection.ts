/**
 * The hiker selection screen's party (Phase 10b): four spots, each empty or
 * holding a roster id. Pure, so the rules are easy to test.
 *
 * - Spot order is the run's hiker order, and each spot has its color (the
 *   pass's; at first 1 orange, 2 blue, 3 yellow, 4 purple).
 * - Dropping on a filled spot swaps: the hiker who was there goes back to
 *   the list (or, from another spot, to that spot).
 * - No cloning: a variant can't join with its base hiker or another of
 *   their variants.
 * - A hike starts with 1 to 4 hikers.
 * - Phase 10.7: only unlocked hikers can be placed, and each designed hiker
 *   needs a starting trait (one of their trees' Tier 1) before the hike
 *   starts. The pick can change until then.
 * - Character Keys (49-tutorial-gallery-and-rewards.md, section 3): placing
 *   and RANDOM take the pass's `isOpen`, so only open hikers go in. Without
 *   it, every hiker who isn't WIP can.
 * - Pass and play (74-stamps-daily-and-pass-and-play.md, section 1.3): a
 *   hiker goes in a spot only if that spot's player has them (`fits`). A swap
 *   needs both hikers to fit their new spots.
 */
import { DEFAULT_PLAYER_COLORS, playerColor, type PlayerColorId } from '../../content/playerColors';
import { blockedBy, isPlayable, ROSTER, ROSTER_BY_ID } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import type { HikerSetup } from '../../engine/newGame';

export const SPOTS = 4;

/** Can the pass pick this hiker? (hikerLocks.ts: open from the start, unlocked, or dev mode.) */
export type IsOpen = (id: string) => boolean;

/** Whether this hiker can sit in this spot (pass and play: the spot's player has them). */
export type Fits = (id: string, spot: number) => boolean;

/** Outside pass and play, any spot. */
export const anySpot: Fits = () => true;

/** Each spot's roster id, or null when it's empty. */
export type Party = readonly (string | null)[];

export const EMPTY_PARTY: Party = Array.from({ length: SPOTS }, () => null);

/** Hikers in the spots in this order, the rest empty (the Gallery's last picks). */
export const partyOf = (ids: readonly string[]): Party =>
  Array.from({ length: SPOTS }, (_, i) => ids[i] ?? null);

/** The hikers in spot order, skipping empty spots. */
export const members = (party: Party): string[] => party.filter((id): id is string => !!id);

/** The spot a hiker is in, or -1. */
export const spotOf = (party: Party, id: string): number => party.indexOf(id);

export const count = (party: Party): number => members(party).length;

/** Each hiker's starting tree (a tree id), picked in their spot. */
export type Starts = Readonly<Record<string, string>>;

/** A hiker in the party with trees but no starting trait picked yet. */
export const needsStart = (id: string, starts: Starts): boolean =>
  TREES_BY_HIKER.has(id) && !starts[id];

export const canStart = (party: Party, starts: Starts = {}): boolean =>
  count(party) >= 1 &&
  count(party) <= SPOTS &&
  !members(party).some((id) => needsStart(id, starts));

/** A path tab in a spot: picks that starting tree, or unpicks it if it's already picked. */
export function toggleStart(starts: Starts, id: string, tree: string): Starts {
  if (starts[id] !== tree) return { ...starts, [id]: tree };
  const next = { ...starts };
  delete next[id];
  return next;
}

/** RANDOM: a random start for every hiker in the party who has none yet. */
export function randomStarts(party: Party, starts: Starts, rand: () => number): Starts {
  const next = { ...starts };
  for (const id of members(party)) {
    const trees = TREES_BY_HIKER.get(id)?.trees;
    if (!trees || next[id]) continue;
    next[id] = trees[Math.floor(rand() * trees.length)]?.id ?? trees[0]!.id;
  }
  return next;
}

/**
 * Who keeps this hiker out (a variant's base or another version of them),
 * not counting `ignoring` (the spot they'd take, or the spot they're in).
 */
export function blocker(
  party: Party,
  id: string,
  ignoring: readonly number[] = [],
): string | undefined {
  const others = party.filter((other, i) => !!other && !ignoring.includes(i)) as string[];
  return blockedBy(others, id);
}

/** Whether `id` can go in `spot`: from the list, or moved from another spot. */
export function canPlace(
  party: Party,
  id: string,
  spot: number,
  isOpen: IsOpen = isPlayable,
  fits: Fits = anySpot,
): boolean {
  if (spot < 0 || spot >= SPOTS || !ROSTER_BY_ID.has(id) || !isPlayable(id)) return false;
  if (!isOpen(id) && spotOf(party, id) < 0) return false;
  if (!fits(id, spot)) return false;
  const from = spotOf(party, id);
  if (from >= 0) {
    // Moving within the party never adds anyone; whoever it swaps with has to fit too.
    const other = party[spot];
    return !other || fits(other, from);
  }
  return !blocker(party, id, [spot]);
}

/**
 * `id` dropped on `spot`:
 * - from another spot, the two swap;
 * - from the list, it takes the spot, and whoever was there goes back.
 */
export function place(
  party: Party,
  id: string,
  spot: number,
  isOpen?: IsOpen,
  fits?: Fits,
): Party {
  if (!canPlace(party, id, spot, isOpen, fits)) return party;
  const next = [...party];
  const from = spotOf(party, id);
  if (from >= 0) {
    next[from] = party[spot] ?? null;
    next[spot] = id;
    return next;
  }
  next[spot] = id;
  return next;
}

/** The first empty spot this hiker fits, or -1. */
export function firstSpotFor(party: Party, id: string, fits: Fits = anySpot): number {
  return party.findIndex((x, spot) => x === null && fits(id, spot));
}

/** Into the first empty spot they fit (Enter or a double-click on a card). */
export function add(party: Party, id: string, isOpen?: IsOpen, fits?: Fits): Party {
  if (spotOf(party, id) >= 0) return party;
  const spot = firstSpotFor(party, id, fits);
  return spot < 0 ? party : place(party, id, spot, isOpen, fits);
}

/** The × on a spot, or a hiker dragged out of the spots. */
export function remove(party: Party, spot: number): Party {
  if (!party[spot]) return party;
  const next = [...party];
  next[spot] = null;
  return next;
}

/**
 * RANDOM: fills the empty spots with open hikers who can join, keeping the ones
 * already picked. `rand` gives 0 to 1 (the browser's random: it's the
 * screen, not the run).
 */
export function fillRandom(
  party: Party,
  rand: () => number,
  isOpen: IsOpen = isPlayable,
  fits: Fits = anySpot,
): Party {
  const next = [...party];
  for (let spot = 0; spot < SPOTS; spot++) {
    if (next[spot]) continue;
    const open = ROSTER.filter(
      (h) =>
        !h.wip &&
        isOpen(h.id) &&
        fits(h.id, spot) &&
        !next.includes(h.id) &&
        !blocker(next, h.id),
    ).map((h) => h.id);
    // Pass and play: a spot of a player with nobody left can stay empty while the rest fill.
    if (!open.length) continue;
    next[spot] = open[Math.floor(rand() * open.length)] ?? open[0] ?? null;
  }
  return next;
}

/**
 * The run's hikers, in spot order, each in their spot's color, with their
 * starting trait. The colors are the pass's (56, section 19.5): each hiker
 * carries the still shade (`color`) and the color itself (`colorId`).
 */
export function startingParty(
  party: Party,
  starts: Starts = {},
  colors: readonly PlayerColorId[] = DEFAULT_PLAYER_COLORS,
): HikerSetup[] {
  return party.flatMap((id, spot) => {
    const hiker = id && isPlayable(id) ? ROSTER_BY_ID.get(id) : undefined;
    const start = id ? starts[id] : undefined;
    const colorId = colors[spot] ?? DEFAULT_PLAYER_COLORS[spot] ?? 'orange';
    return hiker
      ? [{ ...hiker, color: playerColor(colorId).shade, colorId, ...(start ? { start } : {}) }]
      : [];
  });
}

/** "START HIKE · 2 HIKERS". */
export function startLabel(party: Party): string {
  const n = count(party);
  return n ? `START HIKE · ${n} HIKER${n === 1 ? '' : 'S'}` : 'START HIKE';
}

/**
 * TRY AGAIN on Hike Abandoned (43-phase-12f.md, section 13): the same party,
 * in the same spots, with the trees they started with (their first learned
 * Tier I). Hikers who aren't in the roster (test hikers) are left out.
 */
export function selectionOf(
  hikers: readonly { id: string; characterId?: string; trails?: { learned: string[] } }[],
): { party: Party; starts: Starts } {
  const party: (string | null)[] = [...EMPTY_PARTY];
  const starts: Record<string, string> = {};
  let spot = 0;
  for (const h of hikers) {
    const id = h.characterId ?? h.id;
    if (!ROSTER_BY_ID.has(id) || spot >= SPOTS) continue;
    party[spot++] = id;
    const trees = TREES_BY_HIKER.get(id)?.trees ?? [];
    const first = h.trails?.learned.find((step) => /-t1$/.test(step))?.replace(/-t1$/, '');
    if (first && trees.some((t) => t.id === first)) starts[id] = first;
  }
  return { party, starts };
}
