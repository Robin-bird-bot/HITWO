/**
 * The Card Art tab's model (55-medium-fixes-caps-and-the-shop.md, section
 * 15.4): the pass's hikers with what each owns, and each version's state.
 */
import { BALANCE } from '../../../config/balance';
import { openHikerIds } from '../../../content/hikerLocks';
import { ROSTER_BY_ID } from '../../../content/roster';
import type { Foil, TrailPass } from '../../../store/passes';
import { ownArt, showArt, type Price } from '../../../store/shop';
import { ownsFoil, shownFoil } from '../../hikers/hikerLooks';

export interface ArtHiker {
  id: string;
  name: string;
  /** The golden and prismatic cards owned (the dots). */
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
    owned: (['gold', 'prism'] as const).filter((f) => ownsFoil(pass, id, f)),
    repeats: Math.min(BALANCE.packs.repeats, pass.repeats[id] ?? 0),
  }));
}

/** A version under its card: `SHOWING`, `OWNED · SHOW THIS`, or its price. */
export type VersionState = 'showing' | 'owned' | 'buy';

export function versionState(
  pass: Pick<TrailPass, 'art'>,
  hikerId: string,
  foil: Foil | null,
): VersionState {
  if (shownFoil(pass, hikerId) === foil) return 'showing';
  return foil === null || ownsFoil(pass, hikerId, foil) ? 'owned' : 'buy';
}

/** A version's price (golden in golden caps, prismatic in prismatic caps only). */
export const artPrice = (foil: Foil): Price => BALANCE.cardArt.price[foil];

/** Buying a card: it's owned, dated for the postmark, and shows at once. */
export const buyArt =
  (hikerId: string, foil: Foil) =>
  <P extends Pick<TrailPass, 'art'>>(pass: P, now: string): P =>
    showArt(ownArt(pass, hikerId, foil, now), hikerId, foil);
