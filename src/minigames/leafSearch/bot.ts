/**
 * Leaf Search's demo bot: it picks a hiker's thing still hidden, presses on
 * the leaf (stone) on top of a spot of it, drags it a moment to somewhere
 * clear of the hidden things, lets go, and waits a beat. Now and then it
 * digs a pile that hides nothing, like a person.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  drag,
  grab,
  middleOf,
  pieceAt,
  release,
  samplesOf,
  tick,
  type LeafSearchState,
} from './logic';

const LS = BALANCE.minigames.leafSearch;
const B = LS.bot;

export type LeafSearchMove = { kind: 'grab' | 'move' | 'drop'; x: number; y: number };

interface Plan {
  at: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** Somewhere on the board clear of every thing still hidden. */
function clearSpot(s: LeafSearchState, rng: RngState): { x: number; y: number } {
  const f = LS.field;
  const hidden = s.things.filter((t) => t.foundAt === null).map((t) => middleOf(s, t));
  let best = { x: f.left, y: f.top };
  let bestGap = -1;
  for (let k = 0; k < 24; k++) {
    const p = {
      x: f.left + nextFloat(rng) * (f.right - f.left),
      y: f.top + nextFloat(rng) * (f.bottom - f.top),
    };
    const gap = Math.min(Infinity, ...hidden.map((m) => Math.hypot(p.x - m.x, p.y - m.y)));
    if (gap >= B.clear) return p;
    if (gap > bestGap) {
      best = p;
      bestGap = gap;
    }
  }
  return best;
}

/** Where to press next: a covered spot of a hiker's thing still hidden (or, now and then, any leaf). */
function nextPress(s: LeafSearchState, rng: RngState): { x: number; y: number } | null {
  if (nextFloat(rng) < B.missShare && s.cover.length > 0) {
    const c = pick(rng, s.cover);
    const p = { x: c.x + c.w / 2, y: c.y + c.h / 2 };
    if (pieceAt(s, p.x, p.y)) return p;
  }
  const hidden = s.things.filter((t) => t.owner !== null && t.foundAt === null);
  if (hidden.length === 0) return null;
  const t = hidden[0]!;
  const under = samplesOf(s, t).filter((p) => pieceAt(s, p.x, p.y));
  return under.length ? pick(rng, under) : null;
}

export function leafSearchBot(
  s: LeafSearchState,
  mem: Record<string, unknown>,
  rng: RngState,
): LeafSearchMove | null {
  if (s.over) return null;
  const plan = mem.plan as Plan | undefined;
  if (plan) {
    const k = (s.time - plan.at) / B.dragSec;
    if (k >= 1 || !s.held) {
      mem.plan = undefined;
      mem.next = s.time + B.waitSec;
      return { kind: 'drop', ...plan.to };
    }
    return {
      kind: 'move',
      x: plan.from.x + (plan.to.x - plan.from.x) * k,
      y: plan.from.y + (plan.to.y - plan.from.y) * k,
    };
  }
  if (s.held) return { kind: 'drop', ...s.held.from };
  if (s.time < ((mem.next as number | undefined) ?? 0)) return null;
  const from = nextPress(s, rng);
  if (!from) return null;
  mem.plan = { at: s.time, from, to: clearSpot(s, rng) } satisfies Plan;
  return { kind: 'grab', ...from };
}

/** A move, as the screen does it: press, move, or move and let go. */
export function applyMove(s: LeafSearchState, m: LeafSearchMove): LeafSearchState {
  if (m.kind === 'grab') return grab(s, m.x, m.y);
  if (m.kind === 'move') return drag(s, m.x, m.y);
  return release(drag(s, m.x, m.y), m.x, m.y);
}

/**
 * The game after the bot has played it for `sec` seconds (the still's
 * frame); `holding`: then on until it has a piece in hand (a second at most).
 */
export function playFor(
  s0: LeafSearchState,
  sec: number,
  seed: number,
  holding = false,
): LeafSearchState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  const dt = 1 / 60;
  const more = () => holding && (!s.held || s.held.moved < 8) && s.time < sec + 1;
  while ((s.time < sec || more()) && !s.over) {
    s = tick(s, dt);
    const m = leafSearchBot(s, mem, rng);
    if (m) s = applyMove(s, m);
  }
  return s;
}
