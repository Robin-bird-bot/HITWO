/**
 * Berry Patch's counts (57-minigame-changes.md, section 4): each hiker's
 * goal and picks, their berries left, and which berries are spare for the
 * black bear. Apart from `logic.ts` so the bears can use them too.
 */
import { BALANCE } from '../../config/balance';
import type { BerryPatchState } from './logic';

const BP = BALANCE.minigames.berryPatch;

/**
 * Whose a hiker's berries are: their own, or in pass and play their player's,
 * keyed by the player's first hiker (72-pass-and-play.md, section 7.4).
 */
export const teamOf = (s: Pick<BerryPatchState, 'team'>, id: string): string => s.team?.[id] ?? id;

/** A hiker's goal (their player's, in pass and play): the tier's share of their berries, fixed at the start. */
export const goal = (s: BerryPatchState, id: string): number => s.need[teamOf(s, id)] ?? 0;

/** The berries a hiker (their player, in pass and play) has picked. */
export const pickedBy = (s: BerryPatchState, id: string): number => s.picked[teamOf(s, id)] ?? 0;

/** Each hiker's (or player's) berries still on the patch, by whose they are. */
export function leftOf(s: BerryPatchState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of s.berries) {
    const id = s.owner.get(k);
    if (id !== undefined) out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

/** A hiker whose go is over (passed, caught or out of time). */
export const finished = (s: BerryPatchState, id: string): boolean => id in s.turns.done;

/**
 * The hikers whose berries are spare: the black bear may eat one of theirs
 * (57 section 4.1). A finished hiker's are all spare; anyone else's only if,
 * after one is eaten, they can still reach their goal with [2] left over.
 */
export function spareOwners(s: BerryPatchState): Set<string> {
  const left = leftOf(s);
  const out = new Set<string>();
  for (const id of s.turns.order) {
    const key = teamOf(s, id);
    // In pass and play, a player's berries are spare once all their hikers are done.
    const done = s.turns.order.every((x) => teamOf(s, x) !== key || finished(s, x));
    if (done || pickedBy(s, id) + (left[key] ?? 0) - 1 >= goal(s, id) + BP.spare) out.add(key);
  }
  return out;
}

/** Whether the berry on a tile is spare (there's one there, and its hiker can lose it). */
export function isSpare(s: BerryPatchState, tile: number, owners = spareOwners(s)): boolean {
  const id = s.owner.get(tile);
  return s.berries.has(tile) && id !== undefined && owners.has(id);
}
