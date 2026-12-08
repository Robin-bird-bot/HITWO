/**
 * The looks a trail pass gives its hikers (55-medium-fixes-caps-and-the-
 * shop.md, sections 15 and 17): the golden or prismatic card a pass shows for
 * a hiker, the medallion's tier and the postmark's date, and the hats each
 * hiker has on.
 *
 * The app provides the picked pass's looks around every screen
 * (`PassLooks`), so a `HikerCard` with no `foil` of its own shows the
 * version the pass picked: in Hiker Select, the Paths window and the
 * Gallery. The pack reveal (a hiker the pass had) uses `shownFoil`. Cards
 * and the portraits that ask for them (`hats`) wear the pass's hats.
 */
import { createContext, useContext } from 'react';
import type { HatsWorn } from '../../content/hats';
import { hatsOn } from '../../store/hats';
import { bestTierOf, type Foil, type TrailPass } from '../../store/passes';

/** A golden or prismatic card's look on a pass. */
export interface CardLook {
  foil: Foil;
  /** The medallion's numeral: the highest Skill Trail tier the hiker has reached on the pass. */
  tier: number;
  /** When it was bought (ISO), for the postmark; none for a version not bought yet. */
  bought?: string;
}

type ArtPass = Pick<TrailPass, 'art'>;
type LookPass = Pick<TrailPass, 'art' | 'record'>;
type LooksPass = Pick<TrailPass, 'art' | 'record' | 'cosmetics' | 'style'>;

/** Does the pass own this version of a hiker's card? */
export const ownsFoil = (pass: ArtPass, hikerId: string, foil: Foil): boolean =>
  (pass.art.owned[hikerId] ?? []).includes(foil);

/**
 * The version a pass shows for a hiker: an owned golden or prismatic card,
 * or null for Standard. A picked version the pass doesn't own isn't shown.
 */
export function shownFoil(pass: ArtPass, hikerId: string): Foil | null {
  const foil = pass.art.shown[hikerId];
  return foil && ownsFoil(pass, hikerId, foil) ? foil : null;
}

/** A version's look on this pass, owned or not (the shop shows all three). */
export function foilLook(pass: LookPass, hikerId: string, foil: Foil): CardLook {
  const bought = pass.art.bought[hikerId]?.[foil];
  return { foil, tier: bestTierOf(pass, hikerId), ...(bought ? { bought } : {}) };
}

/** The look a pass shows for a hiker's card, or null for Standard. */
export function shownLook(pass: LookPass, hikerId: string): CardLook | null {
  const foil = shownFoil(pass, hikerId);
  return foil ? foilLook(pass, hikerId, foil) : null;
}

/** What the cards read from the picked pass. */
export interface HikerLooks {
  /** The look the pass shows for a hiker (null: Standard). */
  card(hikerId: string): CardLook | null;
  /** A version's look on the pass, owned or not. */
  foil(hikerId: string, foil: Foil): CardLook;
  /** The hats a hiker has on (null: none, and always none on a variant). */
  hats(hikerId: string): HatsWorn | null;
}

export const looksOf = (pass: LooksPass): HikerLooks => ({
  card: (id) => shownLook(pass, id),
  foil: (id, foil) => foilLook(pass, id, foil),
  hats: (id) => hatsOn(pass, id),
});

/** The picked pass's looks; none outside a pass (tests, the mock-up pages). */
export const HikerLooksContext = createContext<HikerLooks | null>(null);

export const useHikerLooks = (): HikerLooks | null => useContext(HikerLooksContext);
