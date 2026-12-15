/**
 * Scavenging's full-screen sheet on the phone stage (70-phone-hike.md,
 * section 9.1): how big the cards are, and whether their row scrolls.
 */
import { BALANCE } from '../../config/balance';

/** A ScavCard's room across: the card and 10 px each side (ScavCard's wrap). */
const WRAP = 20;

/**
 * The cards at [150], [12] apart, centred across the stage. Too many to fit
 * at that size (5 or 6) shrink to fit the stage's width less its edges,
 * down to [104]; past that they stay at [104] and the row scrolls sideways.
 */
export function phoneCardRow(count: number, stageWidth: number): { size: number; scroll: boolean } {
  const S = BALANCE.phone.hike.scavenge;
  if (count <= 0) return { size: S.card, scroll: false };
  const room = stageWidth - 2 * BALANCE.phone.layout.edgePx;
  const fit = Math.floor((room - S.gap * (count - 1)) / count - WRAP);
  if (fit < S.minCard) return { size: S.minCard, scroll: true };
  return { size: Math.min(S.card, fit), scroll: false };
}
