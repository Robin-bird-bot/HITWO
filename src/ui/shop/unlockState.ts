/**
 * What the shop shows for a thing a pass unlocks (58-hikers-unlocks-and-
 * crafters.md, section 13): locked (what earns it, and progress where there's
 * a count), or open; and which were earned but not looked at yet (`NEW`).
 * Anything already bought stays owned: the shop asks this only of what the
 * pass doesn't own.
 */
import { useEffect, useState } from 'react';
import {
  CARD_UNLOCK_BY_FOIL,
  cardUnlockId,
  SHOP_UNLOCK_BY_ID,
  type CardFoil,
  type ShopUnlockId,
  type UnlockId,
  type UnlockRecord,
} from '../../content/unlocks';
import type { TrailPass } from '../../store/passes';
import { hasUnlock } from '../../store/unlocks';
import { passStore } from '../app/gameStore';
import { cardHow, repeatsProgress, SHOP_UNLOCK_HOW, shopProgress } from './unlockWords';

/** A locked thing: what earns it, and its count (`TIER V WINS 12 OF 20`) where it has one. */
export interface LockInfo {
  how: string;
  progress: string | null;
}

/** A flag's or TrailMate's lock; null once the pass has earned it. */
export function shopLock(
  pass: Pick<TrailPass, 'unlocks'>,
  id: ShopUnlockId,
  record: UnlockRecord,
): LockInfo | null {
  if (hasUnlock(pass, id)) return null;
  const p = SHOP_UNLOCK_BY_ID[id].progress?.(record);
  return { how: SHOP_UNLOCK_HOW[id], progress: p ? shopProgress(id, p) : null };
}

/** A hiker's card's lock; null once the pass has earned it. */
export function cardLock(
  pass: Pick<TrailPass, 'unlocks'>,
  foil: CardFoil,
  hikerId: string,
  name: string,
  record: UnlockRecord,
): LockInfo | null {
  if (hasUnlock(pass, cardUnlockId(foil, hikerId))) return null;
  const p = CARD_UNLOCK_BY_FOIL[foil].progress?.(record, hikerId);
  return { how: cardHow(foil, name), progress: p ? repeatsProgress(p) : null };
}

/**
 * Is it NEW? The pass's NEW unlocks as the shop opened, kept for the visit
 * (so a tag doesn't vanish as it's looked at); the ones `onScreen` are
 * marked looked at on the pass.
 */
export function useNewUnlocks(
  pass: Pick<TrailPass, 'id' | 'unlocksNew'>,
  onScreen: readonly UnlockId[],
): (id: UnlockId) => boolean {
  const [shown] = useState(() => new Set<UnlockId>(pass.unlocksNew));
  const passId = pass.id;
  const seen = onScreen.filter((id) => shown.has(id)).join(' ');
  useEffect(() => {
    if (seen) passStore.seeUnlocks(passId, seen.split(' ') as UnlockId[]);
  }, [passId, seen]);
  return (id) => shown.has(id);
}
