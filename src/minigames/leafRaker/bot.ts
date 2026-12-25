/**
 * Leaf Raker's demo bot. It picks a hiker's leaf (one whose hiker still
 * needs leaves on the tarp: the one whose stroke gathers the most of those
 * for the walk, now and then a worse one) and walks to just
 * behind it with the rake held out to the side, so it misses. Then it turns
 * the rake toward the tarp and walks the leaf (and whatever else it
 * gathers) onto it. By the lawn's edge, where there's no room behind a
 * leaf, it stands beyond it and pulls it instead. Once the leaf is well on
 * the tarp it steps back, far enough to turn the rake clear of the pile.
 * It walks the eight ways WASD gives, like a person, and points the rake
 * the way a person would: with the pointer that way from the screen's
 * middle.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  against,
  aimAt,
  CONTACT,
  headOf,
  needs,
  onTarp,
  tarpDepth,
  TARP_MIDDLE,
  tick,
  viewOf,
  walk,
  type Leaf,
  type LeafRakerAct,
  type LeafRakerState,
} from './logic';

const LR = BALANCE.minigames.leafRaker;
const B = LR.bot;

/** What the bot does: walk a way (−1, 0, 1 each), and point the rake. */
export interface RakeMove {
  walk?: readonly [number, number];
  aim?: { x: number; y: number };
}

export function applyMove(s: LeafRakerState, m: RakeMove): LeafRakerState {
  let out = s;
  if (m.walk) out = walk(out, m.walk[0], m.walk[1]);
  if (m.aim) out = aimAt(out, m.aim.x, m.aim.y);
  return out;
}

/** The nearest of WASD's eight ways to a direction (none when there's nowhere to go). */
export function eightWay(dx: number, dy: number): [number, number] {
  if (Math.hypot(dx, dy) < 1e-6) return [0, 0];
  const a = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI) / 4;
  return [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
}

const unit = (dx: number, dy: number) => {
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
};

/**
 * How to rake a leaf: push it from behind (`m` 1), or, where there's no room
 * behind it (by the lawn's edge), pull it from beyond (`m` −1). Where to
 * stand for it, and the way to the tarp (`u`).
 */
export function strokeFor(l: Pick<Leaf, 'x' | 'y'>, kind?: number) {
  const u = unit(TARP_MIDDLE.x - l.x, TARP_MIDDLE.y - l.y);
  const H = LR.hikerBox;
  const behind = LR.reach + CONTACT + B.gap;
  const px = l.x - u.x * behind;
  const py = l.y - u.y * behind;
  const m = kind ?? (px >= H.left && px <= H.right && py >= H.top && py <= H.bottom ? 1 : -1);
  const off = m > 0 ? -behind : LR.reach - CONTACT - B.gap;
  return {
    m,
    u,
    x: Math.max(H.left, Math.min(H.right, l.x + u.x * off)),
    y: Math.max(H.top, Math.min(H.bottom, l.y + u.y * off)),
  };
}

/** Leaves still to rake: off the tarp, and a hiker's who still needs leaves there. */
const loose = (s: LeafRakerState) =>
  s.leaves.filter((l) => !onTarp(l.x, l.y) && l.owner !== null && needs(s, l.owner));

/** The leaf to rake next: the most leaves that count gathered for the walk there and the stroke. */
function pickLeaf(s: LeafRakerState, rng: RngState, skip: readonly number[]): number | null {
  const left = loose(s);
  let best: number | null = null;
  let bestCost = Infinity;
  for (const l of left) {
    if (skip.includes(l.id)) continue;
    const at = strokeFor(l);
    const stroke = Math.hypot(TARP_MIDDLE.x - l.x, TARP_MIDDLE.y - l.y);
    // Others on the way: near the line from this leaf to the tarp.
    let gathered = 1;
    for (const o of left) {
      if (o === l) continue;
      const along = (o.x - l.x) * at.u.x + (o.y - l.y) * at.u.y;
      const across = Math.abs(-(o.x - l.x) * at.u.y + (o.y - l.y) * at.u.x);
      if (along > -2 && along < stroke && across < LR.head.half - 2) gathered += 1;
    }
    const walkTo = Math.hypot(at.x - s.x, at.y - s.y);
    const cost = ((walkTo + B.pushWeight * stroke) / gathered) * (1 + nextFloat(rng) * B.jitter);
    if (cost < bestCost) {
      bestCost = cost;
      best = l.id;
    }
  }
  return best;
}

