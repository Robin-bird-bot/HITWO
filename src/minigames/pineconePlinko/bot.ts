/** Pinecone Plinko's demo bot: slides to a column, then drops. */
import { int, nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { CHUTE, type PlinkoState } from './logic';

export function plinkoBot(
  s: PlinkoState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): { aim: number } | 'drop' | null {
  if (s.over || !playing(s.turns) || s.falling) return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  if (mem.want === undefined) mem.want = int(rng, CHUTE.min, CHUTE.max);
  if (s.aim !== mem.want) {
    mem.next = time + 0.15;
    return { aim: s.aim + Math.sign((mem.want as number) - s.aim) };
  }
  mem.want = undefined;
  mem.next = time + 0.5 + nextFloat(rng) * 0.4;
  return 'drop';
}
