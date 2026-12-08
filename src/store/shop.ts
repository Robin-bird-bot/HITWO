/**
 * Buying in the Trading Post (55-medium-fixes-caps-and-the-shop.md, section
 * 10.4): prices in golden or prismatic caps (some things sell for either),
 * how many more a pass needs, and spending. Pure: the pass store spends and
 * hands over what was bought in one change, so nothing is ever paid for and
 * not got.
 */
import type { CapsAmount } from './goldenCaps';
import type { Foil, PassArt } from './passes';

export type CapKind = 'gold' | 'prism';

/** A price: golden caps, prismatic caps, or either (the two-price things). */
export type Price = Partial<Record<CapKind, number>>;

/** One way to pay: so many of one kind of cap. */
export interface Cost {
  kind: CapKind;
  n: number;
}

const KINDS: readonly CapKind[] = ['gold', 'prism'];

/** The ways to pay a price, golden first. */
export const costsOf = (price: Price): Cost[] =>
  KINDS.flatMap((kind) => {
    const n = price[kind];
    return n !== undefined && Number.isFinite(n) && n > 0 ? [{ kind, n: Math.round(n) }] : [];
  });

/** How many more caps of its kind a cost needs: 0 when the pass has enough. */
export const shortBy = (caps: CapsAmount, cost: Cost): number =>
  Math.max(0, cost.n - caps[cost.kind]);

/** Can the pass pay this price at all (either way)? */
export const canPay = (caps: CapsAmount, price: Price): boolean =>
  costsOf(price).some((c) => shortBy(caps, c) === 0);

/** The pass with a cost paid; null when it hasn't enough (nothing is spent). */
export function spend<P extends { caps: CapsAmount }>(pass: P, cost: Cost): P | null {
  if (!(cost.n > 0) || !Number.isFinite(cost.n)) return null;
  if (shortBy(pass.caps, cost) > 0) return null;
  return { ...pass, caps: { ...pass.caps, [cost.kind]: pass.caps[cost.kind] - cost.n } };
}

// ------------------------------------------------------------ owning looks

/** The pass owns this look (a hat, flag, table skin, ring, device color or cover, by id). */
export const owns = (pass: { cosmetics: readonly string[] }, id: string): boolean =>
  pass.cosmetics.includes(id);

/** The pass with a look owned (once). */
export function ownLook<P extends { cosmetics: string[] }>(pass: P, id: string): P {
  return pass.cosmetics.includes(id) ? pass : { ...pass, cosmetics: [...pass.cosmetics, id] };
}

/** The pass owning a hiker's golden or prismatic card, bought `now` (the postmark's month). */
export function ownArt<P extends { art: PassArt }>(
  pass: P,
  hikerId: string,
  foil: Foil,
  now: string,
): P {
  const owned = pass.art.owned[hikerId] ?? [];
  if (owned.includes(foil)) return pass;
  return {
    ...pass,
    art: {
      ...pass.art,
      owned: { ...pass.art.owned, [hikerId]: [...owned, foil] },
      bought: { ...pass.art.bought, [hikerId]: { ...pass.art.bought[hikerId], [foil]: now } },
    },
  };
}

/** The version showing for a hiker: an owned foil, or Standard (null). An unowned one isn't shown. */
export function showArt<P extends { art: PassArt }>(
  pass: P,
  hikerId: string,
  foil: Foil | null,
): P {
  const shown = { ...pass.art.shown };
  if (foil === null) delete shown[hikerId];
  else if ((pass.art.owned[hikerId] ?? []).includes(foil)) shown[hikerId] = foil;
  else return pass;
  return { ...pass, art: { ...pass.art, shown } };
}
