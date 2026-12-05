/** Gone Fishin’s demo bot: casts, waits for the real bite (fooled by a nibble now and then), and reels toward the green. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { nibbling, type GoneFishinState } from './logic';

export function goneFishinBot(
  s: GoneFishinState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): 'press' | 'release' | null {
  if (s.over || !playing(s.turns)) return null;
  switch (s.stage) {
    case 'aim':
      if (!s.holding) return time > ((mem.next as number | undefined) ?? 0) ? 'press' : null;
      return s.time - s.heldAt > 0.5 + nextFloat(rng) * 0.3 ? 'release' : null;
    case 'wait':
      if (nibbling(s) && mem.fooled === undefined) mem.fooled = nextFloat(rng) < 0.15;
      if (!nibbling(s)) mem.fooled = undefined;
      return mem.fooled === true ? 'press' : null;
    case 'bite':
      return s.stageTime > 0.15 + nextFloat(rng) * 0.05 ? 'press' : null;
    case 'reel': {
      const want = s.zone + (nextFloat(rng) - 0.5) * s.zoneSize * 0.4;
      if (s.marker < want && !s.holding) return 'press';
      if (s.marker > want && s.holding) return 'release';
      return null;
    }
    default:
      mem.next = time + 0.6;
      return s.holding ? 'release' : null;
  }
}
