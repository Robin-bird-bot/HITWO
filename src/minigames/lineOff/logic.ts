/**
 * Line-Off (docs/design/47-opportunities-and-new-challenges.md, section
 * 8.3): Camp Cleanup against an ant line.
 *
 * - **The board** is bigger than Camp Cleanup's. The party is one line (the
 *   hikers in order, then what they've eaten); a line of red ants starts on
 *   the other side.
 * - **Food** (crumbs and berries) is around the board. Eating adds a
 *   segment and speeds that line up a little.
 * - **Crashing** into a wall or a line stops it a moment, slows it for [2 s]
 *   and drops [3] segments off its end (never the hikers, or below the
 *   ants' start). Then it turns toward the most room if nobody steers.
 * - **The clock:** [60 s]. **Win:** the party's line is longer than the
 *   ants'. Everyone passes or everyone fails.
 * - **The ants:** Tiers I and II head for the nearest food (II turns wrong
 *   less); III plans a path to it; IV and V also cut across the party's
 *   head when it's close.
 *
 * Pure and seeded. Cells are (x, y), x across, y down.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { quickResult } from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const LO = BALANCE.minigames.lineOff;

export type Cell = readonly [number, number];
export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Readonly<Record<Dir, Cell>> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const OPPOSITE: Readonly<Record<Dir, Dir>> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export interface Line {
  /** Head first. */
  cells: Cell[];
  dir: Dir;
  /** Turns waiting (the party: up to 2). */
  queue: Dir[];
  /** The shortest it can get. */
  least: number;
  eaten: number;
  /** Seconds toward the next step; stopped and slowed until these times. */
  acc: number;
  pausedUntil: number;
  slowUntil: number;
  stepSec: number;
}

export interface LineOffState {
  tier: Tier;
  order: readonly string[];
  party: Line;
  ants: Line;
  food: Cell[];
  /** Seconds left on the clock. */
  left: number;
  events: { at: number; kind: 'eat' | 'crash'; who: 'party' | 'ants'; x: number; y: number }[];
  time: number;
  over: boolean;
  won: boolean;
  rng: RngState;
}

const key = (c: Cell) => `${c[0]},${c[1]}`;
const add = (c: Cell, d: Dir): Cell => [c[0] + DIRS[d][0], c[1] + DIRS[d][1]];
const inside = (c: Cell) => c[0] >= 0 && c[1] >= 0 && c[0] < LO.cols && c[1] < LO.rows;

function makeLine(head: Cell, dir: Dir, length: number, least: number, stepSec: number): Line {
  const back = OPPOSITE[dir];
  const cells: Cell[] = [];
  let c = head;
  for (let k = 0; k < length; k++) {
    cells.push(c);
    c = add(c, back);
  }
  return { cells, dir, queue: [], least, eaten: 0, acc: 0, pausedUntil: 0, slowUntil: 0, stepSec };
}

function freeCell(s: Pick<LineOffState, 'party' | 'ants' | 'food'>, rng: RngState): Cell {
  const taken = new Set([...s.party.cells, ...s.ants.cells, ...s.food].map(key));
  for (let k = 0; k < 200; k++) {
    const c: Cell = [int(rng, 1, LO.cols - 2), int(rng, 1, LO.rows - 2)];
    // Not right in front of a head.
    if (taken.has(key(c))) continue;
    const near = (h: Cell) => Math.abs(h[0] - c[0]) + Math.abs(h[1] - c[1]) < 3;
    if (near(s.party.cells[0]!) || near(s.ants.cells[0]!)) continue;
    return c;
  }
  return [Math.floor(LO.cols / 2), 1];
}

export function newLineOff(
  options: { tier: Tier; clockSec?: number },
  order: readonly string[],
  seed: number,
): LineOffState {
  const rng = seedRng(seed);
  const mid = Math.floor(LO.rows / 2);
  const length = order.length + LO.startExtra;
  const s: LineOffState = {
    tier: options.tier,
    order,
    party: makeLine([length + 1, mid], 'right', length, order.length, LO.stepSec),
    ants: makeLine(
      [LO.cols - length - 2, mid],
      'left',
      length,
      length,
      LO.tiers[options.tier].antStepSec,
    ),
    food: [],
    left: options.clockSec ?? LO.clockSec,
    events: [],
    time: 0,
    over: order.length === 0,
    won: false,
    rng,
  };
  const food: Cell[] = [];
  for (let k = 0; k < LO.food; k++) food.push(freeCell({ ...s, food }, rng));
  return { ...s, food };
}

