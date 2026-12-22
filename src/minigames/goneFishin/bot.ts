/**
 * Citro Tub's demo bot (77-new-hikers-citro-tub-and-sounds.md, section 6.3):
 * it fishes for a chest [25]% of the time, and otherwise for the deepest
 * bottle it can reach before anything shallower gets on its line. It slides
 * the hook there and drops it.
 *
 * Reeling (82-woods-monster-citro-tub-and-fixes.md, section 2) it holds when
 * the catch is above the zone's middle (allowing for where the zone is
 * heading) and lets go when it's below, but late, and now and then it holds
 * or lets go a while too long. It catches about [70]% at Tier III.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { HOOK_REACH, HOOK_X, reelWaiting, type Bottle, type GoneFishinState } from './logic';

const GF = BALANCE.minigames.goneFishin;

/** How late it acts on what it sees (seconds). */
const LATE = 0.18;
/** How far ahead (seconds) it judges the zone's movement. */
const LEAD = 0.35;
/** Now and then (this often each time it changes its mind) it's slow to: this long, from–to. */
const SLIP = { chance: 0.12, sec: [0.3, 0.9] } as const;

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
      // What it wants now, remembered, so it acts on what it saw a moment ago.
      const seen = (mem.seen as { at: number; want: boolean }[] | undefined) ?? [];
      seen.push({ at: time, want: s.iconY > s.zoneY + s.zoneH / 2 + s.zoneV * LEAD });
      while (seen.length > 1 && seen[1]!.at <= time - LATE) seen.shift();
      mem.seen = seen;
      if (time < ((mem.slowUntil as number | undefined) ?? 0)) return null;
      if (seen[0]!.want === s.holding) return null;
      if (nextFloat(rng) < SLIP.chance) {
        mem.slowUntil = time + SLIP.sec[0] + nextFloat(rng) * (SLIP.sec[1] - SLIP.sec[0]);
        return null;
      }
      return s.holding ? 'release' : 'press';
    }
    default:
      return s.holding ? 'release' : null;
  }
}
