/**
 * The Trailhead's rules (87-online-co-op.md, section 2.3): walking and what
 * stops you, what's near, the pinecone and its goals, the marshmallow, the
 * spots' finds, fishing, the arch, and a player's other hikers following
 * along the path they walked. Every device runs them for its own hiker; the
 * host runs the pinecone, the spots and the arch for everyone
 * (campRoom.ts). Pure: times are given in seconds, and chance comes in as a
 * `random` in [0, 1).
 */
import { BALANCE } from '../config/balance';
import {
  ARCH,
  BENCH,
  BOARD,
  CLEARING,
  DOCK,
  FIRE,
  GOALS,
  KITCHEN,
  LAKE,
  PITCH_MIDDLE,
  PROPS,
  SPOT_BY_ID,
  SPOTS,
  STUMPS,
  TENTS,
  TREES,
  type GatherSpot,
  type SpotId,
} from '../content/trailheadMap';
import type { ResourceId } from '../engine/types';

const T = BALANCE.online.trailhead;

export interface Point {
  x: number;
  y: number;
}

type Random = () => number;

const far = (a: Point, x: number, y: number): number => Math.hypot(a.x - x, a.y - y);

// ── What stops you ─────────────────────────────────────────────────────────

/** On the dock's planks, over the lake. */
export const onDock = ({ x, y }: Point): boolean =>
  x > DOCK.x - 2 && x < DOCK.x + DOCK.w && y > DOCK.y - 4 && y < DOCK.y + DOCK.h + 2;

/** Whether something `r` wide can't be at (x, y), with `tents` of the players' tents up. */
export function blocked(x: number, y: number, r: number, tents: number): boolean {
  if (x < 4 || x > CLEARING.w - 4 || y < 4 || y > CLEARING.h + 12) return true;
  const hits = (cx: number, cy: number, cr: number) => Math.hypot(x - cx, y - cy) < cr + r;
  if (TREES.some(([tx, ty, tr]) => hits(tx, ty, tr * 0.7))) return true;
  if (Math.hypot(x - FIRE.x, (y - FIRE.y) * 1.2) < FIRE.r + r) return true;
  if (STUMPS.some(([sx, sy]) => hits(sx, sy, 3))) return true;
  if (PROPS.some(([px, py, pr]) => hits(px, py, pr))) return true;
  if (GOALS.some((g) => hits(g.x, g.y, 4) || hits(g.x, g.y + g.h, 4))) return true;
  for (const t of TENTS.slice(0, tents)) {
    // Its sides widen down to the ground.
    const down = Math.min(1, Math.max(0, (y - (t.y - 15)) / 15));
    if (y > t.y - 16 - r && y < t.y - 1 && Math.abs(x - t.x) < 4 + 8 * down + r) return true;
  }
  if (Math.abs(x - BOARD.x) < BOARD.w / 2 + r && y > BOARD.y - 4 && y < BOARD.y + 14) return true;
  for (const k of [KITCHEN, BENCH]) {
    if (Math.abs(x - k.x) < k.w / 2 + r && y > k.y - 6 - r && y < k.y + 3 + r) return true;
  }
  const inLake = ((x - LAKE.x) / (LAKE.rx + r)) ** 2 + ((y - LAKE.y) / (LAKE.ry + r)) ** 2 < 1;
  return inLake && !onDock({ x, y });
}

/** A step the way (dx, dy) points, sliding along what's in the way. */
export function walk(from: Point, dx: number, dy: number, dt: number, tents: number): Point {
  const len = Math.hypot(dx, dy);
  if (!len) return from;
  const step = T.speed * dt;
  const x = from.x + (dx / len) * step;
  const y = from.y + (dy / len) * step;
  // Already in something (a tent went up here): any way out.
  if (blocked(from.x, from.y, T.radius, tents)) return { x, y };
  const at = { ...from };
  if (!blocked(x, at.y, T.radius, tents)) at.x = x;
  if (!blocked(at.x, y, T.radius, tents)) at.y = y;
  return at;
}

/** The grid a tapped walk is planned on, and the room it leaves around things (px). */
const CELL = 4;
const ROOM = 1.2;

/**
 * The way to a tapped place, around what's in between: the corners to walk
 * through, ending as near as anyone can stand. Empty when they're there.
 */