/** Steering the party: queued, at most two turns ahead, never straight back. */
export function turn(s: LineOffState, d: Dir): LineOffState {
  if (s.over) return s;
  const p = s.party;
  const last = p.queue.at(-1) ?? p.dir;
  if (d === last || d === OPPOSITE[last] || p.queue.length >= 2) return s;
  return { ...s, party: { ...p, queue: [...p.queue, d] } };
}

/** Free cells (not a wall, not a line) from a cell, counted a few steps out: for picking the roomier side. */
function room(blocked: Set<string>, from: Cell, d: Dir): number {
  let c = add(from, d);
  let n = 0;
  while (inside(c) && !blocked.has(key(c)) && n < 12) {
    n++;
    c = add(c, d);
  }
  return n;
}

/** Shortest path's first step from `from` to any of `goals` (null: none). */
function firstStep(
  blocked: Set<string>,
  from: Cell,
  facing: Dir,
  goals: (c: Cell) => boolean,
): { dir: Dir; dist: number } | null {
  const seen = new Map<string, Dir>();
  let frontier: { c: Cell; first: Dir }[] = [];
  for (const d of Object.keys(DIRS) as Dir[]) {
    if (d === OPPOSITE[facing]) continue;
    const c = add(from, d);
    if (!inside(c) || blocked.has(key(c)) || seen.has(key(c))) continue;
    seen.set(key(c), d);
    frontier.push({ c, first: d });
  }
  for (let dist = 1; frontier.length && dist < 80; dist++) {
    const next: { c: Cell; first: Dir }[] = [];
    for (const f of frontier) {
      if (goals(f.c)) return { dir: f.first, dist };
      for (const d of Object.keys(DIRS) as Dir[]) {
        const c = add(f.c, d);
        if (!inside(c) || blocked.has(key(c)) || seen.has(key(c))) continue;
        seen.set(key(c), f.first);
        next.push({ c, first: f.first });
      }
    }
    frontier = next;
  }
  return null;
}

/** The ants' choice for their next step. */
function antDir(s: LineOffState, blocked: Set<string>, rng: RngState): Dir {
  const a = s.ants;
  const head = a.cells[0]!;
  const t = LO.tiers[s.tier];
  const safe = (Object.keys(DIRS) as Dir[]).filter(
    (d) => d !== OPPOSITE[a.dir] && inside(add(head, d)) && !blocked.has(key(add(head, d))),
  );
  if (!safe.length) return a.dir;
  if (nextFloat(rng) < t.wrong) return safe[Math.floor(nextFloat(rng) * safe.length)]!;
  const isFood = (c: Cell) => s.food.some((f) => f[0] === c[0] && f[1] === c[1]);
  const manhattan = (p: Cell, q: Cell) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  if (t.brain === 'greedy') {
    const near = [...s.food].sort((p, q) => manhattan(head, p) - manhattan(head, q))[0];
    if (!near) return safe[0]!;
    return safe.sort((p, q) => manhattan(add(head, p), near) - manhattan(add(head, q), near))[0]!;
  }
  const ph = s.party.cells[0]!;
  // Blocking: cut across the party's head when it's close.
  if (t.brain === 'block' && manhattan(head, ph) <= LO.blockRange) {
    const ahead = add(add(ph, s.party.dir), s.party.dir);
    const step = firstStep(blocked, head, a.dir, (c) => c[0] === ahead[0] && c[1] === ahead[1]);
    if (step) return step.dir;
  }
  const step = firstStep(blocked, head, a.dir, isFood);
  if (step && safe.includes(step.dir)) return step.dir;
  return safe.sort((p, q) => room(blocked, head, q) - room(blocked, head, p))[0]!;
}

