/** Rocco's Shell Game's demo bot: it follows the prize bin, mostly right; it takes the pot or doubles now and then. */
import { int, nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { botRightChance, slotsAt, type ShellGameState } from './logic';

export type ShellAction = { pick: number } | 'take' | 'double';

export function shellGameBot(
  s: ShellGameState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): ShellAction | null {
  if (s.over || !playing(s.turns)) return null;
  if (s.stage !== 'pick' && s.stage !== 'choose') return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  mem.next = time + 0.8 + nextFloat(rng) * 0.5;
  if (s.stage === 'choose') return nextFloat(rng) < 0.35 ? 'double' : 'take';
  const right = slotsAt(s)[s.prizeBin]!;
  return { pick: nextFloat(rng) < botRightChance(s) ? right : int(rng, 0, s.bins - 1) };
}
