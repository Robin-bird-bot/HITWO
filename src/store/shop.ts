/**
 * Buying in the Trading Post (55-medium-fixes-caps-and-the-shop.md, section
 * 10.4): prices in golden or prismatic caps (some things sell for either),
 * how many more a pass needs, and spending. Pure: the pass store spends and
 * hands over what was bought in one change, so nothing is ever paid for and
 * not got.
 */
import type { CapsAmount } from './goldenCaps';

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
