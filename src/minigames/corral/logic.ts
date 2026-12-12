/**
 * Corral (docs/design/48-hikers-games-and-gallery.md, section 9.8): a
 * challenge, Qix in a meadow. Wildlife.
 *
 * - **The hiker walks the fence** (the meadow's edge and every bit roped
 *   off). Step off it into the open and they pay out a rope behind them;
 *   reach the fence again and the rope closes: every part of the meadow
 *   the elk isn't in is roped off.
 * - **The elk** wanders the open meadow and bounces off the fence. If it
 *   touches the rope while it's being laid, the rope snaps: that hiker
 *   fails and the next takes over. The roped-off meadow stays.
 * - **From Tier III** a fox runs the fence; it catches a hiker on the fence.
 * - **Rope off [55–75%] of the meadow** and everyone not caught passes;
 *   everyone caught, everyone fails.
 * - **A fresh start after a catch** (57-minigame-changes.md, section 5): the
 *   foxes go back to their corners and wait [2] s (`grace`) while the next
 *   hiker gets ready; the elk keeps going where it is. The next hiker starts
 *   where the last one's rope began, unless a fox's corner is within [6]
 *   cells of it along the fence: then at the bottom middle (or the fence
 *   cell farthest from both foxes, if that's roped off).
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const CR = BALANCE.minigames.corral;
export const COLS = CR.cols;
export const ROWS = CR.rows;
export const OPEN = 0;
export const FENCE = 1;
export const ROPE = 2;

export type Dir = 0 | 1 | 2 | 3;
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export interface Fox {
  x: number;
  y: number;
  dir: Dir;
  t: number;
}

export interface CorralState {
  tier: Tier;
  turns: Turns;
  cells: Uint8Array;
  hiker: { x: number; y: number };
  /** Where the rope left the fence (it goes back there if it snaps). */
  ropeFrom: { x: number; y: number } | null;
  rope: number[];
  held: Dir | null;
  stepT: number;
  elk: { x: number; y: number; vx: number; vy: number };
  foxes: Fox[];
  /** Seconds (of play) before the foxes move again, after a catch. */
  grace: number;
  claimed: number;
  interior: number;
  caught: string[];
  snapAt: number;
  won: boolean;
  time: number;
  over: boolean;
  rng: RngState;
}

const at = (x: number, y: number) => y * COLS + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

/** A fence cell next to open meadow (where the hiker and foxes can walk). */
export function onEdge(cells: Uint8Array, x: number, y: number): boolean {
  if (!inside(x, y) || cells[at(x, y)] !== FENCE) return false;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if (inside(x + dx, y + dy) && cells[at(x + dx, y + dy)] === OPEN) return true;
  return false;
}

function countFence(cells: Uint8Array): number {
  let n = 0;
  for (let y = 1; y < ROWS - 1; y++)
    for (let x = 1; x < COLS - 1; x++) if (cells[at(x, y)] === FENCE) n++;
  return n;
}

/** Where each fox starts: the top corners, the first heading right, the second down. */
export const FOX_STARTS: readonly Fox[] = [
  { x: 0, y: 0, dir: 1, t: 0 },
  { x: COLS - 1, y: 0, dir: 2, t: 0 },
];

/**
 * Steps along the fence (its cells next to open meadow, four ways, as the
 * hiker and foxes walk it) from a cell to every other; -1 where the fence
 * doesn't reach.
 */
export function fenceSteps(cells: Uint8Array, from: { x: number; y: number }): Int32Array {
  const dist = new Int32Array(COLS * ROWS).fill(-1);
  if (!onEdge(cells, from.x, from.y)) return dist;
  dist[at(from.x, from.y)] = 0;
  const q = [at(from.x, from.y)];
  for (let i = 0; i < q.length; i++) {
    const k = q[i]!;
    const x = k % COLS;
    const y = Math.floor(k / COLS);
    for (const [dx, dy] of DIRS) {
      const nk = at(x + dx, y + dy);
      if (onEdge(cells, x + dx, y + dy) && dist[nk] === -1) {
        dist[nk] = dist[k]! + 1;
        q.push(nk);
      }
    }
  }
  return dist;
}

/** A fox back at its corner (or the fence cell nearest it, if the corner is roped off). */
function foxHome(cells: Uint8Array, k: number): Fox {
  const home = FOX_STARTS[k % FOX_STARTS.length]!;
  if (onEdge(cells, home.x, home.y)) return { ...home };
  let best = { x: home.x, y: home.y };
  let bestD = Infinity;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - home.x) + Math.abs(y - home.y);
      if (d < bestD && onEdge(cells, x, y)) {
        bestD = d;
        best = { x, y };
      }
    }
  return { ...home, ...best };
}

