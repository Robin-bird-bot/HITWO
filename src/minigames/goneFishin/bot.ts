/**
 * Gone Fishin’s demo bot: picks something to fish for (a chest now and then,
 * or a floater it can meet on the way down), slides the hook there and
 * drops it, then reels toward the green.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { HOOK_X, reelWaiting, type GoneFishinState } from './logic';

const GF = BALANCE.minigames.goneFishin;

export type GoneFishinMove = { aim: number } | 'press' | 'release';

/** Where a floater will be when a hook dropped now reaches its lane. */
const meetX = (x: number, speed: number, laneY: number) =>
  x + speed * ((laneY - GF.hookTop) / GF.dropSpeed);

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
        if (chest && nextFloat(rng) < 0.35) mem.want = { chest: chest.x };
        else mem.want = { lane: Math.floor(nextFloat(rng) * GF.lanes.length) };
      }
      const want = mem.want as { chest?: number; lane?: number };
      let x: number | undefined = want.chest;
      if (want.lane !== undefined) {
        const y = GF.lanes[want.lane]!;
        // The floater in that lane it would meet nearest to where the hook is.
        const meets = s.floaters
          .filter((f) => f.lane === want.lane)
          .map((f) => meetX(f.x, f.speed, y))
          .filter((m) => m >= HOOK_X.min && m <= HOOK_X.max);
        x = meets.sort((a, b) => Math.abs(a - s.hookX) - Math.abs(b - s.hookX))[0];
      }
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
