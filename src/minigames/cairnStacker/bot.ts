/** Cairn Stacker's demo bot: drops when the row lines up (a step late now and then); keeps going while the row is wide. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import type { CairnStackerState } from './logic';

export type CairnAction = 'drop' | 'take' | 'keep';

export function cairnStackerBot(
  s: CairnStackerState,
  mem: Record<string, unknown>,
  rng: RngState,
): CairnAction | null {
  if (s.over || !playing(s.turns)) return null;
  if (s.phase === 'offer') {
    if (s.phaseTime < 0.6) return null;
    const top = s.rows[s.rows.length - 1]!;
    return top.width >= 3 && s.potSize === 'small' ? 'keep' : 'take';
  }
  if (s.phase !== 'slide') return null;
  const below = s.rows[s.rows.length - 1];
  const key = `${s.turns.at}-${s.rows.length}`;
  if (mem.row !== key) {
    mem.row = key;
    mem.off = nextFloat(rng) < 0.12 ? (nextFloat(rng) < 0.5 ? -1 : 1) : 0;
  }
  const want = (below?.left ?? s.moving.x) + (mem.off as number);
  return s.moving.x === want ? 'drop' : null;
}
