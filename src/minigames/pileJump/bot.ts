/**
 * Pile Jump's demo bot: it aims a little off the target's middle, steers
 * round the next branch (outcrop) and any bird about to cross its line, and
 * eases off as it nears its aim, like a person feathering the keys.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { birdX, obstacleSpan, steer, tick, type PileJumpState } from './logic';

const PJ = BALANCE.minigames.pileJump;
const B = PJ.bot;

/** Where the bot wants to be now. */
function aimFor(s: PileJumpState, off: number): number {
  const c = s.course;
  const H = PJ.hiker;
  const lo = PJ.shaft.left + H.halfW;
  const hi = PJ.shaft.right - H.halfW;
  let want = c.targetX + off;
  const ahead = s.y + Math.max(s.vy, B.minSpeed) * B.lookahead;
  const room = H.halfW + B.clearance;
  // The branches coming up: keep to the way between their tips (the nearest first).
  let from = lo;
  let to = hi;
  for (const o of c.obstacles) {
    if (o.y + PJ.obstacle.half < s.y - H.h || o.y > ahead) continue;
    const span = obstacleSpan(o);
    const f = o.side === 'left' ? Math.max(from, span.to + room) : from;
    const t = o.side === 'right' ? Math.min(to, span.from - room) : to;
    if (f > t) break;
    from = f;
    to = t;
  }
  want = Math.max(from, Math.min(to, want));
  // A bird crossing their line on the way down: keep to the side with more room.
  const speed = Math.max(s.vy, B.minSpeed);
  for (const b of c.birds) {
    const dt = (b.y - (s.y - H.h / 2)) / speed;
    if (dt < 0 || dt > B.lookahead) continue;
    const bx = birdX(b, s.stageTime + dt);
    if (Math.abs(want - bx) >= room + PJ.bird.halfW) continue;
    const left = bx - room - PJ.bird.halfW;
    const right = bx + room + PJ.bird.halfW;
    want = left - lo > hi - right ? left : right;
  }
  return Math.max(lo, Math.min(hi, want));
}

/** A steer to hold (−1, 0, 1) when it changes, or null. */
export function pileJumpBot(
  s: PileJumpState,
  mem: Record<string, unknown>,
  rng: RngState,
): -1 | 0 | 1 | null {
  if (s.over || !playing(s.turns) || s.stage !== 'fall') return s.steer !== 0 ? 0 : null;
  const key = `${s.turns.at}`;
  if (mem.key !== key) {
    mem.key = key;
    mem.off = (nextFloat(rng) * 2 - 1) * B.aimOff * s.course.target;
  }
  if (s.y <= PJ.ledge.h) return null;
  const err = aimFor(s, mem.off as number) - s.x;
  const wantV =
    Math.abs(err) < B.deadband / 2
      ? 0
      : Math.max(-PJ.steer.max, Math.min(PJ.steer.max, err * B.kp));
  const d = wantV - s.vx;
  const dir = d > B.deadband ? 1 : d < -B.deadband ? -1 : 0;
  return dir === s.steer ? null : dir;
}

/** The game after the bot has played it for `sec` seconds (the still's frame). */
export function playFor(s0: PileJumpState, sec: number, seed: number): PileJumpState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  const dt = 1 / 60;
  while (s.time < sec && !s.over) {
    s = tick(s, dt);
    const m = pileJumpBot(s, mem, rng);
    if (m !== null) s = steer(s, m);
  }
  return s;
}
