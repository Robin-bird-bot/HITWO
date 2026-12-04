/** Rock Skipping's demo bot: presses the shown key partway through the ring, wrong now and then. */
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import type { RockSkippingState } from './logic';

export function rockSkippingBot(
  s: RockSkippingState,
  mem: Record<string, unknown>,
  rng: RngState,
): string | null {
  if (s.over || !playing(s.turns) || s.stage !== 'ring') return null;
  const ring = `${s.turns.at}-${s.skips}`;
  if (mem.ring !== ring) {
    mem.ring = ring;
    mem.at = 0.35 + nextFloat(rng) * 0.45;
    mem.wrong = nextFloat(rng) < 0.08;
  }
  if (s.stageTime < s.ringSec * (mem.at as number)) return null;
  return mem.wrong
    ? pick(
        rng,
        s.keys.filter((k) => k !== s.key),
      )
    : s.key;
}
