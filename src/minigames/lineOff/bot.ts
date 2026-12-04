/** Line-Off's demo bot: steers the party along the shortest way to food, looking now and then. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { partyBotDir, type Dir, type LineOffState } from './logic';

export function lineOffBot(
  s: LineOffState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): Dir | null {
  if (s.over) return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  mem.next = time + 0.08 + nextFloat(rng) * 0.08;
  const d = partyBotDir(s);
  return d && d !== (s.party.queue.at(-1) ?? s.party.dir) ? d : null;
}
