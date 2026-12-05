/** Citro Tub's demo bot: looks over the tub a moment, picks a bottle, and now and then buys another. */
import { int, nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { canBuy, type CitroTubState } from './logic';

export type CitroTubMove = { pick: number } | 'another' | 'done';

export function citroTubBot(
  s: CitroTubState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): CitroTubMove | null {
  if (s.over || !playing(s.turns)) return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  if (s.stage === 'pick') {
    const left = s.bottles.flatMap((b, k) => (b.picked ? [] : [k]));
    if (!left.length) return null;
    mem.next = time + 0.8 + nextFloat(rng) * 0.6;
    return { pick: left[int(rng, 0, left.length - 1)]! };
  }
  if (s.stage === 'decide' && canBuy(s)) {
    mem.next = time + 0.7;
    return nextFloat(rng) < 0.4 ? 'another' : 'done';
  }
  return null;
}