/** One step for a line: turn, move, eat or crash. */
function stepLine(s: LineOffState, who: 'party' | 'ants', rng: RngState): LineOffState {
  const line = s[who];
  const other = who === 'party' ? s.ants : s.party;
  let dir = line.dir;
  let queue = line.queue;
  const blocked = new Set([...line.cells.slice(0, -1), ...other.cells].map(key));
  if (who === 'ants') dir = antDir(s, blocked, rng);
  else if (queue.length) {
    dir = queue[0]!;
    queue = queue.slice(1);
  }
  const head = line.cells[0]!;
  let next = add(head, dir);
  // A crash: after the pause, turn toward the most room if nobody steered.
  if (!inside(next) || blocked.has(key(next))) {
    if (
      s.time >= line.pausedUntil &&
      line.pausedUntil > 0 &&
      s.time - line.pausedUntil < LO.crash.pauseSec
    ) {
      const turns = (Object.keys(DIRS) as Dir[]).filter((d) => d !== OPPOSITE[dir]);
      const best = turns.sort((p, q) => room(blocked, head, q) - room(blocked, head, p))[0]!;
      if (room(blocked, head, best) > 0) {
        dir = best;
        next = add(head, dir);
      }
    }
  }
  if (!inside(next) || blocked.has(key(next))) {
    const keep = Math.max(line.least, line.cells.length - LO.crash.lose);
    const crashed: Line = {
      ...line,
      dir,
      queue: [],
      cells: line.cells.slice(0, keep),
      pausedUntil: s.time + LO.crash.pauseSec,
      slowUntil: s.time + LO.crash.slowSec,
    };
    return {
      ...s,
      [who]: crashed,
      events: [
        ...s.events.filter((e) => s.time - e.at < 1.5),
        { at: s.time, kind: 'crash', who, x: head[0], y: head[1] },
      ],
    };
  }
  const ate = s.food.findIndex((f) => f[0] === next[0] && f[1] === next[1]);
  const cells = [next, ...(ate >= 0 ? line.cells : line.cells.slice(0, -1))];
  let out: LineOffState = {
    ...s,
    [who]: { ...line, dir, queue, cells, eaten: line.eaten + (ate >= 0 ? 1 : 0) },
  };
  if (ate >= 0) {
    const food = out.food.filter((_, k) => k !== ate);
    out = {
      ...out,
      food: [...food, freeCell({ ...out, food }, rng)],
      events: [
        ...out.events.filter((e) => s.time - e.at < 1.5),
        { at: s.time, kind: 'eat', who, x: next[0], y: next[1] },
      ],
    };
  }
  return out;
}

/** A line's step time now: faster with what it's eaten, slower after a crash. */
export function stepTime(l: Line, time: number): number {
  const fast = Math.min(LO.fastest, 1 + l.eaten * LO.speedUp);
  return l.stepSec / fast / (time < l.slowUntil ? LO.crash.slow : 1);
}

export function tick(s0: LineOffState, dt: number): LineOffState {
  if (s0.over) return s0;
  let s: LineOffState = { ...s0, time: s0.time + dt, left: s0.left - dt };
  if (s.left <= 0) {
    const won = s.party.cells.length > s.ants.cells.length;
    return { ...s, left: 0, over: true, won };
  }
  const rng: RngState = [...s.rng];
  for (const who of ['party', 'ants'] as const) {
    const l = s[who];
    if (s.time < l.pausedUntil) continue;
    const acc = l.acc + dt;
    const step = stepTime(l, s.time);
    if (acc < step) {
      s = { ...s, [who]: { ...l, acc } };
      continue;
    }
    s = stepLine({ ...s, [who]: { ...l, acc: acc - step } }, who, rng);
  }
  return { ...s, rng };
}

/** Everyone passes if the party's line is longer at the end; otherwise everyone fails. */
export const result = (s: LineOffState): MinigameResult => quickResult(s.order, () => s.won);

/** The party bot: the shortest way to the nearest food. */
export function partyBotDir(s: LineOffState): Dir | null {
  const p = s.party;
  const blocked = new Set([...p.cells.slice(0, -1), ...s.ants.cells].map(key));
  const step = firstStep(blocked, p.cells[0]!, p.queue.at(-1) ?? p.dir, (c) =>
    s.food.some((f) => f[0] === c[0] && f[1] === c[1]),
  );
  return step?.dir ?? null;
}