interface Mem {
  phase?: 'pick' | 'approach' | 'swing' | 'stroke' | 'letGo';
  target?: number | null;
  /** When the phase started (the game's seconds). */
  since?: number;
  /** When the leaf was last against the rake in a stroke. */
  held?: number;
  /** The stroke (set on arriving at the leaf): push (1) or pull (−1), and its way. */
  m?: number;
  u?: { x: number; y: number };
  /** Which side of the way there the rake is held on the way to a pull (1 or −1), and the last way. */
  side?: number;
  way?: { x: number; y: number };
  /** How long the walk there should take, at most. */
  limit?: number;
  /** Leaves given up on for now, and until when. */
  skip?: { id: number; until: number }[];
}

/** Whether the hiker is far enough from the leaves on the tarp to turn the rake without touching them. */
function clearOfTarp(s: LeafRakerState): boolean {
  const room = LR.reach + CONTACT + B.gap;
  return s.leaves.every((l) => !onTarp(l.x, l.y) || Math.hypot(l.x - s.x, l.y - s.y) >= room);
}

/** What to do now, or null when nothing changes. */
export function leafRakerBot(
  s: LeafRakerState,
  memory: Record<string, unknown>,
  rng: RngState,
): RakeMove | null {
  const mem = memory as Mem;
  if (s.over || s.stage !== 'play') return s.walkX !== 0 || s.walkY !== 0 ? { walk: [0, 0] } : null;
  if (!mem.phase) {
    mem.phase = 'pick';
    mem.target = null;
    mem.skip = [];
  }
  const t = s.stageTime;
  const to = (phase: Mem['phase']) => {
    mem.phase = phase;
    mem.since = t;
  };

  if (mem.phase === 'letGo') {
    // Step back off what was raked, the rake still pointing the same way, till it can turn.
    const u = mem.u ?? { x: 1, y: 0 };
    const m = mem.m ?? 1;
    if (!clearOfTarp(s) && t - (mem.since ?? t) < B.backOffSec)
      return out(s, eightWay(-u.x, -u.y), {
        x: s.x + m * u.x * B.aimAhead,
        y: s.y + m * u.y * B.aimAhead,
      });
    mem.phase = 'pick';
  }
  let leaf = s.leaves.find((l) => l.id === mem.target);
  if (mem.phase === 'pick' || !leaf) {
    mem.skip = (mem.skip ?? []).filter((k) => k.until > t);
    mem.target = pickLeaf(
      s,
      rng,
      mem.skip.map((k) => k.id),
    );
    leaf = s.leaves.find((l) => l.id === mem.target);
    to('approach');
    delete mem.way;
    if (!leaf) return out(s, [0, 0], null);
    // Push or pull, decided now. For a pull, the rake goes out to the side away from the tarp.
    const at = strokeFor(leaf);
    mem.m = at.m;
    const d = Math.hypot(at.x - s.x, at.y - s.y) || 1;
    const sx = -(at.y - s.y) / d;
    const sy = (at.x - s.x) / d;
    const r = LR.reach;
    mem.side =
      (s.x + sx * r - TARP_MIDDLE.x) ** 2 + (s.y + sy * r - TARP_MIDDLE.y) ** 2 >=
      (s.x - sx * r - TARP_MIDDLE.x) ** 2 + (s.y - sy * r - TARP_MIDDLE.y) ** 2
        ? 1
        : -1;
    mem.limit = Math.hypot(at.x - s.x, at.y - s.y) / LR.walk + B.slackSec;
  }
  const at = strokeFor(leaf, mem.m);
  const deep = onTarp(leaf.x, leaf.y) && tarpDepth(leaf.x, leaf.y) >= B.depth;

  if (mem.phase === 'approach') {
    if (deep) {
      mem.phase = 'pick';
      return out(s, [0, 0], null);
    }
    const dx = at.x - s.x;
    const dy = at.y - s.y;
    const d = Math.hypot(dx, dy);
    if (t - (mem.since ?? t) > (mem.limit ?? Infinity)) {
      // Not getting there (the leaf keeps moving): leave it be for a while.
      mem.skip = [...(mem.skip ?? []), { id: leaf.id, until: t + B.skipSec }];
      mem.phase = 'pick';
      return out(s, [0, 0], null);
    }
    if (d <= B.arrive) {
      to('swing');
      mem.u = at.u;
    } else {
      // A push: the rake pointing away from the leaf, so it never touches it.
      if (at.m > 0) {
        const w = unit(s.x - leaf.x, s.y - leaf.y);
        return out(s, eightWay(dx, dy), { x: s.x + w.x * B.aimAhead, y: s.y + w.y * B.aimAhead });
      }
      // A pull: out to the side, square to the way there (kept close in, so it doesn't twitch).
      if (d > 10 || !mem.way) mem.way = { x: dx / d, y: dy / d };
      const k = (mem.side ?? 1) * B.aimAhead;
      return out(s, eightWay(dx, dy), { x: s.x - mem.way.y * k, y: s.y + mem.way.x * k });
    }
  }
  const m = at.m;
  const u = mem.u ?? at.u;
  if (mem.phase === 'swing') {
    // Turn the rake to the stroke: toward the tarp (a push), or back past the leaf (a pull).
    const want = Math.atan2(m * u.y, m * u.x);
    const off = Math.abs(Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle)));
    if (off <= B.turnTol) {
      to('stroke');
      mem.held = t;
    } else if (t - (mem.since ?? t) > B.swingSec) {
      mem.phase = 'pick';
      return out(s, [0, 0], null);
    } else return out(s, [0, 0], { x: s.x + m * u.x * B.aimAhead, y: s.y + m * u.y * B.aimAhead });
  }
  // The stroke: walk the leaf (and whatever it gathers) onto the tarp.
  const h = headOf(s);
  if (against(h, leaf)) mem.held = t;
  const end =
    m > 0
      ? Math.hypot(TARP_MIDDLE.x - h.cx, TARP_MIDDLE.y - h.cy) <= B.arrive
      : Math.hypot(TARP_MIDDLE.x + u.x * B.depth - s.x, TARP_MIDDLE.y + u.y * B.depth - s.y) <=
        B.arrive;
  if (deep || end) {
    to('letGo');
    return out(s, eightWay(-u.x, -u.y), {
      x: s.x + m * u.x * B.aimAhead,
      y: s.y + m * u.y * B.aimAhead,
    });
  }
  if (t - (mem.held ?? t) > B.lostSec) {
    // Lost it: pick again.
    mem.phase = 'pick';
    return out(s, [0, 0], null);
  }
  // Pushing, the head heads for the tarp's middle; pulling, the hiker heads past it.
  const goal =
    m > 0
      ? { x: TARP_MIDDLE.x - u.x * LR.reach, y: TARP_MIDDLE.y - u.y * LR.reach }
      : { x: TARP_MIDDLE.x + u.x * B.depth, y: TARP_MIDDLE.y + u.y * B.depth };
  const w = unit(goal.x - s.x, goal.y - s.y);
  const aim = m > 0 ? TARP_MIDDLE : { x: s.x - w.x * B.aimAhead, y: s.y - w.y * B.aimAhead };
  return out(s, eightWay(goal.x - s.x, goal.y - s.y), aim);
}

