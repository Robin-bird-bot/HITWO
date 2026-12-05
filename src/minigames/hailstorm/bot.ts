/** Hailstorm's demo bot: aims ahead of the nearest stone and throws once it's lined up. */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { HERO, type HailstormState } from './logic';

const HS = BALANCE.minigames.hailstorm;

export type HailAction = { aim: number } | 'throw';

export function hailstormBot(s: HailstormState): HailAction | null {
  if (s.over || !playing(s.turns) || s.done) return null;
  const st = [...s.stones].sort(
    (a, b) => Math.hypot(a.x - HERO.x, a.y - HERO.y) - Math.hypot(b.x - HERO.x, b.y - HERO.y),
  )[0];
  if (!st) return null;
  const t = Math.hypot(st.x - HERO.x, st.y - HERO.y) / HS.ballSpeed;
  const want = (Math.atan2(st.y + st.vy * t - HERO.y, st.x + st.vx * t - HERO.x) * 180) / Math.PI;
  const off = Math.abs(((want - s.aim + 540) % 360) - 180);
  if (off > 4) return { aim: want };
  return s.time - s.lastThrow >= HS.coolSec ? 'throw' : null;
}
