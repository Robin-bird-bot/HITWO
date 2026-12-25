/** Hailstorm's demo bot: aims ahead of the nearest stone and throws once it's lined up. */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { standing, throwerOf, type HailstormAct, type HailstormState } from './logic';

const HS = BALANCE.minigames.hailstorm;

export type HailAction = { aim: number } | 'throw';

export function hailstormBot(s: HailstormState, seat = 0): HailAction | null {
  const me = throwerOf(s, seat);
  if (!me || !standing(me) || s.over || !playing(s.turns) || s.done) return null;
  const st = [...s.stones].sort(
    (a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y),
  )[0];
  if (!st) return null;
  const t = Math.hypot(st.x - me.x, st.y - me.y) / HS.ballSpeed;
  const want = (Math.atan2(st.y + st.vy * t - me.y, st.x + st.vx * t - me.x) * 180) / Math.PI;
  const off = Math.abs(((want - me.aim + 540) % 360) - 180);
  if (off > 4) return { aim: want };
  return s.time - me.lastThrow >= HS.coolSec ? 'throw' : null;
}

/** Online: the same, for a player who's gone. */
export function hailstormSeatBot(s: HailstormState, seat: number): HailstormAct | null {
  const a = hailstormBot(s, seat);
  return a === 'throw' ? { aim: throwerOf(s, seat)!.aim, throw: true } : a;
}