/**
 * Where the next hiker starts: `spot`, unless a fox is within `startAway`
 * steps of it along the fence; then the bottom middle, or the fence cell
 * farthest from every fox if that's roped off.
 */
export function startAwayFrom(
  cells: Uint8Array,
  spot: { x: number; y: number },
  foxes: readonly { x: number; y: number }[],
): { x: number; y: number } {
  if (!foxes.length) return spot;
  const steps = foxes.map((f) => fenceSteps(cells, f));
  const near = (x: number, y: number) =>
    steps.some((d) => d[at(x, y)]! >= 0 && d[at(x, y)]! <= CR.startAway);
  if (!near(spot.x, spot.y)) return spot;
  const bottom = { x: Math.floor(COLS / 2), y: ROWS - 1 };
  if (onEdge(cells, bottom.x, bottom.y) && !near(bottom.x, bottom.y)) return bottom;
  let best = spot;
  let bestD = -1;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!onEdge(cells, x, y)) continue;
      // Unreachable along the fence counts as far.
      const d = Math.min(...steps.map((s) => (s[at(x, y)]! < 0 ? COLS * ROWS : s[at(x, y)]!)));
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  return best;
}

export function newCorral(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): CorralState {
  const rng = seedRng(seed);
  const cells = new Uint8Array(COLS * ROWS);
  for (let x = 0; x < COLS; x++) cells[at(x, 0)] = cells[at(x, ROWS - 1)] = FENCE;
  for (let y = 0; y < ROWS; y++) cells[at(0, y)] = cells[at(COLS - 1, y)] = FENCE;
  const a = nextFloat(rng) * Math.PI * 2;
  const t = CR.tiers[options.tier];
  return {
    tier: options.tier,
    turns: newTurns(order),
    cells,
    hiker: { x: Math.floor(COLS / 2), y: ROWS - 1 },
    ropeFrom: null,
    rope: [],
    held: null,
    stepT: 0,
    elk: { x: COLS / 2, y: ROWS / 2 - 4, vx: Math.cos(a) * t.elk, vy: Math.sin(a) * t.elk },
    foxes: Array.from({ length: t.foxes }, (_, k) => ({ ...FOX_STARTS[k % FOX_STARTS.length]! })),
    grace: 0,
    claimed: 0,
    interior: (COLS - 2) * (ROWS - 2),
    caught: [],
    snapAt: -9,
    won: false,
    time: 0,
    over: order.length === 0,
    rng,
  };
}

export const share = (s: CorralState): number => s.claimed / s.interior;

/** Hold (or let go of) a direction. */
export function hold(s: CorralState, d: Dir | null): CorralState {
  return s.over ? s : { ...s, held: d };
}

/** The rope closes: rope becomes fence, and every pocket of meadow without the elk is roped off. */
function close(s: CorralState): CorralState {
  const cells = new Uint8Array(s.cells);
  for (const k of s.rope) cells[k] = FENCE;
  const seen = new Uint8Array(COLS * ROWS);
  const start = at(Math.floor(s.elk.x), Math.floor(s.elk.y));
  const q = cells[start] === OPEN ? [start] : [];
  if (q.length) seen[start] = 1;
  while (q.length) {
    const k = q.pop()!;
    const x = k % COLS;
    const y = Math.floor(k / COLS);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inside(nx, ny)) continue;
      const nk = at(nx, ny);
      if (!seen[nk] && cells[nk] === OPEN) {
        seen[nk] = 1;
        q.push(nk);
      }
    }
  }
  for (let k = 0; k < cells.length; k++) if (cells[k] === OPEN && !seen[k]) cells[k] = FENCE;
  return { ...s, cells, rope: [], ropeFrom: null, claimed: countFence(cells) };
}

function caughtNow(s: CorralState): CorralState {
  const id = current(s.turns)!;
  const cells = new Uint8Array(s.cells);
  for (const k of s.rope) cells[k] = OPEN;
  const turns = endTurn(s.turns, false);
  // A fresh start: the foxes back at their corners, waiting; the next hiker
  // where the rope began, unless a fox is close along the fence.
  const foxes = s.foxes.map((_, k) => foxHome(cells, k));
  const base = {
    ...s,
    cells,
    rope: [],
    hiker: startAwayFrom(cells, s.ropeFrom ?? s.hiker, foxes),
    ropeFrom: null,
    held: null,
    foxes,
    grace: CR.grace,
    turns,
    caught: [...s.caught, id],
    snapAt: s.time,
  };
  return allDone(turns) ? { ...base, over: true } : base;
}

/**
 * Can the hiker step this way now? Not off the meadow, not onto their own
 * rope, and along the fence only where it borders open meadow (a fence
 * closes a rope being laid anywhere). The phone's early turns ask it
 * (63-phone-patch.md, section 9.4).
 */
