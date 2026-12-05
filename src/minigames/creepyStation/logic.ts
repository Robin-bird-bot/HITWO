/**
 * Creepy Ranger Station (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.4): the station engine as a challenge. Find 3 keys while bears
 * patrol.
 *
 * - **The station:** dark, lit only by the headlamp; lockers and barrels to
 *   hide in. **3 keys** are hidden in the furniture; the third one opens the
 *   back door and the party gets out.
 * - **Bears** walk set routes and see in a cone in front of them. One that
 *   sees the hiker **chases** them. A chase ends only by hiding in a locker
 *   or barrel where the bear can't see (one that watches you hide comes
 *   and gets you); it sniffs around a moment, then goes back to its route.
 *   A bear that reaches the hiker **catches** them.
 * - **Running** (hold Shift, or double-click) is faster but loud: bears in
 *   earshot come to look. Walking is quiet.
 * - **One hiker at a time:** a caught hiker fails; keys found stay found;
 *   the next hiker starts at the entrance (and the bears go back to their
 *   routes). The third key: everyone not caught passes. All caught: all fail.
 * - **By tier:** more bears and rooms; from Tier III they turn around at
 *   random; at Tier V one wanders instead of patrolling.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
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
import {
  cellOf,
  distTo,
  makePlan,
  pathTo,
  solidSet,
  type Furniture,
  type Plan,
} from '../station/plan';
import { clearLine } from '../station/sight';
import { follow, slide } from '../station/walk';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const BEAR = CS.bear;

type Pt = { x: number; y: number };

export interface Bear {
  pos: Pt;
  facing: number;
  mode: 'patrol' | 'chase' | 'look' | 'search' | 'return';
  /** The route's stops (cells), and which one it's heading for. */
  route: Pt[];
  stop: number;
  path: Pt[];
  /** Where it last saw (or heard) the hiker. */
  target: Pt | null;
  /** When it last saw the hiker, when its search ends, when it next turns around. */
  sawAt: number;
  until: number;
  turnAt: number;
  /** It watched the hiker hide: it'll open that locker. */
  sawHide: boolean;
  wanders: boolean;
}

export interface CreepyState {
  tier: Tier;
  /**
   * How long a catch holds the game before the next hiker: longer while the
   * bear jumpscare plays (48-hikers-games-and-gallery.md, section 7).
   */
  caughtSec: number;
  turns: Turns;
  plan: Plan;
  solid: Set<number>;
  keyIn: number[];
  keysFound: number;
  searched: number[];
  searching: { id: number; at: number } | null;
  bears: Bear[];
  /** The bears as they start (for each new hiker). */
  bearStart: Bear[];
  pos: Pt;
  facing: number;
  aimed: boolean;
  path: Pt[];
  move: Pt;
  running: boolean;
  /** Hiding in this piece (its id). */
  hidden: number | null;
  stage: 'search' | 'caught' | 'out';
  stageTime: number;
  caught: string[];
  turnTime: number;
  events: {
    at: number;
    kind: 'key' | 'empty' | 'seen' | 'caught' | 'heard';
    x: number;
    y: number;
  }[];
  time: number;
  over: boolean;
  rng: RngState;
}

const hidingKinds = (f: Furniture) => f.kind === 'locker' || f.kind === 'barrel';
const middle = (c: Pt): Pt => ({ x: c.x + 0.5, y: c.y + 0.5 });

/** A free cell in a room (its middle if free). */
function freeIn(p: Plan, solid: Set<number>, r: Plan['rooms'][number], rng: RngState): Pt {
  for (let k = 0; k < 30; k++) {
    const c = { x: int(rng, r.x0, r.x1), y: int(rng, r.y0, r.y1) };
    if (!solid.has(c.y * p.cols + c.x)) return c;
  }
  return { x: r.x0, y: r.y0 };
}

function makeBears(tier: Tier, p: Plan, solid: Set<number>, rng: RngState): Bear[] {
  const t = CS.tiers[tier];
  const start = cellOf(p.start);
  const rooms = p.rooms.filter(
    (r) => !(start.x >= r.x0 && start.x <= r.x1 && start.y >= r.y0 && start.y <= r.y1),
  );
  return Array.from({ length: t.bears }, (_, k) => {
    const stops = shuffle(rng, rooms)
      .slice(0, Math.min(4, rooms.length))
      .map((r) => freeIn(p, solid, r, rng));
    const first = stops[0] ?? start;
    return {
      pos: middle(first),
      facing: nextFloat(rng) * Math.PI * 2,
      mode: 'patrol',
      route: stops,
      stop: stops.length > 1 ? 1 : 0,
      path: [],
      target: null,
      sawAt: -9,
      until: 0,
      turnAt: BEAR.turnEverySec * (0.5 + nextFloat(rng)),
      sawHide: false,
      wanders: k < t.wanderers,
    } satisfies Bear;
  });
}

