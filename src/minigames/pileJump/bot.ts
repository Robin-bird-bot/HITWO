/**
 * Pile Jump's demo bot: it works out the way down once a course (`ways.ts`,
 * with each bird's whole path in the way, and a little room round
 * everything). Each moment it looks a little ahead along the way from where
 * it is, picks the place there nearest its aim (a little off the target's
 * middle), and follows the way toward it, easing off as it nears it, like a
 * person feathering the keys.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import {
  birdSweep,
  branchBlock,
  gustAt,
  steer,
  tick,
  type Course,
  type PileJumpState,
} from './logic';
import { finishRows, meet, rowAt, startRow, wayGrid, type WayGrid } from './ways';

const PJ = BALANCE.minigames.pileJump;
const B = PJ.bot;
/** Rows of the grid a second (a column a row). */
const ROWS_A_SEC = PJ.way.share * PJ.steer.max;

interface Plan {
  course: Course;
  grid: WayGrid;
  fin: Uint8Array[];
}

/** The way down for a course: with as much room round things as still leaves one. */
function planFor(course: Course): Plan {
  const grid = wayGrid(course);
  const blocks = [...course.obstacles.map(branchBlock), ...course.birds.map(birdSweep)];
  const target = { x: course.targetX, w: course.target };
  const start = startRow(grid, blocks);
  for (const grow of B.room) {
    const fin = finishRows(grid, target, blocks, grow);
    if (meet(start, fin[0]!)) return { course, grid, fin };
  }
  return { course, grid, fin: finishRows(grid, target, blocks) };
}

/** The open column nearest `c` in a row, or −1. */
function nearest(row: Uint8Array, c: number): number {
  for (let d = 0; d < row.length; d++) {
    if (row[c - d]) return c - d;
    if (row[c + d]) return c + d;
  }
  return -1;
}

/**
 * Where the bot wants to be now. From its column (give or take `slack`),
 * the columns it can keep to on the way for `planSec` of rows; in the last,
 * the one nearest its aim (`clearance` inside its run, when there's room);
 * then back up the way to it, the column `leadSec` ahead.
 */
function aimFor(s: PileJumpState, plan: Plan, off: number): number {
  const { grid, fin } = plan;
  const want = s.course.targetX + off;
  const i = rowAt(grid, s.y);
  const here = Math.round(s.x - grid.lo);
  let first = new Uint8Array(grid.cols);
  for (let c = here - B.slack; c <= here + B.slack; c++) if (fin[i]![c]) first[c] = 1;
  // Knocked off the way: from the nearest open place instead.
  if (!first.some(Boolean)) {
    const c = nearest(fin[i]!, here);
    if (c < 0) return want;
    first = new Uint8Array(grid.cols);
    first[c] = 1;
  }
  const sets = [first];
  const ahead = Math.min(grid.rows - 1 - i, Math.round(B.planSec * ROWS_A_SEC));
  // Only the columns it could reach so far: a column more each way a row.
  let from = first.indexOf(1);
  let to = first.lastIndexOf(1);
  for (let r = 1; r <= ahead; r++) {
    const prev = sets[r - 1]!;
    const open = fin[i + r]!;
    const next = new Uint8Array(grid.cols);
    from = Math.max(0, from - 1);
    to = Math.min(grid.cols - 1, to + 1);
    let any = false;
    for (let c = from; c <= to; c++) {
      if (open[c] && (prev[c] || prev[c - 1] || prev[c + 1])) {
        next[c] = 1;
        any = true;
      }
    }
    if (!any) break;
    sets.push(next);
  }
  // In the last row, the run nearest the aim, and the aim kept inside it.
  const last = sets.at(-1)!;
  let goal = -1;
  let goalOff = Infinity;
  for (let c = 0; c < grid.cols; c++) {
    if (!last[c]) continue;
    let e = c;
    while (e + 1 < grid.cols && last[e + 1]) e++;
    const room = Math.min(B.clearance, Math.floor((e - c) / 2));
    const at = Math.max(c + room, Math.min(e - room, Math.round(want - grid.lo)));
    if (Math.abs(at + grid.lo - want) < goalOff) {
      goalOff = Math.abs(at + grid.lo - want);
      goal = at;
    }
    c = e;
  }
  // Back up the way: staying in a column where it can, so it moves over as soon as it can.
  const lead = Math.min(sets.length - 1, Math.round(B.leadSec * ROWS_A_SEC));
  let c = goal;
  for (let r = sets.length - 1; r > lead; r--) {
    const up = sets[r - 1]!;
    c = up[c] ? c : up[c - 1] ? c - 1 : c + 1;
  }
  return grid.lo + c;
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
  if ((mem.plan as Plan | undefined)?.course !== s.course) mem.plan = planFor(s.course);
  if (s.y <= PJ.ledge.h) return null;
  const err = aimFor(s, mem.plan as Plan, mem.off as number) - s.x;
  const wantV =
    Math.abs(err) < B.deadband / 2
      ? 0
      : Math.max(-PJ.steer.max, Math.min(PJ.steer.max, err * B.kp));
  // Leaning into a gust while it blows.
  const d = wantV - s.vx - gustAt(s.course, s.stageTime) * B.lean;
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