export function wayTo(from: Point, to: Point, tents: number): Point[] {
  const wide = T.radius + ROOM;
  const cols = Math.floor(CLEARING.w / CELL) + 1;
  const rows = Math.floor((CLEARING.h + 12) / CELL) + 1;
  const cell = (p: Point) => ({
    c: Math.min(cols - 1, Math.max(0, Math.round(p.x / CELL))),
    r: Math.min(rows - 1, Math.max(0, Math.round(p.y / CELL))),
  });
  const a = cell(from);
  const start = a.r * cols + a.c;
  const came = new Int32Array(cols * rows).fill(-1);
  came[start] = start;
  const queue = [start];
  const gap = (i: number) =>
    Math.hypot((i % cols) * CELL - to.x, Math.floor(i / cols) * CELL - to.y);
  let best = start;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]!;
    if (gap(i) < gap(best)) best = i;
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [nc, nr] = [c + dc, r + dr];
      const n = nr * cols + nc;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || came[n] !== -1) continue;
      if (blocked(nc * CELL, nr * CELL, wide, tents)) continue;
      came[n] = i;
      queue.push(n);
    }
  }
  const cells: Point[] = [];
  for (let i = best; i !== start; i = came[i]!) {
    cells.unshift({ x: (i % cols) * CELL, y: Math.floor(i / cols) * CELL });
  }
  // Straight on wherever nothing's in the way.
  const clear = (p: Point, q: Point, r = wide) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2);
    for (let k = 1; k <= n; k++) {
      const x = p.x + ((q.x - p.x) * k) / n;
      const y = p.y + ((q.y - p.y) * k) / n;
      if (blocked(x, y, r, tents)) return false;
    }
    return true;
  };
  const way: Point[] = [];
  let at: Point = from;
  let i = 0;
  while (i < cells.length) {
    let far = cells.length - 1;
    while (far > i && !clear(at, cells[far]!)) far -= 1;
    at = cells[far]!;
    way.push(at);
    i = far + 1;
  }
  // The exact place, when they can stand there: right up against something, even.
  if (Math.hypot(at.x - to.x, at.y - to.y) > 0.5 && clear(at, to, T.radius)) way.push({ ...to });
  return way;
}

// ── What's near ────────────────────────────────────────────────────────────

export type Near =
  | { at: 'tent' }
  | { at: 'theirTent'; seat: number }
  | { at: 'board' }
  | { at: 'stump'; stump: number }
  | { at: 'fire' }
  | { at: 'dock' }
  | { at: 'kitchen' }
  | { at: 'bench' }
  | { at: 'spot'; spot: SpotId };

const atDoor = (p: Point, seat: number): boolean => {
  const t = TENTS[seat];
  return !!t && far(p, t.x, t.y + 4) < 12;
};

/**
 * What E does here for the player at `seat`: `sitting` is their own stump (or
 * null), and `taken` the stumps other players sit on.
 */
export function nearest(
  p: Point,
  seat: number,
  players: number,
  sitting: number | null,
  taken: readonly number[],
): Near | null {
  if (sitting !== null) return { at: 'fire' };
  if (atDoor(p, seat)) return { at: 'tent' };
  for (let i = 0; i < players; i++) {
    if (i !== seat && atDoor(p, i)) return { at: 'theirTent', seat: i };
  }
  if (Math.abs(p.x - BOARD.x) < BOARD.w / 2 + 4 && p.y > BOARD.y + 12 && p.y < BOARD.y + 30) {
    return { at: 'board' };
  }
  const stump = STUMPS.findIndex(([sx, sy]) => far(p, sx, sy) < 9);
  if (stump >= 0 && !taken.includes(stump)) return { at: 'stump', stump };
  if (far(p, FIRE.x, FIRE.y) < 24) return { at: 'fire' };
  if (onDock(p) || far(p, DOCK.x - 4, DOCK.y) < 12) return { at: 'dock' };
  const spot = SPOTS.find((s) => far(p, s.x, s.y) < s.r);
  if (spot) return { at: 'spot', spot: spot.id };
  if (Math.abs(p.x - KITCHEN.x) < 16 && p.y > KITCHEN.y - 16 && p.y < KITCHEN.y + 14) {
    return { at: 'kitchen' };
  }
  if (Math.abs(p.x - BENCH.x) < 17 && p.y > BENCH.y - 4 && p.y < BENCH.y + 16) {
    return { at: 'bench' };
  }
  return null;
}

/** In front of your own tent, coming out of it. */
export const atTentDoor = (seat: number): Point => {
  const t = TENTS[seat] ?? TENTS[0]!;
  return { x: t.x, y: t.y + 6 };
};

/** On a stump, facing the fire. */
export const seatOn = (stump: number): Point & { face: 1 | -1 } => {
  const [x, y] = STUMPS[stump] ?? STUMPS[0]!;
  return { x, y: y - 1, face: x < FIRE.x ? 1 : -1 };
};

