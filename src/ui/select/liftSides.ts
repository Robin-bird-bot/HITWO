/**
 * The lifted card's sides (44-phase-12g.md, section 1): which side a point on
 * the card is on, for the turning arrow and the click. The outer `share` of
 * either side counts, front or back, unless the point is on a trait tab, a
 * stamp on the back or the morale chip (they mark themselves `data-trait`,
 * `data-step` and `data-morale`). The middle is no side.
 */
export type TurnSide = 'left' | 'right';

/** What the sides leave alone: the card's own buttons. */
export const NOT_A_SIDE = '[data-trait], [data-step], [data-morale]';

/** The side at `x` (0 at the card's left edge, 1 at its right), or null. */
export function turnSideAt(
  target: Pick<Element, 'closest'> | null,
  x: number,
  share: number,
): TurnSide | null {
  if (target?.closest(NOT_A_SIDE)) return null;
  if (x < share) return 'left';
  if (x > 1 - share) return 'right';
  return null;
}