export function canStep(s: CorralState, d: Dir): boolean {
  const nx = s.hiker.x + DIRS[d][0];
  const ny = s.hiker.y + DIRS[d][1];
  if (!inside(nx, ny)) return false;
  const cell = s.cells[at(nx, ny)];
  if (cell === ROPE) return false;
  return cell !== FENCE || s.rope.length > 0 || onEdge(s.cells, nx, ny);
}

function stepHiker(s: CorralState): CorralState {
  if (s.held === null || !canStep(s, s.held)) return s;
  const [dx, dy] = DIRS[s.held];
  const nx = s.hiker.x + dx;
  const ny = s.hiker.y + dy;
  const k = at(nx, ny);
  const here = s.cells[at(s.hiker.x, s.hiker.y)];
  if (s.cells[k] === FENCE) {
    if (s.rope.length) return close({ ...s, hiker: { x: nx, y: ny } });
    return { ...s, hiker: { x: nx, y: ny } };
  }
  // Into the open: lay rope.
  const cells = new Uint8Array(s.cells);
  cells[k] = ROPE;
  const ropeFrom = here === FENCE ? { ...s.hiker } : s.ropeFrom;
  return { ...s, cells, rope: [...s.rope, k], ropeFrom, hiker: { x: nx, y: ny } };
}

export function tick(s0: CorralState, dt: number): CorralState {
  if (s0.over) return s0;
  let s: CorralState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const t = CR.tiers[s.tier];
  const rng: RngState = [...s.rng];
  // The hiker steps.
  let stepT = s.stepT + dt;
  while (stepT >= 1 / CR.speed) {
    stepT -= 1 / CR.speed;
    s = stepHiker(s);
  }
  s = { ...s, stepT };
  if (share(s) >= t.need) {
    const done = Object.fromEntries(s.turns.order.map((id) => [id, !s.caught.includes(id)]));
    return {
      ...s,
      rng,
      won: true,
      over: true,
      turns: { ...s.turns, at: s.turns.order.length, done, handoff: 0 },
    };
  }
  // The elk bounces round the open meadow.
  let { x, y, vx, vy } = s.elk;
  const blocked = (px: number, py: number) => {
    const cx = Math.floor(px);
    const cy = Math.floor(py);
    return !inside(cx, cy) || s.cells[at(cx, cy)] === FENCE;
  };
  if (blocked(x + vx * dt, y)) vx = -vx;
  if (blocked(x, y + vy * dt)) vy = -vy;
  if (!blocked(x + vx * dt, y + vy * dt)) {
    x += vx * dt;
    y += vy * dt;
  }
  if (nextFloat(rng) < dt * 0.4) {
    const a = Math.atan2(vy, vx) + (nextFloat(rng) - 0.5) * 1.2;
    vx = Math.cos(a) * t.elk;
    vy = Math.sin(a) * t.elk;
  }
  s = { ...s, rng, elk: { x, y, vx, vy } };
  // The elk touches the rope: it snaps.
  const r = CR.elkRadius;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const cx = Math.floor(x + dx);
      const cy = Math.floor(y + dy);
      if (inside(cx, cy) && s.cells[at(cx, cy)] === ROPE && dx * dx + dy * dy <= r * r)
        return caughtNow(s);
    }
  // Foxes run the fence (not while the next hiker gets ready).
  if (s.grace > 0) return { ...s, grace: Math.max(0, s.grace - dt) };
  const foxes = s.foxes.map((f0) => {
    let f = { ...f0, t: f0.t + dt };
    while (f.t >= 1 / CR.foxSpeed) {
      f = { ...f, t: f.t - 1 / CR.foxSpeed };
      const ways = ([0, 1, 2, 3] as Dir[]).filter(
        (d) => d !== (f.dir + 2) % 4 && onEdge(s.cells, f.x + DIRS[d][0], f.y + DIRS[d][1]),
      );
      const d =
        ways.includes(f.dir) && nextFloat(rng) < 0.8
          ? f.dir
          : ways.length
            ? ways[int(rng, 0, ways.length - 1)]!
            : (((f.dir + 2) % 4) as Dir);
      if (onEdge(s.cells, f.x + DIRS[d][0], f.y + DIRS[d][1]))
        f = { ...f, dir: d, x: f.x + DIRS[d][0], y: f.y + DIRS[d][1] };
      else f = { ...f, dir: d };
    }
    return f;
  });
  s = { ...s, foxes };
  if (
    !s.rope.length &&
    foxes.some((f) => Math.abs(f.x - s.hiker.x) + Math.abs(f.y - s.hiker.y) <= 1)
  )
    return caughtNow(s);
  return s;
}

export const result = (s: CorralState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.won && !s.caught.includes(id));
