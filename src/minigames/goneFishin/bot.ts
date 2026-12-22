/**
 * Citro Tub's demo bot (77-new-hikers-citro-tub-and-sounds.md, section 6.3):
 * it fishes for a chest [25]% of the time, and otherwise for the deepest
 * bottle it can reach before anything shallower gets on its line. It slides
 * the hook there and drops it, then reels toward the green.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { HOOK_REACH, HOOK_X, reelWaiting, type Bottle, type GoneFishinState } from './logic';

const GF = BALANCE.minigames.goneFishin;

export type GoneFishinMove = { aim: number } | 'press' | 'release';

/** How long a hook dropped now takes to reach a lane. */
const sinkTime = (lane: number) => (GF.lanes[lane]! - GF.hookTop) / GF.dropSpeed;

/** Where a bottle will be when a hook dropped now reaches its lane. */
const meetX = (b: Bottle) => b.x + b.speed * sinkTime(b.lane);

/** Whether a hook dropped now at x meets a bottle in a shallower lane first. */
function blocked(s: GoneFishinState, x: number, lane: number): boolean {
  return s.bottles.some((b) => b.lane < lane && Math.abs(meetX(b) - x) <= HOOK_REACH + 2);
}

/**
 * Where to drop for the deepest bottle the hook can reach: the deepest lane
 * with one, the nearest of those to the hook.
 */
export function deepestDrop(s: GoneFishinState): number | undefined {
  for (let lane = GF.lanes.length - 1; lane >= 0; lane--) {
    const meets = s.bottles
      .filter((b) => b.lane === lane)
      .map(meetX)
      .filter((x) => x >= HOOK_X.min && x <= HOOK_X.max && !blocked(s, x, lane));
    if (meets.length) return meets.sort((a, b) => Math.abs(a - s.hookX) - Math.abs(b - s.hookX))[0];
  }
  return undefined;
}

export function goneFishinBot(
  s: GoneFishinState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): GoneFishinMove | null {
  if (s.over || !playing(s.turns)) return null;
  switch (s.stage) {
    case 'aim': {
      if (s.holding) return 'release';
      if (time < ((mem.next as number | undefined) ?? 0)) return null;
      if (mem.want === undefined) {
        const chest = s.chests.find((c) => !c.taken);
        mem.want = chest && nextFloat(rng) < GF.botChest ? { chest: chest.x } : { bottle: true };
      }
      const want = mem.want as { chest?: number; bottle?: true };
      const x = want.chest ?? deepestDrop(s);
      if (x === undefined) return null;
      if (Math.abs(x - s.hookX) > 2) return { aim: x };
      mem.want = undefined;
      mem.next = time + 0.4 + nextFloat(rng) * 0.4;
      return 'press';
    }
    case 'drop':
      return s.holding ? 'release' : null;
    case 'reel': {
      if (reelWaiting(s)) return s.holding ? 'release' : null;
      const want = s.zone + (nextFloat(rng) - 0.5) * s.zoneSize * 0.4;
      if (s.marker < want && !s.holding) return 'press';
      if (s.marker > want && s.holding) return 'release';
      return null;
    }
    default:
      return s.holding ? 'release' : null;
  }
}
