/**
 * Rafting's demo bot (docs/design/20-challenge-popup.md, section 7; Dec 8,
 * 57-minigame-changes.md, section 8.6): it looks [1.2] s ahead for the
 * widest way through and heads for its middle. Now and then it reacts late.
 *
 * Dec 9 (58-hikers-unlocks-and-crafters.md, section 20): it paddles there,
 * a stroke at a time, never more than [6] strokes a second: toward the way
 * when it's going too slowly that way, back when it's going too fast.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  blocks,
  freeSpans,
  logX,
  reachIn,
  type RaftingState,
  type RaftThing,
  type Span,
} from './logic';

const R = BALANCE.minigames.rafting;

/** It decides this often (seconds). */
const EVERY = 0.1;
/** Now and then it reacts late: this often a decision, for this long. */
const LATE = 0.05;
const LATE_SEC = 0.35;
/** Things this far down the course past the raft's middle still count (still alongside it). */
const BEHIND = R.raft.hitH / 2 + 6;
/** Room it leaves either side of the raft, and the most a row reaches up or down from its middle. */
const MARGIN = 2;
const ROW_HALF = 12;
/** A way must be this much wider to be worth more than a nearer one. */
const WIDER = 12;

/** Where a thing blocks the river as the raft meets it (a log where it'll have drifted to). */
function blocked(s: RaftingState, th: RaftThing): Span[] {
  if (th.kind !== 'log') return blocks(th, s.startPace);
  // Alongside the raft already: where it is now.
  const x = th.at - s.traveled < R.raft.hitH ? logX(s, th) : th.x;
  return blocks({ ...th, x }, s.startPace);
}

/** The parts of `a` that are also in `b`. */
function within(a: readonly Span[], b: readonly Span[]): Span[] {
  const out: Span[] = [];
  for (const [a0, a1] of a)
    for (const [b0, b1] of b) {
      const lo = Math.max(a0, b0);
      const hi = Math.min(a1, b1);
      if (hi > lo) out.push([lo, hi]);
    }
  return out;
}

/**
 * A paddle stroke toward where it's heading (−1 left, 1 right), or null to
 * let the raft drift: it wants to cross at [6] × the gap a second (never
 * past full speed), and strokes when it's half a stroke or more off that.
 */
export function raftingBot(
  s: RaftingState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): -1 | 1 | null {
  if (s.over) return null;
  const goal = heading(s, mem, rng, time);
  if (goal !== null) mem.goal = goal;
  const x = mem.goal as number | undefined;
  const last = (mem.stroked as number | undefined) ?? -Infinity;
  if (x === undefined || time - last < 1 / R.botStrokesPerSec - 1e-9) return null;
  const S = R.stroke;
  const want = Math.max(-S.max, Math.min(S.max, (x - s.x) * R.botAimGain));
  const off = want - s.vx;
  const push = S.push * (s.inRapids ? 1 - S.rapids : 1);
  if (Math.abs(off) < push / 2) return null;
  mem.stroked = time;
  return off > 0 ? 1 : -1;
}

/** Where to head (scene x), or null to keep on. */
export function heading(
  s: RaftingState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): number | null {
  if (s.over) return null;
  const next = (mem.next as number | undefined) ?? 0;
  if (time < next) return null;
  mem.next = time + EVERY;
  if (nextFloat(rng) < LATE) {
    mem.next = time + LATE_SEC;
    return null;
  }
  const ahead = s.pace * R.botLookSec;
  const near = s.things.filter((th) => {
    const gap = th.at - s.traveled;
    return !th.done && th.kind !== 'rapids' && gap > -BEHIND && gap < ahead;
  });
  // The rows ahead, nearest first.
  const startOf = (row: number) => Math.min(...near.filter((t) => t.row === row).map((t) => t.at));
  const rows = [...new Set(near.map((th) => th.row))].sort((a, b) => startOf(a) - startOf(b));
  if (!rows.length) return null;
  const freeIn = (row: number) =>
    freeSpans(near.filter((th) => th.row === row).flatMap((th) => blocked(s, th)));
  const half = R.raft.hitW / 2 + MARGIN;
  const fits = ([a, b]: Span) => b - a >= 2 * half;
  // The nearest row: the ways the raft can reach before it gets there (alongside it, only its own).
  const first = freeIn(rows[0]!).filter(fits);
  const sec = (startOf(rows[0]!) - s.traveled - R.raft.hitH / 2 - ROW_HALF) / s.pace;
  const spot = ([a, b]: Span) => Math.max(a + half, Math.min(b - half, s.x));
  const reachable = first.filter((w) =>
    sec <= 0 ? s.x >= w[0] && s.x <= w[1] : Math.abs(spot(w) - s.x) <= reachIn(sec),
  );
  const options = reachable.length ? reachable : first;
  if (!options.length) return null;
  // Each narrowed by the rows after it while they leave room. A row that can't be kept:
  // head for its way nearest to these, along the side of the rows before it.
  const into = ([a, b]: Span, x: number) => Math.max(a + half, Math.min(b - half, x));
  const apart = (p: Span, q: Span) => Math.max(0, q[0] - p[1], p[0] - q[1]);
  const plans = options.map((w) => {
    let ways: Span[] = [w];
    let kept = 0;
    let goal: { x: number; cost: number } | null = null;
    for (const row of rows.slice(1)) {
      const free = freeIn(row).filter(fits);
      const both: Span[] = within(ways, free).filter(fits);
      if (both.length) {
        ways = both;
        kept++;
        continue;
      }
      const cost = (sp: Span) => Math.min(...ways.map((wy) => apart(wy, sp)));
      const next = free.reduce<Span | null>(
        (a, b) => (a === null || cost(b) < cost(a) ? b : a),
        null,
      );
      if (next) goal = { x: (next[0] + next[1]) / 2, cost: cost(next) };
      break;
    }
    // The widest (of about the same width, the nearest to the raft).
    const widest = ways.reduce((a, b) => {
      const wa = a[1] - a[0];
      const wb = b[1] - b[0];
      if (Math.abs(wa - wb) > WIDER) return wb > wa ? b : a;
      return apart(b, [s.x, s.x]) < apart(a, [s.x, s.x]) ? b : a;
    });
    const want = goal?.x ?? (widest[0] + widest[1]) / 2;
    // Inside the narrowed way nearest to where it wants to be, and the nearest row's way.
    const keep = ways.reduce((a, b) => (apart(b, [want, want]) < apart(a, [want, want]) ? b : a));
    return {
      kept,
      cost: goal?.cost ?? 0,
      width: widest[1] - widest[0],
      x: into(w, into(keep, want)),
    };
  });
  const best = plans.reduce((a, b) => {
    if (a.kept !== b.kept) return b.kept > a.kept ? b : a;
    if (Math.abs(a.cost - b.cost) > 1) return b.cost < a.cost ? b : a;
    if (Math.abs(a.width - b.width) > WIDER) return b.width > a.width ? b : a;
    return Math.abs(b.x - s.x) < Math.abs(a.x - s.x) ? b : a;
  });
  return best.x;
}
