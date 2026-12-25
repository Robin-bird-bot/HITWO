/**
 * Floor Is Lava's demo bot: it picks the nearest ledge above that it can
 * reach, runs under its near end, and jumps; in the air it steers onto it.
 * Before a spiked ledge it waits under it until the spikes will be in when
 * it lands. It doesn't look out for rocks.
 *
 * From Tier II (52, section 6) it throws at the nearest bat, ember or crow
 * in range whenever it can, aiming where the foe will be when the rock gets
 * there.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import {
  canThrow,
  foeVelocity,
  handOf,
  ledgeThere,
  ledgeX,
  spikesOut,
  throwToward,
  viewOf,
  type FloorIsLavaState,
  type LavaAction,
} from './logic';

const FL = BALANCE.minigames.floorIsLava;

/** Where to throw now: at the nearest foe in range, led by its speed; or nowhere. */
export function aimAt(s: FloorIsLavaState): { x: number; y: number } | null {
  const hand = handOf(s);
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const f of s.foes) {
    const d = Math.hypot(f.x - hand.x, f.y - hand.y);
    if (d > FL.throwing.range || d >= bestD) continue;
    const v = foeVelocity(s, f);
    const sec = throwToward(s, f).sec;
    best = { x: f.x + v.vx * sec, y: f.y + v.vy * sec };
    bestD = d;
  }
  return best;
}

export function floorIsLavaBot(
  s: FloorIsLavaState,
  mem: Record<string, unknown>,
  rng: RngState,
): LavaAction | null {
  if (s.over || !playing(s.turns) || s.stage !== 'climb') return null;
  // A foe in range: throw at it.
  if (canThrow(s)) {
    const aim = aimAt(s);
    if (aim) return { throw: aim };
  }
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
    // Standing on spikes about to pop: hop over them.
    if (here.spikes && spikesOut(here, s.turnTime + 0.06)) {
      mem.wait = undefined;
      return 'jump';
    }
    const hx = ledgeX(here, s.turnTime);
    const edge = dir > 0 ? hx + here.w - s.x : dir < 0 ? s.x - hx : 99;
    if (Math.abs(dx) < 46 || edge < 5) {
      // A spiked ledge: only when its spikes will be in as it lands, and stay in a moment.
      const t = s.turnTime;
      const dy = Math.max(0, s.y - l.y);
      const land =
        (FL.jumpV + Math.sqrt(Math.max(0, FL.jumpV * FL.jumpV - 2 * FL.gravity * dy))) / FL.gravity;
      const bad = (a: number) => spikesOut(l, t + land + a);
      // It can't wait on a crumbling ledge, or on spikes about to pop.
      const canWait = !here.crumbles && !(here.spikes && spikesOut(here, t + 0.1));
      if (canWait && l.spikes && [-0.05, 0.1, 0.25, 0.4].some(bad)) {
        const wait = edge < 8 ? 0 : dir;
        return wait !== s.dir ? { dir: wait } : null;
      }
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

/** Online, for a player who's gone: the same, starting afresh with each of their hikers. */
export function floorIsLavaSeatBot(
  s: FloorIsLavaState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
): LavaAction | null {
  const at = s.climbers?.[seat]?.turns.at;
  if (at === undefined) return null;
  if (mem.at !== at) {
    delete mem.target;
    delete mem.wait;
    mem.at = at;
  }
  return floorIsLavaBot(viewOf(s, seat), mem, rng);
}