/** Standing up from a stump: a step back from the fire. */
export function offStump(stump: number): Point {
  const [x, y] = STUMPS[stump] ?? STUMPS[0]!;
  const d = Math.hypot(x - FIRE.x, y - FIRE.y) || 1;
  return { x: x + ((x - FIRE.x) / d) * 9, y: y + ((y - FIRE.y) / d) * 9 };
}

// ── The pinecone ───────────────────────────────────────────────────────────

export interface Cone extends Point {
  vx: number;
  vy: number;
}

export const newCone = (): Cone => ({ ...PITCH_MIDDLE, vx: 0, vy: 0 });

/** The kick a hiker at `from` gives it by touching it, or null when they don't. */
export function kickFrom(
  cone: Cone,
  from: Point,
  follower = false,
): { vx: number; vy: number } | null {
  const d = far(cone, from.x, from.y);
  if (d >= (follower ? T.followerTouch : T.touch)) return null;
  const speed = T.kick * (follower ? T.followerKick : 1);
  // Right on top of it: any way will do.
  const k = d ? speed / d : 0;
  return d ? { vx: (cone.x - from.x) * k, vy: (cone.y - from.y) * k } : { vx: speed, vy: 0 };
}

/** It rolls, slows, and bounces off what's in the way. */
export function rollCone(cone: Cone, dt: number, tents: number): Cone {
  const c = { ...cone };
  const x = c.x + c.vx * dt;
  const y = c.y + c.vy * dt;
  // A tent went up over it: it rolls out.
  const free = blocked(c.x, c.y, T.coneRadius, tents);
  if (!free && blocked(x, c.y, T.coneRadius, tents)) c.vx *= -T.bounce;
  else c.x = x;
  if (!free && blocked(c.x, y, T.coneRadius, tents)) c.vy *= -T.bounce;
  else c.y = y;
  const keep = Math.pow(T.coneDrag, dt);
  c.vx *= keep;
  c.vy *= keep;
  return c;
}

/** The goal it's rolling into (0: the left one), or null. */
export function goalOf(c: Cone): number | null {
  const at = GOALS.findIndex(
    (g) =>
      Math.abs(c.x - g.x) < 3 && c.y > g.y + 3 && c.y < g.y + g.h - 3 && Math.sign(c.vx) === -g.dir,
  );
  return at < 0 ? null : at;
}

// ── The marshmallow and the skipping stones ────────────────────────────────

/** How done it is after `sec` over the fire: 0 GOOEY, 1 GOLDEN, 2 TOASTY, 3 BURNT!. */
export const roastOf = (sec: number): 0 | 1 | 2 | 3 => {
  const [a, b, c] = T.roast as [number, number, number];
  return sec < a ? 0 : sec < b ? 1 : sec < c ? 2 : 3;
};

/** How many times a stone skips: 1 to 7, low counts most often. */
export const skipCount = (random: Random): number => 1 + Math.floor(random() * random() * T.skips);

// ── The spots ──────────────────────────────────────────────────────────────

/** A spot's finds left, and when the last one started coming back (s; meaningless when full). */
export interface Finds {
  left: number;
  since: number;
}
export type SpotFinds = Readonly<Record<SpotId, Finds>>;

export const newFinds = (): SpotFinds =>
  Object.fromEntries(SPOTS.map((s) => [s.id, { left: T.finds, since: 0 }])) as Record<
    SpotId,
    Finds
  >;

/** The host: someone takes a find. Null when there's nothing left. */
export function takeFind(finds: SpotFinds, id: SpotId, now: number): SpotFinds | null {
  const f = finds[id];
  if (f.left <= 0) return null;
  return { ...finds, [id]: { left: f.left - 1, since: f.left === T.finds ? now : f.since } };
}

/** The host: one comes back at each spot every [6] s. The same object when nothing did. */
export function findsBack(finds: SpotFinds, now: number): SpotFinds {
  let out = finds;
  for (const { id } of SPOTS) {
    const f = out[id];
    if (f.left >= T.finds || now - f.since < T.findBackSec) continue;
    out = { ...out, [id]: { left: f.left + 1, since: f.since + T.findBackSec } };
  }
  return out;
}

/** A find: a resource by the spot's weights, 1 or now and then 2. */
export function rollFind(spot: GatherSpot, random: Random): { res: ResourceId; n: number } {
  const total = spot.gives.reduce((sum, [, w]) => sum + w, 0);
  let roll = random() * total;
  let res = spot.gives[0]![0];
  for (const [id, w] of spot.gives) {
    if (roll < w) {
      res = id;
      break;
    }
    roll -= w;
  }
  return { res, n: random() < T.twoChance ? 2 : 1 };
}