export function newCreepy(
  options: { tier: Tier; caughtSec?: number },
  order: readonly string[],
  seed: number,
): CreepyState {
  const rng = seedRng(seed);
  const t = CS.tiers[options.tier];
  const hiding = Array.from(
    { length: t.rooms },
    () => (nextFloat(rng) < 0.5 ? 'locker' : 'barrel') as 'locker' | 'barrel',
  );
  const plan = makePlan(rng, t.rooms, CS.furniture, hiding);
  const solid = solidSet(plan);
  const searchable = plan.furniture.filter((f) => !hidingKinds(f));
  const keyIn = shuffle(rng, searchable)
    .slice(0, CS.keys)
    .map((f) => f.id);
  const bears = makeBears(options.tier, plan, solid, rng);
  return {
    tier: options.tier,
    caughtSec: options.caughtSec ?? CS.caughtSec,
    turns: newTurns(order),
    plan,
    solid,
    keyIn,
    keysFound: 0,
    searched: [],
    searching: null,
    bears,
    bearStart: bears,
    pos: { ...plan.start },
    facing: -Math.PI / 2,
    aimed: false,
    path: [],
    move: { x: 0, y: 0 },
    running: false,
    hidden: null,
    stage: 'search',
    stageTime: 0,
    caught: [],
    turnTime: 0,
    events: [],
    time: 0,
    over: order.length === 0,
    rng,
  };
}

const active = (s: CreepyState) => !s.over && playing(s.turns) && s.stage === 'search';

/** Where the hiker looks: the pointer (a mouse). */
export const look = (s: CreepyState, angle: number): CreepyState =>
  s.over ? s : { ...s, facing: angle, aimed: true };

/** Held keys: a direction; Shift runs. */
export const steer = (s: CreepyState, x: number, y: number, run: boolean): CreepyState =>
  s.over
    ? s
    : {
        ...s,
        move: { x, y },
        running: run && (x !== 0 || y !== 0),
        ...(x || y ? { path: [] } : {}),
      };

/** Click or tap a cell: walk (or run) there; next to a piece, search it or hide in it. */
export function walkTo(s: CreepyState, cell: Pt, run = false): CreepyState {
  if (!active(s) || s.searching) return s;
  if (s.hidden !== null) return unhide(s);
  const piece = s.plan.furniture.find((f) => cell.y === f.y && cell.x >= f.x && cell.x < f.x + f.w);
  if (piece && distTo(piece, s.pos) <= ST.reachCells)
    return hidingKinds(piece) ? hide(s, piece.id) : search(s, piece.id);
  const from = cellOf(s.pos);
  const targets = piece
    ? [
        { x: piece.x - 1, y: piece.y },
        { x: piece.x + piece.w, y: piece.y },
        { x: piece.x, y: piece.y - 1 },
        { x: piece.x, y: piece.y + 1 },
      ]
    : [cell];
  let best: Pt[] | null = null;
  for (const t of targets) {
    const p = pathTo(s.plan, s.solid, from, t);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best ? { ...s, path: best, running: run } : s;
}

/** Searches a piece of furniture in reach. */
export function search(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.searching || s.hidden !== null || s.searched.includes(id)) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  return { ...s, searching: { id, at: s.turnTime }, path: [], running: false };
}

/** Hides in a locker or barrel in reach. A chasing bear that sees it happen comes to open it. */
export function hide(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.hidden !== null) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || !hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  const bears = s.bears.map((b) =>
    b.mode === 'chase' && sees(s, b) ? { ...b, sawHide: true, target: middle(f) } : b,
  );
  return {
    ...s,
    hidden: id,
    searching: null,
    path: [],
    move: { x: 0, y: 0 },
    running: false,
    bears,
  };
}

export const unhide = (s: CreepyState): CreepyState =>
  s.hidden === null ? s : { ...s, hidden: null };

/** E: get out of hiding; search what's in reach; or hide in what's in reach. */
export function pressE(s: CreepyState): CreepyState {
  if (s.hidden !== null) return unhide(s);
  const near = s.plan.furniture
    .filter(
      (f) => distTo(f, s.pos) <= ST.reachCells && (hidingKinds(f) || !s.searched.includes(f.id)),
    )
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];
  if (!near) return s;
  return hidingKinds(near) ? hide(s, near.id) : search(s, near.id);
}