/**
 * The move, leaving out what wouldn't change. `aim` is a point on the lawn
 * to point the rake at; the pointer goes that way from the screen's middle.
 */
function out(
  s: LeafRakerState,
  w: readonly [number, number],
  aim: { x: number; y: number } | null,
): RakeMove | null {
  const m: RakeMove = {};
  if (w[0] !== s.walkX || w[1] !== s.walkY) m.walk = w;
  if (aim) {
    const p = {
      x: Math.round((LR.middle.x + aim.x - s.x) * 10) / 10,
      y: Math.round((LR.middle.y + aim.y - s.y) * 10) / 10,
    };
    if (!s.pointer || Math.hypot(p.x - s.pointer.x, p.y - s.pointer.y) > 0.5) m.aim = p;
  }
  return m.walk || m.aim ? m : null;
}

/** The game after the bot has played it for `sec` seconds (the still's frame). */
export function playFor(s0: LeafRakerState, sec: number, seed: number): LeafRakerState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  const dt = 1 / 60;
  while (s.time < sec && !s.over) {
    s = tick(s, dt);
    const m = leafRakerBot(s, mem, rng);
    if (m) s = applyMove(s, m);
  }
  return s;
}

/** Online, for a player who's gone: the same with their own rake, one thing at a time. */
export function leafRakerSeatBot(
  s: LeafRakerState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
): LeafRakerAct | null {
  if (!s.rakes?.[seat]) return null;
  // The pointing that goes with the last step it took.
  const aim = mem.aim as RakeMove['aim'];
  if (aim) {
    delete mem.aim;
    return { aim };
  }
  const m = leafRakerBot(viewOf(s, seat), mem, rng);
  if (m?.walk && m.aim) mem.aim = m.aim;
  return m?.walk ? { walk: m.walk } : m?.aim ? { aim: m.aim } : null;
}
