/**
 * Who can be picked (49-tutorial-gallery-and-rewards.md, section 3.1):
 *
 * - **Open:** the six from the start (`BALANCE.keys.openFromStart`), and any
 *   hiker the pass has unlocked with a key (`record.unlocked`).
 * - **Locked:** every other hiker with Skill Trails. A key opens them.
 * - **WIP:** no Skill Trails yet (worked out from the trees, not a list).
 *   Never pickable, not even with a key.
 *
 * Dev mode (`?debug`) opens every Locked hiker; WIP stay WIP. Locks only
 * matter in Hiker Select: hikes already in a slot keep their hikers.
 */
import { BALANCE } from '../config/balance';
import { ROSTER, ROSTER_BY_ID } from './roster';

export type HikerLock = 'open' | 'locked' | 'wip';

/** A hiker's lock on a pass with these unlocks. Unknown ids are WIP (never pickable). */
export function lockOf(id: string, unlocked: readonly string[], dev: boolean): HikerLock {
  const h = ROSTER_BY_ID.get(id);
  if (!h || h.wip) return 'wip';
  if (dev || BALANCE.keys.openFromStart.includes(id) || unlocked.includes(id)) return 'open';
  return 'locked';
}

/** The hikers this pass can pick, in roster order. */
export const openHikerIds = (unlocked: readonly string[], dev: boolean): string[] =>
  ROSTER.filter((h) => lockOf(h.id, unlocked, dev) === 'open').map((h) => h.id);

/** Every hiker who isn't WIP (open or Locked), in roster order: a pass's favorite can be any of them. */
export const readyHikerIds = (): string[] => ROSTER.filter((h) => !h.wip).map((h) => h.id);

/** Can a key open this hiker? Only a Locked one. */
export const canUnlock = (id: string, unlocked: readonly string[], dev: boolean): boolean =>
  lockOf(id, unlocked, dev) === 'locked';