/** Whether a bear sees the hiker now: in its cone and in sight, close enough, not hidden (right beside it, always). */
export function sees(s: CreepyState, b: Bear): boolean {
  if (s.hidden !== null) return false;
  const d = Math.hypot(s.pos.x - b.pos.x, s.pos.y - b.pos.y);
  if (d < 1.5) return true;
  if (d > BEAR.sight) return false;
  const a = Math.atan2(s.pos.y - b.pos.y, s.pos.x - b.pos.x);
  const off = Math.abs(((a - b.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return off <= ((BEAR.coneDeg / 2) * Math.PI) / 180 && clearLine(s.plan, b.pos, s.pos);
}

/** A path to a spot, or (when the spot's a piece of furniture) to the free cell beside it nearest the bear. */
function goTo(s: CreepyState, b: Bear, to: Pt): Bear {
  const from = cellOf(b.pos);
  const c = cellOf(to);
  const goals = s.solid.has(c.y * s.plan.cols + c.x)
    ? [
        { x: c.x - 1, y: c.y },
        { x: c.x + 1, y: c.y },
        { x: c.x, y: c.y - 1 },
        { x: c.x, y: c.y + 1 },
      ]
    : [c];
  let best: Pt[] | null = null;
  for (const g of goals) {
    const p = pathTo(s.plan, s.solid, from, g);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return { ...b, path: best ?? [] };
}

function stepBear(s: CreepyState, b0: Bear, dt: number, rng: RngState): Bear {
  let b = { ...b0 };
  const seen = sees(s, b);
  if (seen && !b.sawHide) {
    if (b.mode !== 'chase') b = { ...b, mode: 'chase', path: [] };
    b.sawAt = s.turnTime;
    b.target = { ...s.pos };
  }
  switch (b.mode) {
    case 'chase': {
      // Lost sight a moment ago: go where it last saw the hiker, then look around.
      if (!b.sawHide && s.turnTime - b.sawAt > 0.6) {
        b = { ...goTo(s, b, b.target ?? b.pos), mode: 'look' };
        break;
      }
      if (b.sawHide) {
        if (!b.path.length) b = goTo(s, b, b.target ?? s.pos);
        // Nowhere to go (it's already beside it, or can't get there): it gives up and looks around.
        if (!b.path.length && s.hidden === null) b = { ...b, sawHide: false };
      } else if (!b.path.length || Math.floor(s.turnTime * 4) !== Math.floor((s.turnTime - dt) * 4))
        b = goTo(s, b, s.pos);
      break;
    }
    case 'look':
      if (!b.path.length) b = { ...b, mode: 'search', until: s.turnTime + BEAR.searchSec };
      break;
    case 'search':
      b.facing += dt * 2.2;
      if (s.turnTime >= b.until) {
        const stop = b.route[b.stop] ?? cellOf(b.pos);
        b = { ...goTo(s, b, stop), mode: 'return' };
      }
      break;
    case 'return':
    case 'patrol': {
      if (!b.path.length) {
        if (b.mode === 'patrol' && b.route.length > 1) {
          const next = b.wanders ? int(rng, 0, b.route.length - 1) : (b.stop + 1) % b.route.length;
          b = { ...goTo(s, b, b.route[next]!), stop: next };
        } else b = { ...b, mode: 'patrol' };
      }
      // Turning around now and then (Tier III and up).
      if (CS.tiers[s.tier].turnAround && b.mode === 'patrol' && s.turnTime >= b.turnAt) {
        b = {
          ...b,
          facing: b.facing + Math.PI,
          turnAt: s.turnTime + BEAR.turnEverySec * (0.5 + nextFloat(rng)),
          until: s.turnTime + 1,
        };
      }
      break;
    }
  }
  // Moving along its path (standing still while it turns around).
  const paused = b.mode === 'patrol' && s.turnTime < b.until;
  if (b.path.length && !paused && b.mode !== 'search') {
    const speed = b.mode === 'chase' ? BEAR.chase : BEAR.walk;
    const f = follow(s.plan, s.solid, b.pos, b.path, speed * dt);
    b = { ...b, pos: f.pos, path: f.path, ...(f.heading !== null ? { facing: f.heading } : {}) };
  }
  return b;
}

function caughtNow(s: CreepyState): boolean {
  return s.bears.some((b) => {
    if (s.hidden !== null) {
      if (!b.sawHide) return false;
      const f = s.plan.furniture.find((x) => x.id === s.hidden)!;
      return distTo(f, b.pos) <= 1.2;
    }
    return Math.hypot(b.pos.x - s.pos.x, b.pos.y - s.pos.y) <= BEAR.catchCells;
  });
}

function finishAll(s: CreepyState): CreepyState {
  const done = Object.fromEntries(
    s.turns.order.map((id) => [id, !s.caught.includes(id) && s.keysFound >= CS.keys]),
  );
  return {
    ...s,
    stage: 'out',
    over: true,
    turns: { ...s.turns, done, at: s.turns.order.length, handoff: 0 },
  };
}

export function tick(s0: CreepyState, dt: number): CreepyState {
  if (s0.over) return s0;
  let s: CreepyState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.stage === 'caught') {
    if (s.stageTime + dt < s.caughtSec) return { ...s, stageTime: s.stageTime + dt };
    const turns = endTurn(s.turns, false);
    if (allDone(turns)) return finishAll({ ...s, turns });
    // The next hiker at the entrance; the bears back on their routes.
    return {
      ...s,
      turns,
      stage: 'search',
      stageTime: 0,
      pos: { ...s.plan.start },
      facing: -Math.PI / 2,
      path: [],
      move: { x: 0, y: 0 },
      running: false,
      hidden: null,
      searching: null,
      bears: s.bearStart,
      turnTime: 0,
    };
  }
  s = { ...s, turnTime: s.turnTime + dt };
  const rng: RngState = [...s.rng];
  const events = s.events.filter((e) => s.time - e.at < 2);
  // Searching.
  if (s.searching && s.turnTime - s.searching.at >= ST.searchSec) {
    const id = s.searching.id;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    const key = s.keyIn.includes(id);
    s = {
      ...s,
      searching: null,
      searched: [...s.searched, id],
      keysFound: s.keysFound + (key ? 1 : 0),
    };
    events.push({ at: s.time, kind: key ? 'key' : 'empty', x: f.x + f.w / 2, y: f.y });
    if (s.keysFound >= CS.keys) return finishAll({ ...s, events });
  }
  // Moving.
  if (!s.searching && s.hidden === null) {
    const speed = (s.running ? ST.run : ST.walk) * dt;
    if (s.move.x || s.move.y) {
      const len = Math.hypot(s.move.x, s.move.y);
      const pos = slide(s.plan, s.solid, s.pos, (s.move.x / len) * speed, (s.move.y / len) * speed);
      s = { ...s, pos, ...(s.aimed ? {} : { facing: Math.atan2(s.move.y, s.move.x) }) };
    } else if (s.path.length) {
      const f = follow(s.plan, s.solid, s.pos, s.path, speed);
      s = {
        ...s,
        pos: f.pos,
        path: f.path,
        ...(f.heading !== null && !s.aimed ? { facing: f.heading } : {}),
      };
      if (!f.path.length) s = { ...s, running: false };
    }
  }
  // Running is loud: bears in earshot come to look.
  const moving = s.move.x !== 0 || s.move.y !== 0 || s.path.length > 0;
  let bears = s.bears;
  if (s.running && moving) {
    bears = bears.map((b) => {
      if (b.mode === 'chase' || Math.hypot(b.pos.x - s.pos.x, b.pos.y - s.pos.y) > BEAR.hear)
        return b;
      if (
        b.mode === 'look' &&
        b.target &&
        Math.hypot(b.target.x - s.pos.x, b.target.y - s.pos.y) < 2
      )
        return b;
      events.push({ at: s.time, kind: 'heard', x: b.pos.x, y: b.pos.y });
      return { ...goTo(s, b, s.pos), mode: 'look' as const, target: { ...s.pos } };
    });
  }
  const before = bears;
  bears = bears.map((b) => stepBear({ ...s, bears }, b, dt, rng));
  bears.forEach((b, k) => {
    if (b.mode === 'chase' && before[k]!.mode !== 'chase')
      events.push({ at: s.time, kind: 'seen', x: b.pos.x, y: b.pos.y });
  });
  s = { ...s, rng, bears, events };
  if (caughtNow(s)) {
    const id = current(s.turns)!;
    return {
      ...s,
      stage: 'caught',
      stageTime: 0,
      caught: [...s.caught, id],
      events: [...events, { at: s.time, kind: 'caught', x: s.pos.x, y: s.pos.y }],
    };
  }
  return s;
}

/** Caught hikers fail; the rest pass once the third key's found. */
export const result = (s: CreepyState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.keysFound >= CS.keys && !s.caught.includes(id));
