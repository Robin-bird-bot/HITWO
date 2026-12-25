/**
 * Supply Line's bot (89-co-op-games.md, sections 2 and 6): it plays for a
 * player who's gone, and for everyone in the pop-up's demo.
 *
 * It tries a few ways to fly the next moments (nearer one wall or the other,
 * faster or slower) by the game's own rules, takes the one that gets
 * furthest without a bump, and holds its own directions for it. Every place
 * works out the same plan, so they fly it together.
 */
import { BALANCE } from '../../../config/balance';
import type { CoopBot, CoopMemory } from '../frame';
import type { Way } from '../walk';
import { spotAlong } from './course';
import { act, step, waysFor, type SupplyAct, type SupplyState } from './logic';

const SL = BALANCE.coopGames.supplyLine;

interface Plan {
  /** How far off the middle (−1 to 1 of the room there is), and how fast (of the top speed). */
  out: number;
  speed: number;
}
const OUTS = [0, -0.55, 0.55, -0.95, 0.95];
const SPEEDS = [0.95, 0.6, 0.3, 0];
const PLANS: readonly Plan[] = OUTS.flatMap((out) => SPEEDS.map((speed) => ({ out, speed })));

/** What to hold for this plan, right now: on along the course, and across to its side of it. */
function steer(s: SupplyState, p: Plan): Way[] {
  const { legs, total } = s.course;
  const mid = spotAlong(legs, s.at);
  const on = spotAlong(legs, Math.min(total, s.at + 16 + 14 * p.speed));
  const [ax, ay] = [on.x - mid.x, on.y - mid.y];
  const far = Math.sqrt(ax * ax + ay * ay) || 1;
  const [fx, fy] = [ax / far, ay / far];
  const room = legs[on.leg]!.r - SL.half - 5;
  // How far across it is now, and should be (left of the way it's going).
  const out = (s.x - mid.x) * fy - (s.y - mid.y) * fx;
  const across = Math.max(-45, Math.min(45, (p.out * room - out) * 4));
  const v = p.speed * SL.speed;
  const wx = fx * v + fy * across - s.vx;
  const wy = fy * v - fx * across - s.vy;
  const slack = 7;
  const ways: Way[] = [];
  if (wx > slack) ways.push(1);
  if (wx < -slack) ways.push(3);
  if (wy > slack) ways.push(2);
  if (wy < -slack) ways.push(0);
  return ways;
}

/** Everyone holding what the plan needs. */
const flown = (s: SupplyState, p: Plan): SupplyState => {
  const ways = steer(s, p);
  let now = s;
  for (let i = 0; i < s.held.length; i++) now = act(now, { k: 'hold', ways }, i);
  return now;
};

const DT = 1 / 20;
/** How a plan turns out: how far it gets, much less for a bump. A slow one goes on after a moment, so waiting (or stepping aside) is worth what it opens up. */
function worth(s: SupplyState, p: Plan): number {
  let now = s;
  let leaning = 0;
  for (let t = 0; t < SL.bot.aheadSec; t += DT) {
    const slow = t > 0.7 && p.speed < 0.6;
    now = step(flown(now, slow ? { ...p, speed: 0.6 } : p), DT);
    if (now.touched === now.time) leaning++;
    if (now.end) break;
  }
  const clocks = now.taken.filter(Boolean).length - s.taken.filter(Boolean).length;
  return (
    now.at -
    s.at -
    (now.hits - s.hits) * 120 -
    leaning * 6 +
    clocks * 25 +
    (now.end === 'camp' ? 100 : 0)
  );
}

/** The best plan now. Everyone's bot looks at the same moments, so it's worked out once. */
const known = new WeakMap<SupplyState, Plan>();
export function bestPlan(s: SupplyState): Plan {
  const old = known.get(s);
  if (old) return old;
  let best = PLANS[0]!;
  let most = -Infinity;
  for (const p of PLANS) {
    const w = worth(s, p) - Math.abs(p.out) * 2;
    if (w > most) [best, most] = [p, w];
  }
  known.set(s, best);
  return best;
}

interface SupplyMemory extends CoopMemory {
  look?: number;
  plan?: Plan;
}

export const supplyBot: CoopBot<SupplyState, SupplyAct> = (s, place, memory, _rng, time) => {
  if (s.end || s.back) return null;
  const mem = memory as SupplyMemory;
  const look = Math.floor(time / SL.bot.lookSec);
  if (mem.look === look && mem.plan) return null;
  mem.look = look;
  mem.plan = bestPlan(s);
  const mine = waysFor(s.held.length, place);
  const ways = steer(s, mem.plan).filter((w) => mine.includes(w));
  return ways.join() === s.held[place]?.join() ? null : { k: 'hold', ways };
};
