/**
 * Rope Swing's demo bot (52, section 5): on the ledge or a rope, it starts
 * powering up after a short beat, then, as the bar climbs and falls, it
 * tries letting go in its head (the same steps the game takes) and lets go
 * when that jump reaches a rope further on or the far ledge. It hesitates
 * now and then. A jump that would grab a red top (57-minigame-changes.md,
 * section 3.2) counts as a fall, so it aims below the red.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { release, tick, type RopeSwingState } from './logic';

const RW = BALANCE.minigames.ropeSwing;

/** What the bot does: start holding, or let go. */
export type RopeSwingMove = 'down' | 'up';

/**
 * Where letting go now would end up: a rope (its index; grabbed anywhere below
 * the red), across, in the river (a red top slips too), or back on the ledge.
 */
export function tryJump(s: RopeSwingState): number | 'across' | 'fell' | 'back' {
  const held = s.chargeAt === null ? { ...s, chargeAt: s.time } : s;
  let t = release({ ...held, rng: [...s.rng] });
  for (let k = 0; k < 240; k++) {
    t = tick(t, 1 / 60);
    if (t.stage === 'hang' || t.stage === 'slide') return t.rope;
    if (t.stage === 'slip') return 'fell';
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
): RopeSwingMove | null {
  if (s.over || !playing(s.turns) || (s.stage !== 'ledge' && s.stage !== 'hang')) return null;
  if (s.chargeAt === null) {
    // A short beat on a new rope (a fraction of a sweep), then it starts powering up.
    return s.stageTime >= RW.sweepSec[s.tier] * 0.2 ? 'down' : null;
  }
  // Think every few frames.
  mem.n = ((mem.n as number | undefined) ?? 0) + 1;
  if ((mem.n as number) % 2 !== 0) return null;
  const goes = tryJump(s);
  const better = goes === 'across' || (typeof goes === 'number' && goes > s.rope);
  return better && nextFloat(rng) < 0.85 ? 'up' : null;
}
