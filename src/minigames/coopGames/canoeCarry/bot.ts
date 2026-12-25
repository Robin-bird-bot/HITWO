/**
 * Canoe Carry's bot (89-co-op-games.md, sections 2 and 10): it plays for a
 * player who's gone, and for everyone in the pop-up's demo. The front keeps
 * to the way through, the back keeps the canoe on it, and both wait for a
 * rock to roll by. The middle one stays by the canoe's middle.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import type { Spot, Way } from '../walk';
import { nearest, wayAt, type Course } from './course';
import {
  isFront,
  isMiddle,
  middleOf,
  onLog,
  rolling,
  type CanoeAct,
  type CanoeState,
} from './logic';

const CC = BALANCE.coopGames.canoeCarry;

/** How far along the way it's nearest to, near where it was. */
function farAt(course: Course, p: Spot): number {
  let far = 0;
  let best = { far: Infinity, at: 0 };
  for (let i = 1; i < course.way.length; i++) {
    const [a, b] = [course.way[i - 1]!, course.way[i]!];
    const n = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
    const near = nearest(a, b, p);
    if (near.far < best.far - 1e-6) best = { far: near.far, at: far + near.t * n };
    far += n;
  }
  return best.at;
}

/** The ways that go nearest to there, or none when they're there. */
export function toward(from: Spot, to: Spot, close = 1): Way[] {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
  if (Math.max(ax, ay) < close) return [];
  const ways: Way[] = [];
  if (ax > ay * 0.41) ways.push(dx > 0 ? 1 : 3);
  if (ay > ax * 0.41) ways.push(dy > 0 ? 2 : 0);
  return ways;
}

/** Is it still short of a gully with a rock on its way? */
function waits(s: CanoeState): boolean {
  const top = Math.min(s.front.y, s.back.y);
  const g = s.course.gullies.find((o) => {
    const edge = o.y + CC.rolling.r + CC.half + 3;
    return top >= edge - 3 && top < edge + 12;
  });
  if (!g) return false;
  const sec = (CC.long + 40) / CC.speed + 0.3;
  for (let t = 0; t <= sec; t += 0.1) {
    const up = t * CC.speed;
    for (const k of rolling(g, s.tier, s.time + t)) {
      const x = s.front.x;
      const at = { x: k.x, y: g.y };
      const near = nearest({ x: s.back.x, y: s.back.y - up }, { x, y: s.front.y - up }, at).far;
      if (near < CC.rolling.r + CC.half + 12) return true;
    }
  }
  return false;
}

export const canoeBot: CoopBot<CanoeState, CanoeAct> = (s, place, memory, rng, time) => {
  const mem = memory as { next?: number; lift?: number };
  if (s.end) return null;
  // At a log: a moment to see it, then with the others.
  if (onLog(s) !== null) {
    if (mem.lift === undefined) mem.lift = time + 0.5 + nextFloat(rng) * 0.2;
    if (time >= mem.lift) {
      mem.lift = time + 0.7;
      return { k: 'lift' };
    }
    const other = s.pressed.some((t, i) => i !== place && t !== null && s.time - t < 0.35);
    if (other && mem.lift - time > 0.15 && s.time - (s.pressed[place] ?? -9) > 0.6)
      mem.lift = time + 0.12;
  } else delete mem.lift;
  if (time < (mem.next ?? 0)) return null;
  mem.next = time + 0.1;

  const hold = (ways: Way[]): CanoeAct | null =>
    ways.join() === s.held[place]!.join() ? null : { k: 'hold', ways };
  if (isMiddle(s.players, place)) return hold(toward(s.middle!, middleOf(s), 3));
  if (waits(s)) return hold([]);
  const { course } = s;
  const far = farAt(course, s.front);
  if (isFront(s.players, place)) return hold(toward(s.front, wayAt(course.way, far + 16)));
  return hold(toward(s.back, wayAt(course.way, far - CC.long + 16)));
};
