/**
 * Who can be picked (49-tutorial-gallery-and-rewards.md, section 3.1):
 *
 * - **Open:** the ten from the start (`BALANCE.keys.openFromStart`), and any
 *   hiker the pass has unlocked with keys (`record.unlocked`).
 * - **Locked:** every other hiker with Skill Trails. Golden keys open them
 *   (`keyCost`: 1 to 4 by rarity, 55-medium-fixes-caps-and-the-shop.md,
 *   section 12), or one prismatic key.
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

/**
 * Who a pass can have as its favorite, the photo on it: only the hikers it has
 * open, so the picker never shows one still to be found (Wyatt, Dec 25). Dev
 * mode shows no more. A new pass has the ten from the start.
 */
export const favoriteHikerIds = (unlocked: readonly string[] = []): string[] =>
  openHikerIds(unlocked, false);

/** Every hiker who isn't WIP (open or Locked), in roster order. */
export const readyHikerIds = (): string[] => ROSTER.filter((h) => !h.wip).map((h) => h.id);

/** Can a key open this hiker? Only a Locked one. */
export const canUnlock = (id: string, unlocked: readonly string[], dev: boolean): boolean =>
  lockOf(id, unlocked, dev) === 'locked';

/** A hiker's rarity in packs: their golden-key cost (55, sections 12 and 13.2). */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary'];

/**
 * How many golden keys open a hiker (55, section 12): every Holiday hiker
 * `holiday`, every other variant `variant`, everyone else as listed, or the
 * fallback.
 */
export function keyCost(id: string): number {
  const k = BALANCE.keys;
  const h = ROSTER_BY_ID.get(id);
  if (h?.households.includes('holiday')) return k.holiday;
  if (h?.variantOf) return k.variant;
  return k.cost[id] ?? k.fallback;
}

/**
 * A hiker's rarity: Common for 1 golden key up to Legendary for 4. The ten
 * open from the start are `BALANCE.unlocks.starterRarity` (Common), for
 * their repeats in packs (58-hikers-unlocks-and-crafters.md, section 14).
 */
export function rarityOf(id: string): Rarity {
  if (BALANCE.keys.openFromStart.includes(id)) return BALANCE.unlocks.starterRarity;
  const n = Math.min(RARITIES.length, Math.max(1, Math.round(keyCost(id))));
  return RARITIES[n - 1] ?? 'rare';
}
