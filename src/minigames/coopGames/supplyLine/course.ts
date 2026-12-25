/**
 * Supply Line's course (89-co-op-games.md, section 6): a canyon the basket
 * rides through, made from the seed. Pure, and only `Math.sqrt` past the
 * four operations, so every device has the same one.
 *
 * It's a line of legs, each open for so far on both sides, turning an eighth
 * or a quarter at a time. No two stretches ever touch. At Tier V it doubles
 * back. Posts stand along it, clocks sit by the walls (in pockets of their
 * own from Tier IV), and what's in the way goes on the straight stretches.
 */
import { BALANCE } from '../../../config/balance';
import { int, nextFloat, pick, roll, seedRng, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import type { Spot, Way } from '../walk';

const SL = BALANCE.coopGames.supplyLine;

/** Open air: this far (`r`) around a line. */
export interface Air {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
}
export interface Leg extends Air {
  /** How far along the course it starts, and how long it is. */
  at: number;
  len: number;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What's in the way. `off` shifts when it moves (0 to 1 of its turn). */
export type Thing =
  /** A branch sticking in from a wall. */
  | (Box & { k: 'branch'; from: Way })
  /** A bird flying from one spot to the other and back. */
  | { k: 'bird'; a: Spot; b: Spot; off: number }
  /** A log on a rope, swinging from one spot to the other. */
  | { k: 'swing'; a: Spot; b: Spot; off: number; top: number }
  /** Falls from `y0` to `y1`, again and again. */
  | { k: 'rock'; x: number; y0: number; y1: number; off: number }
  /** Pours, and stops, and pours. */
  | (Box & { k: 'waterfall'; off: number })
  /** Where the wind blows, and which way. */
  | (Box & { k: 'gust'; way: Way; off: number });

export interface Course {
  legs: readonly Leg[];
  /** Side pockets with a clock in, and the wide spots at the start and at camp. */
  pockets: readonly Air[];
  things: readonly Thing[];
  clocks: readonly Spot[];
  /** Where it goes back to, the start first. `at`: how far along. */
  posts: readonly (Spot & { at: number })[];
  /** Its length, in scene units. */
  total: number;
}

const D = Math.SQRT1_2;
/** Eight ways, east first, turning left (up is less y). */
const HEADINGS: readonly (readonly [number, number])[] = [
  [1, 0],
  [D, -D],
  [0, -1],
  [-D, -D],
  [-1, 0],
  [-D, D],
  [0, 1],
  [D, D],
];

/** How far a spot is from a line, squared. */
export function apartSq(a: Air, x: number, y: number): number {
  const dx = a.x1 - a.x0;
  const dy = a.y1 - a.y0;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((x - a.x0) * dx + (y - a.y0) * dy) / len)) : 0;
  const ex = x - a.x0 - dx * t;
  const ey = y - a.y0 - dy * t;
  return ex * ex + ey * ey;
}

const side = (a: Air, x: number, y: number) =>
  (a.x1 - a.x0) * (y - a.y0) - (a.y1 - a.y0) * (x - a.x0);
/** How far apart two lines are. */
function between(a: Air, b: Air): number {
  if (
    side(a, b.x0, b.y0) * side(a, b.x1, b.y1) < 0 &&
    side(b, a.x0, a.y0) * side(b, a.x1, a.y1) < 0
  )
    return 0;
  return Math.sqrt(
    Math.min(
      apartSq(a, b.x0, b.y0),
      apartSq(a, b.x1, b.y1),
      apartSq(b, a.x0, a.y0),
      apartSq(b, a.x1, a.y1),
    ),
  );
}

/** Rock between two stretches, at least. */
const ROCK = 12;
const LEG = { least: 64, most: 170 };

