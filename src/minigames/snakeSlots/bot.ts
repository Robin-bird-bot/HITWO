/** Snake Slots' demo bot: spins, and cashes out once the tray looks good (or it's out of things to bet). */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { canSpin, type SnakeSlotsState } from './logic';

export function snakeSlotsBot(
  s: SnakeSlotsState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): 'spin' | 'cash' | null {
  if (s.over || !playing(s.turns) || s.spinning) return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  mem.next = time + 0.9 + nextFloat(rng) * 0.6;
  if (s.spins > 0 && (!canSpin(s) || (s.tray.length >= 2 && nextFloat(rng) < 0.5))) return 'cash';
  return canSpin(s) ? 'spin' : 'cash';
}
