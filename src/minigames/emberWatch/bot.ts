/** Ember Watch's demo bot: throws ahead of the lowest ember, a little off now and then. */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import type { EmberWatchState } from './logic';

const EW = BALANCE.minigames.emberWatch;

export function emberWatchBot(
  s: EmberWatchState,
  _mem: Record<string, unknown>,
  rng: RngState,
): { x: number; y: number } | null {
  if (s.over || !playing(s.turns) || s.waveOver || s.time - s.lastThrow < EW.coolSec) return null;
  return aimed(s, 0, rng);
}

/** Online, for a player who's gone: the same, each at the next ember up, so two don't throw at one. */
export function emberWatchSeatBot(
  s: EmberWatchState,
  seat: number,
  rng: RngState,
): { x: number; y: number } | null {
  const last = s.camp?.threw[seat];
  if (last === undefined || s.over || !playing(s.turns) || s.waveOver) return null;
  if (s.time - last < EW.coolSec) return null;
  return aimed(s, Object.keys(s.camp!.threw).map(Number).indexOf(seat), rng);
}

/** Ahead of the lowest ember nobody's water will reach, or the `nth` lowest. */
function aimed(s: EmberWatchState, nth: number, rng: RngState): { x: number; y: number } | null {
  // Skip embers a live splash will already catch.
  const free = s.embers.filter(
    (e) => !s.splashes.some((sp) => Math.hypot(sp.x - e.x, sp.y - e.y) < s.splash + 6),
  );
  const e = free.sort((a, b) => b.y - a.y)[Math.min(nth, free.length - 1)];
  if (!e) return null;
  const lead = EW.throwSec + 0.08;
  return {
    x: e.x + e.vx * lead + (nextFloat(rng) - 0.5) * 8,
    y: e.y + e.vy * lead + (nextFloat(rng) - 0.5) * 8,
  };
}
