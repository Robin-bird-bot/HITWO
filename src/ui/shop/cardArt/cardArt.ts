/**
 * The Card Art tab's model (55-medium-fixes-caps-and-the-shop.md, section
 * 15.4): the pass's hikers with what each owns, and each version's state.
 * Each card is earned before it can be bought (58-hikers-unlocks-and-
 * crafters.md, section 14); one already bought stays owned.
 */
import { BALANCE } from '../../../config/balance';
import { openHikerIds } from '../../../content/hikerLocks';
import { CARD_FOILS, cardUnlockId, type NightmareStep } from '../../../content/unlocks';
import { ROSTER_BY_ID } from '../../../content/roster';
import type { Foil, TrailPass } from '../../../store/passes';
import { ownArt, showArt, type Price } from '../../../store/shop';
import { hasUnlock } from '../../../store/unlocks';
import { ownsFoil, shownFoil } from '../../hikers/hikerLooks';

export interface ArtHiker {
  id: string;
  name: string;
  /** The golden, prismatic and nightmare cards owned (the dots). */
  owned: Foil[];
  /** Repeats used, 0 to 3 (the pips). */
  repeats: number;
}

/**
 * The hikers this pass has: open from the start, or unlocked (never dev
 * mode's open-everyone, never WIP), in roster order.
 */
export function artHikers(pass: Pick<TrailPass, 'record' | 'art' | 'repeats'>): ArtHiker[] {
  return openHikerIds(pass.record.unlocked, false).map((id) => ({
    id,
    name: ROSTER_BY_ID.get(id)?.name ?? id,
    owned: CARD_FOILS.filter((f) => ownsFoil(pass, id, f)),
    repeats: Math.min(BALANCE.packs.repeats, pass.repeats[id] ?? 0),
  }));
}

/**
 * A version under its card: `SHOWING`, `OWNED · SHOW THIS`, its price, or
 * `LOCKED` and what earns it (58, section 14).
 */
export type VersionState = 'showing' | 'owned' | 'buy' | 'locked';

export function versionState(
  pass: Pick<TrailPass, 'art' | 'unlocks'>,
  hikerId: string,
  foil: Foil | null,
): VersionState {
  if (shownFoil(pass, hikerId) === foil) return 'showing';
  if (foil === null || ownsFoil(pass, hikerId, foil)) return 'owned';
  return hasUnlock(pass, cardUnlockId(foil, hikerId)) ? 'buy' : 'locked';
}

/**
 * A version's price (golden in golden caps, prismatic and nightmare in
 * prismatic caps only). The Nightmare card's is by its step (59, section 12):
 * The Embers' price, or The Blaze's once a hike with them reached it.
 */
export const artPrice = (foil: Foil, step?: NightmareStep | null): Price =>
  foil === 'nightmare'
    ? step === 'blaze' || step === 'summit'
      ? BALANCE.cardArt.nightmarePrice.blaze
      : BALANCE.cardArt.nightmarePrice.embers
    : BALANCE.cardArt.price[foil];

/** Buying a card: it's owned, dated for the postmark, and shows at once. */
export const buyArt =
  (hikerId: string, foil: Foil) =>
  <P extends Pick<TrailPass, 'art'>>(pass: P, now: string): P =>
    showArt(ownArt(pass, hikerId, foil, now), hikerId, foil);