/** One go at the line itself, or null when it runs into itself. */
function wander(rng: RngState, tier: Tier): Leg[] | null {
  const t = SL.tiers[tier];
  const total = t.m * SL.perM;
  const back = tier === 5;
  const legs: Leg[] = [];
  let [x, y, at, heading] = [0, 0, 0, 0];
  let wests = 0;
  while (at < total) {
    const left = total - at;
    // The last leg is camp's: straight, and never a stub.
    const len =
      left <= LEG.most
        ? left
        : Math.min(int(rng, LEG.least, LEG.most), left - LEG.least < LEG.least ? left / 2 : 9999);
    const turns = legs.length ? shuffle(rng, [1, -1, 1, -1, 2, -2]) : [0];
    let next: Leg | null = null;
    let way = heading;
    for (const turn of turns) {
      way = (heading + turn + 8) % 8;
      // West only at Tier V, and never for long.
      if (!back && way >= 3 && way <= 5) continue;
      const [dx, dy] = HEADINGS[way]!;
      const slant = dx !== 0 && dy !== 0;
      const r = slant && roll(rng, 0.6) ? t.narrow : t.wall;
      const leg = { x0: x, y0: y, x1: x + dx * len, y1: y + dy * len, r, at, len };
      const ok = legs.every((o, i) =>
        i === legs.length - 1 ? true : between(o, leg) >= o.r + r + ROCK,
      );
      if (ok) {
        next = leg;
        break;
      }
    }
    if (!next) return null;
    if (way === 4) wests++;
    legs.push(next);
    [x, y, at, heading] = [next.x1, next.y1, at + len, way];
  }
  if (back && wests < 2) return null;
  // Camp's flat: the last leg goes across.
  return heading === 0 ? legs : null;
}

/** The spot this far along, `out` to its left (the way it's going), and the leg. */
export function spotAlong(legs: readonly Leg[], at: number, out = 0): Spot & { leg: number } {
  let leg = legs.length - 1;
  while (leg > 0 && legs[leg]!.at > at) leg--;
  const l = legs[leg]!;
  const dx = (l.x1 - l.x0) / l.len;
  const dy = (l.y1 - l.y0) / l.len;
  const d = Math.max(0, Math.min(l.len, at - l.at));
  return { x: l.x0 + dx * d + dy * out, y: l.y0 + dy * d - dx * out, leg };
}

/** Straight across or straight up and down. */
const flat = (l: Leg): 'across' | 'up' | null =>
  l.y0 === l.y1 ? 'across' : l.x0 === l.x1 ? 'up' : null;

function thingAt(rng: RngState, kind: Exclude<Thing['k'], 'gust'>, l: Leg, at: Spot): Thing | null {
  const off = nextFloat(rng);
  const across = flat(l) === 'across';
  const first = roll(rng, 0.5);
  if (kind === 'branch') {
    // From one wall to just past the middle.
    const long = Math.round(l.r * (0.85 + 0.2 * nextFloat(rng)));
    const past = 8;
    return across
      ? {
          k: 'branch',
          x: at.x - 3,
          y: first ? at.y - l.r - past : at.y + l.r - long,
          w: 6,
          h: long + past,
          from: first ? 0 : 2,
        }
      : {
          k: 'branch',
          x: first ? at.x - l.r - past : at.x + l.r - long,
          y: at.y - 3,
          w: long + past,
          h: 6,
          from: first ? 3 : 1,
        };
  }
  if (kind === 'bird') {
    // Along a level stretch at one height, or across a steep one.
    const high = pick(rng, [-0.5, 0, 0.5]) * l.r;
    return across
      ? { k: 'bird', a: { x: at.x - 30, y: at.y + high }, b: { x: at.x + 30, y: at.y + high }, off }
      : {
          k: 'bird',
          a: { x: at.x - l.r + 6, y: at.y },
          b: { x: at.x + l.r - 6, y: at.y },
          off,
        };
  }
  // The rest come down from the rock above, so only on a level stretch.
  if (!across) return null;
  if (kind === 'swing') {
    // It leaves room under it.
    const y = at.y - l.r * 0.35;
    return {
      k: 'swing',
      a: { x: at.x - 20, y },
      b: { x: at.x + 20, y },
      off,
      top: at.y - l.r,
    };
  }
  if (kind === 'rock') return { k: 'rock', x: at.x, y0: at.y - l.r - 4, y1: at.y + l.r + 4, off };
  return { k: 'waterfall', x: at.x - 5, y: at.y - l.r - 4, w: 10, h: 2 * l.r + 8, off };
}

/** Clear of the ends of its leg, and of the posts. */
const CLEAR = 34;

