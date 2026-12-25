/**
 * Trail Blocks' bot: online, it plays the board of someone who's gone
 * (88-minigames-online.md, section 1). It swings as the control comes good,
 * and about one swing in five is off.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { judge, type TrailBlocksAct, type TrailBlocksState } from './logic';

/** How good a swing it waits for (0 to 1), how often it's off, and how long it can put one off (s). */
const GOOD = 0.35;
const OFF = 0.2;
const OFF_SEC = [0.3, 1.2] as const;

export function trailBlocksBot(
  s: TrailBlocksState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): TrailBlocksAct | null {
  if (s.phase !== 'play') return null;
  // Each swing: a good one, or one at any old time.
  if (mem.swing !== s.swings) {
    mem.swing = s.swings;
    mem.offAt =
      nextFloat(rng) < OFF ? time + OFF_SEC[0] + nextFloat(rng) * (OFF_SEC[1] - OFF_SEC[0]) : null;
  }
  if (s.version === 'rockslide' && !s.holding) return { hold: true };
  const offAt = mem.offAt as number | null;
  const now = offAt === null ? judge(s).accuracy >= GOOD : time >= offAt;
  if (!now) return null;
  return s.version === 'rockslide' ? { hold: false } : { swing: true };
}
