/**
 * Rope Swing's demo bot: on the ledge or a rope, it tries the jump in its
 * head (the same steps the game takes) and goes when that jump reaches a
 * rope further on or the far ledge. It hesitates now and then.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { press, tick, type RopeSwingState } from './logic';

/** Where a jump now would end up: a rope (its index), across, or in the river. */
export function tryJump(s: RopeSwingState): number | 'across' | 'fell' | 'back' {
  let t = press({ ...s, rng: [...s.rng] });
  for (let k = 0; k < 240; k++) {
    t = tick(t, 1 / 60);
    if (t.stage === 'hang') return t.rope;
    if (t.stage === 'landed') return 'across';
    if (t.stage === 'fell') return 'fell';
    if (t.stage === 'ledge') return 'back';
  }
  return 'fell';
}

export function ropeSwingBot(
  s: RopeSwingState,
  mem: Record<string, unknown>,
  rng: RngState,
): true | null {
  if (s.over || !playing(s.turns) || (s.stage !== 'ledge' && s.stage !== 'hang')) return null;
  // Think every few frames.
  mem.n = ((mem.n as number | undefined) ?? 0) + 1;
  if ((mem.n as number) % 3 !== 0) return null;
  const goes = tryJump(s);
  const better = goes === 'across' || (typeof goes === 'number' && goes > s.rope);
  // On a frayed rope, any rope ahead will do; otherwise it waits a beat sometimes.
  return better && nextFloat(rng) < 0.85 ? true : null;
}