export function makeCourse(tier: Tier, seed: number): Course {
  const rng = seedRng(seed);
  const t = SL.tiers[tier];
  let legs: Leg[] | null = null;
  while (!legs) legs = wander(rng, tier);
  const total = t.m * SL.perM;
  const line = legs;

  const hops = Math.round(t.m / SL.postM);
  const posts = Array.from({ length: hops }, (_, i) => {
    const at = Math.round((total * i) / hops);
    const { x, y } = spotAlong(line, at);
    return { x, y, at };
  });

  // What's in the way, on the straight stretches: the kind there's least of
  // so far, so a course has some of everything its tier has.
  const things: Thing[] = [];
  const kinds = t.things.filter((k): k is Exclude<Thing['k'], 'gust'> => k !== 'gust');
  const many = (k: Thing['k']) => things.filter((o) => o.k === k).length;
  let last = 0;
  for (const l of line) {
    if (!flat(l)) continue;
    for (let d = CLEAR; d <= l.len - CLEAR; d += 6) {
      const at = l.at + d;
      if (at < 90 || at - last < t.apart || total - at < 70) continue;
      if (posts.some((p) => Math.abs(p.at - at) < CLEAR)) continue;
      const spot = spotAlong(line, at);
      for (const kind of shuffle(rng, kinds).sort((a, b) => many(a) - many(b))) {
        const thing = thingAt(rng, kind, l, spot);
        if (!thing) continue;
        things.push(thing);
        last = at;
        break;
      }
    }
  }
  if (t.things.includes('gust')) {
    // Across the way, on stretches that go somewhere else.
    const windy = shuffle(rng, line.slice(1, -1)).slice(0, Math.ceil(line.length / 4));
    for (const l of windy) {
      const [mx, my] = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2];
      const half = Math.min(45, l.len / 2);
      const way = flat(l) === 'up' ? pick(rng, [1, 3] as const) : pick(rng, [0, 2] as const);
      const wide = Math.abs(l.x1 - l.x0) / l.len;
      const tall = Math.abs(l.y1 - l.y0) / l.len;
      const w = 2 * (half * wide + l.r * tall);
      const h = 2 * (half * tall + l.r * wide);
      things.push({ k: 'gust', x: mx - w / 2, y: my - h / 2, w, h, way, off: nextFloat(rng) });
    }
  }

  // Clocks by the walls, spread along it; from Tier IV in pockets of their own.
  const end = line[line.length - 1]!;
  const pockets: Air[] = [
    { x0: 0, y0: 0, x1: 0, y1: 0, r: t.wall + 6 },
    { x0: end.x1, y0: end.y1, x1: end.x1, y1: end.y1, r: t.wall + 10 },
  ];
  const clocks: Spot[] = [];
  for (let i = 0; i < t.clocks; i++) {
    const [from, to] = [(total * (i + 0.35)) / t.clocks, (total * (i + 0.95)) / t.clocks];
    for (let tries = 0; tries < 400; tries++) {
      // Its own stretch first, then anywhere: every clock has a place.
      const anywhere = tries > 120;
      const at = Math.min(
        total - 60,
        anywhere ? 60 + (total - 120) * nextFloat(rng) : from + (to - from) * nextFloat(rng),
      );
      const left = roll(rng, 0.5) ? 1 : -1;
      const mid = spotAlong(line, at);
      const l = line[mid.leg]!;
      if (at - l.at < 22 || l.at + l.len - at < 22) continue;
      const deep = tier >= 4 ? l.r + 13 : l.r - 10;
      const spot = spotAlong(line, at, left * deep);
      if (things.some((o) => o.k !== 'gust' && near(o, spot, 24))) continue;
      if (clocks.some((c) => Math.abs(c.x - spot.x) + Math.abs(c.y - spot.y) < 70)) continue;
      // Never in the middle of the next stretch, by a turn.
      if (line.some((o) => apartSq(o, spot.x, spot.y) < 144)) continue;
      if (tier >= 4) {
        const wall = spotAlong(line, at, left * (l.r - 8));
        const pocket: Air = { x0: wall.x, y0: wall.y, x1: spot.x, y1: spot.y, r: 12 };
        const clear = [...line.filter((_, k) => k !== mid.leg), ...pockets].every(
          (o) => between(o, pocket) >= o.r + pocket.r + 5,
        );
        if (!clear) continue;
        pockets.push(pocket);
      }
      clocks.push({ x: Math.round(spot.x), y: Math.round(spot.y) });
      break;
    }
  }
  return { legs: line, pockets, things, clocks, posts, total };
}

/** The box a thing stays within, always. */
export function reach(o: Thing): Box {
  if (o.k === 'bird' || o.k === 'swing')
    return { x: o.a.x - 7, y: o.a.y - 5, w: o.b.x - o.a.x + 14, h: o.b.y - o.a.y + 10 };
  if (o.k === 'rock') return { x: o.x - 6, y: o.y0, w: 12, h: o.y1 - o.y0 };
  return o;
}
const near = (o: Thing, p: Spot, by: number): boolean => {
  const b = reach(o);
  return p.x > b.x - by && p.x < b.x + b.w + by && p.y > b.y - by && p.y < b.y + b.h + by;
};
