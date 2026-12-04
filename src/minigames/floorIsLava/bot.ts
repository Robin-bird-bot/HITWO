/**
 * Floor Is Lava's demo bot: it picks the nearest ledge above that it can
 * reach, runs under its near end, and jumps; in the air it steers onto it.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { ledgeThere, ledgeX, type FloorIsLavaState } from './logic';

const FL = BALANCE.minigames.floorIsLava;
export type LavaAction = { dir: number } | 'jump';

export function floorIsLavaBot(
  s: FloorIsLavaState,
  mem: Record<string, unknown>,
  rng: RngState,
): LavaAction | null {
  if (s.over || !playing(s.turns) || s.stage !== 'climb') return null;
  // The target: the lowest ledge clearly above the feet, within a jump. In
  // the air it keeps the one it jumped for.
  const reachUp = (FL.jumpV * FL.jumpV) / (2 * FL.gravity) - 6;
  let target = -1;
  if (s.on < 0 && typeof mem.target === 'number' && ledgeThere(s, mem.target)) target = mem.target;
  else
    for (let k = 0; k < s.ledges.length; k++) {
      const l = s.ledges[k]!;
      if (!ledgeThere(s, k) || l.y >= s.y - 4 || s.y - l.y > reachUp) continue;
      if (target < 0 || l.y > s.ledges[target]!.y) target = k;
    }
  if (s.on >= 0) mem.target = target;
  if (target < 0) return s.dir !== 0 ? { dir: 0 } : null;
  const l = s.ledges[target]!;
  const lx = ledgeX(l, s.turnTime);
  const aim = Math.max(lx + 6, Math.min(lx + l.w - 6, s.x));
  const dx = aim - s.x;
  const dir = Math.abs(dx) < 3 ? 0 : Math.sign(dx);
  if (s.on >= 0) {
    // Near the edge of this ledge: jump now, or it walks off.
    const here = s.ledges[s.on]!;
    const hx = ledgeX(here, s.turnTime);
    const edge = dir > 0 ? hx + here.w - s.x : dir < 0 ? s.x - hx : 99;
    if (Math.abs(dx) < 46 || edge < 5) {
      if (mem.wait === undefined)
        mem.wait = s.turnTime + (edge < 12 ? 0 : 0.05 + nextFloat(rng) * 0.12);
      if (s.turnTime >= (mem.wait as number)) {
        mem.wait = undefined;
        return 'jump';
      }
    }
  }
  return dir !== s.dir ? { dir } : null;
}