/** Seconds E is held at a spot (0: a press does it). */
export const holdSec = (id: SpotId): number => SPOT_BY_ID[id].hold ?? 0;

/** A cast line: when it bites (s). */
export const castLine = (now: number, random: Random): number => {
  const [lo, hi] = T.biteSec as [number, number];
  return now + lo + random() * (hi - lo);
};

/** A line out: waiting, biting, or too late. */
export const lineAt = (biteAt: number, now: number): 'wait' | 'bite' | 'gone' =>
  now < biteAt ? 'wait' : now <= biteAt + T.biteWindowSec ? 'bite' : 'gone';

// ── The arch ───────────────────────────────────────────────────────────────

export const underArch = (p: Point): boolean =>
  Math.abs(p.x - ARCH.x) < ARCH.half && p.y < ARCH.under;

/** The next number of seconds everyone has stood under it: 0 as soon as anyone hasn't, or nobody else is here. */
export function archWait(
  waited: number,
  everyone: readonly boolean[],
  hikersOk: boolean,
  dt: number,
): number {
  return everyone.length > 1 && hikersOk && everyone.every(Boolean) ? waited + dt : 0;
}

/** STARTING IN 3, 2, 1. */
export const archCount = (waited: number): number => Math.max(1, Math.ceil(T.archSec - waited));

// ── A player's other hikers ────────────────────────────────────────────────

/** The path a hiker walked, newest first. */
export type Path = readonly Point[];

/** Long enough for three followers. */
const PATH_MAX = 60;

export function layPath(path: Path, p: Point): Path {
  const last = path[0];
  if (last && Math.hypot(p.x - last.x, p.y - last.y) <= 1.5) return path;
  return [{ x: p.x, y: p.y }, ...path].slice(0, PATH_MAX);
}

/** Where `n` followers are: back along the path, [11] px apart. */
export function followersAt(leader: Point, path: Path, n: number): Point[] {
  const out: Point[] = [];
  let want: number = T.followGap;
  let gone = 0;
  let prev: Point = leader;
  for (const pt of path) {
    const d = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    while (out.length < n && d > 0 && gone + d >= want) {
      const k = (want - gone) / d;
      out.push({ x: prev.x + (pt.x - prev.x) * k, y: prev.y + (pt.y - prev.y) * k });
      want += T.followGap;
    }
    gone += d;
    prev = pt;
  }
  // The path isn't long enough yet: they wait at its end.
  while (out.length < n) out.push({ x: prev.x, y: prev.y });
  return out;
}

// ── Who's here ─────────────────────────────────────────────────────────────

/**
 * What changed between two lists of who's here (each a player by name and
 * portrait, in seat order): the seats that left, and who came. Players who
 * stay move up; new ones come last.
 */
export function whoChanged(
  was: readonly string[],
  now: readonly string[],
): { left: number[]; joined: number[] } {
  const left: number[] = [];
  let at = 0;
  was.forEach((who, i) => {
    if (at < now.length && now[at] === who) at += 1;
    else left.push(i);
  });
  return { left, joined: Array.from({ length: now.length - at }, (_, i) => at + i) };
}

// ── What a player is doing, over the network ───────────────────────────────

/** Everything about a hiker the others draw but their place. */
export interface Doing {
  tent?: true;
  sit?: number;
  roast?: true;
  hold?: SpotId;
  fish?: 'wait' | 'bite';
}

/** `sit:2 roast`, as short as it can be. */
export const doingText = (d: Doing): string =>
  [
    d.tent ? 'tent' : '',
    d.sit !== undefined ? `sit:${d.sit}` : '',
    d.roast ? 'roast' : '',
    d.hold ? `hold:${d.hold}` : '',
    d.fish ? `fish:${d.fish}` : '',
  ]
    .filter(Boolean)
    .join(' ');

export function readDoing(text: string): Doing {
  const d: Doing = {};
  for (const word of text.split(' ')) {
    const [what, of = ''] = word.split(':');
    if (what === 'tent') d.tent = true;
    else if (what === 'roast') d.roast = true;
    else if (what === 'sit' && STUMPS[Number(of)]) d.sit = Number(of);
    else if (what === 'hold' && Object.hasOwn(SPOT_BY_ID, of)) d.hold = of as SpotId;
    else if (what === 'fish' && (of === 'wait' || of === 'bite')) d.fish = of;
  }
  return d;
}
