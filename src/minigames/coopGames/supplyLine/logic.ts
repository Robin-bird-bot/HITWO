/**
 * Supply Line (89-co-op-games.md, section 6), from Two-Axis Taxi. The basket
 * rides through a canyon to camp, and each player steers only their own
 * directions. Pure: every device flies the same basket.
 *
 * - Holding a direction speeds the basket up that way; it slows down when
 *   they let go. Opposite ways held together cancel out.
 * - Touching a wall or something in the way is a bump, and it bounces off.
 *   Three send it back to the last post. The count clears at each post.
 * - A clock adds time. One that's taken stays taken.
 * - It's in when it reaches camp before time runs out.
 */
import { BALANCE } from '../../../config/balance';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import type { Way } from '../walk';
import { apartSq, makeCourse, spotAlong, type Box, type Course, type Thing } from './course';

const SL = BALANCE.coopGames.supplyLine;

/** Who steers what, by place in line (section 6.1). */
const JOBS: Readonly<Record<number, readonly (readonly Way[])[]>> = {
  2: [
    [0, 2],
    [3, 1],
  ],
  3: [[0], [2], [3, 1]],
  4: [[0], [2], [3], [1]],
};
export const waysFor = (players: number, place: number): readonly Way[] =>
  JOBS[players]?.[place] ?? [];

export interface SupplyState {
  tier: Tier;
  course: Course;
  time: number;
  left: number;
  total: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** What each place is holding. */
  held: readonly (readonly Way[])[];
  /** How far along it is, and on which leg. */
  at: number;
  leg: number;
  /** The last post reached. */
  post: number;
  bumps: number;
  /** Bumps in all, and when and where the last one was. */
  hits: number;
  hitAt: number;
  hitX: number;
  hitY: number;
  /** When it last touched something, counted or not. */
  touched: number;
  /** On its way back to a post: where from, and how long it's taken (s). */
  back: { x: number; y: number; t: number } | null;
  /** Trips back so far. */
  backs: number;
  /** Which clocks are taken, and when the last one was. */
  taken: readonly boolean[];
  clockAt: number;
  end: 'camp' | 'time' | null;
  endLeft: number;
  over: boolean;
}

export interface SupplyAct {
  k: 'hold';
  ways: readonly Way[];
}

/** The clock, with a testing-tab setting and Prepare's Food. */
export const supplySec = (tier: Tier, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', SL.tiers[tier].sec) + prep(settings, 'prep.extraSec');

export function newSupply(
  tier: Tier,
  players: number,
  seed: number,
  settings?: MinigameSettings,
): SupplyState {
  return supplyOn(makeCourse(tier, seed), tier, players, supplySec(tier, settings));
}

export const supplyOn = (
  course: Course,
  tier: Tier,
  players: number,
  sec: number,
): SupplyState => ({
  tier,
  course,
  time: 0,
  left: sec,
  total: sec,
  x: course.posts[0]!.x,
  y: course.posts[0]!.y,
  vx: 0,
  vy: 0,
  held: Array.from({ length: players }, () => []),
  at: 0,
  leg: 0,
  post: 0,
  bumps: 0,
  hits: 0,
  hitAt: -9,
  hitX: 0,
  hitY: 0,
  touched: -9,
  back: null,
  backs: 0,
  taken: course.clocks.map(() => false),
  clockAt: -9,
  end: null,
  endLeft: 0,
  over: false,
});

export const passed = (s: SupplyState): boolean => s.end === 'camp';
/** How far it's come, and the whole way, in meters. */
export const metersIn = (s: SupplyState): number =>
  s.end === 'camp' ? metersOf(s) : Math.min(metersOf(s) - 1, Math.floor(s.at / SL.perM));
export const metersOf = (s: SupplyState): number => Math.round(s.course.total / SL.perM);

/** Where it is in its turn (0 to 1). */
const phase = (time: number, sec: number, off: number): number => {
  const p = time / sec + off;
  return p - Math.floor(p);
};
/** There and back, easing at both ends (0 to 1). */
const sway = (p: number): number => {
  const t = p < 0.5 ? p * 2 : 2 - p * 2;
  return t * t * (3 - 2 * t);
};

/** Is the rock falling, the water pouring, the wind blowing? How far through it (0 to 1), or null. */
export function during(o: Thing, time: number): number | null {
  const [p, on] =
    o.k === 'rock'
      ? [phase(time, SL.rock.sec, o.off), SL.rock.falling]
      : o.k === 'waterfall'
        ? [phase(time, SL.waterfall.sec, o.off), SL.waterfall.pouring]
        : o.k === 'gust'
          ? [phase(time, SL.gust.sec, o.off), SL.gust.blowing]
          : [0, 1];
  return p < on ? p / on : null;
}
/** About to: this long before it starts (0 to 1 through the wait's last bit), for its warning. */
export function soon(o: Thing, time: number, sec = 0.7): boolean {
  return during(o, time) === null && during(o, time + sec) !== null;
}

/** What it's touching now, or null when it isn't in the way. */
export function boxNow(o: Thing, time: number): Box | null {
  switch (o.k) {
    case 'branch':
      return o;
    case 'bird':
    case 'swing': {
      const p = sway(phase(time, o.k === 'bird' ? SL.bird.sec : SL.swing.sec, o.off));
      const x = o.a.x + (o.b.x - o.a.x) * p;
      const y = o.a.y + (o.b.y - o.a.y) * p;
      return o.k === 'bird'
        ? { x: x - 4, y: y - 2, w: 8, h: 4 }
        : { x: x - 7, y: y - 4, w: 14, h: 8 };
    }
    case 'rock': {
      const p = during(o, time);
      return p === null ? null : { x: o.x - 4, y: o.y0 + (o.y1 - o.y0) * p * p - 4, w: 8, h: 8 };
    }
    case 'waterfall': {
      const p = during(o, time);
      // It comes down over the first part of a pour.
      return p === null ? null : { ...o, h: o.h * Math.min(1, p * 5) };
    }
    case 'gust':
      return null;
  }
}

const touches = (x: number, y: number, b: Box): boolean =>
  x + SL.half > b.x && x - SL.half < b.x + b.w && y + SL.half > b.y && y - SL.half < b.y + b.h;

/** Is this spot in the canyon's open air? */
function open(s: SupplyState, x: number, y: number): boolean {
  const { legs, pockets } = s.course;
  for (let i = Math.max(0, s.leg - 2); i <= s.leg + 2 && i < legs.length; i++)
    if (apartSq(legs[i]!, x, y) <= legs[i]!.r * legs[i]!.r) return true;
  return pockets.some((p) => apartSq(p, x, y) <= p.r * p.r);
}

/** Room for the basket here: clear of the rock, and of branches. */
export function fits(s: SupplyState, x: number, y: number): boolean {
  const h = SL.half;
  return (
    open(s, x - h, y - h) &&
    open(s, x + h, y - h) &&
    open(s, x - h, y + h) &&
    open(s, x + h, y + h) &&
    !s.course.things.some((o) => o.k === 'branch' && touches(x, y, o))
  );
}

/**
 * A direction's speed after this long, held one way (`a`: −1, 0 or 1). In a
 * gust (`wind`: −1 or 1) it drifts with the wind when it's not held.
 */
function pushed(v: number, a: number, wind: number, dt: number): number {
  const top = SL.speed;
  if (a) {
    const by = a * (v * a < 0 ? SL.brake : SL.accel) + wind * SL.gust.push;
    return Math.max(-top, Math.min(top, v + by * dt));
  }
  const to = wind * SL.gust.speed;
  const less = SL.slow * dt;
  return Math.abs(v - to) <= less ? to : v + Math.sign(to - v) * less;
}

/** A touch: a bump, unless it's the same one as a moment ago. */
function touch(s: SupplyState, x: number, y: number): SupplyState {
  const same = s.time - s.touched < SL.againSec;
  const now = { ...s, touched: s.time };
  if (same) return now;
  const bumps = s.bumps + 1;
  return {
    ...now,
    bumps,
    hits: s.hits + 1,
    hitAt: s.time,
    hitX: x,
    hitY: y,
    ...(bumps >= SL.bumps
      ? { back: { x: s.x, y: s.y, t: 0 }, backs: s.backs + 1, vx: 0, vy: 0 }
      : {}),
  };
}

function ride(was: SupplyState, dt: number): SupplyState {
  const post = was.course.posts[was.post]!;
  if (was.back) {
    // Hauled back to the post, and off again from there.
    const t = was.back.t + dt / SL.backSec;
    if (t < 1) return { ...was, back: { ...was.back, t }, ...hauled(was.back, post, t) };
    return {
      ...was,
      back: null,
      bumps: 0,
      x: post.x,
      y: post.y,
      at: post.at,
      leg: spotAlong(was.course.legs, post.at).leg,
      touched: was.time,
    };
  }
  let s = was;
  const holding = (way: Way) => (s.held.some((ways) => ways.includes(way)) ? 1 : 0);
  let [windX, windY] = [0, 0];
  for (const o of s.course.things) {
    if (o.k !== 'gust' || during(o, s.time) === null) continue;
    if (s.x < o.x || s.x > o.x + o.w || s.y < o.y || s.y > o.y + o.h) continue;
    if (o.way === 1 || o.way === 3) windX = o.way === 1 ? 1 : -1;
    else windY = o.way === 2 ? 1 : -1;
  }
  let vx = pushed(s.vx, holding(1) - holding(3), windX, dt);
  let vy = pushed(s.vy, holding(2) - holding(0), windY, dt);

  let [x, y] = [s.x, s.y];
  if (fits(s, x + vx * dt, y)) x += vx * dt;
  else {
    s = touch(s, x + Math.sign(vx) * SL.half, y);
    vx *= -SL.bounce;
  }
  if (!s.back) {
    if (fits(s, x, y + vy * dt)) y += vy * dt;
    else {
      s = touch(s, x, y + Math.sign(vy) * SL.half);
      vy *= -SL.bounce;
    }
  }
  if (!s.back)
    for (const o of s.course.things) {
      if (o.k === 'branch' || o.k === 'gust') continue;
      const b = boxNow(o, s.time);
      if (!b || !touches(x, y, b)) continue;
      const fresh = s.time - s.touched >= SL.againSec;
      s = touch(s, Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, Math.min(b.y + b.h, y)));
      if (fresh && !s.back) {
        // Knocked away from it, along whichever way is shorter.
        const [ox, oy] = [x - (b.x + b.w / 2), y - (b.y + b.h / 2)];
        const knock = SL.speed * SL.bounce;
        if (o.k !== 'waterfall' && Math.abs(oy) / b.h > Math.abs(ox) / b.w)
          vy = oy < 0 ? -knock : knock;
        else vx = ox < 0 ? -knock : knock;
      }
      break;
    }
  if (s.back) return { ...s, x, y, vx: 0, vy: 0 };

  // Where that is along the course: only the legs next to the last one count.
  const { legs, posts, clocks } = s.course;
  let leg = s.leg;
  let least = Infinity;
  for (let i = Math.max(0, s.leg - 1); i <= s.leg + 1 && i < legs.length; i++) {
    const d = apartSq(legs[i]!, x, y);
    if (d < least) [leg, least] = [i, d];
  }
  const l = legs[leg]!;
  const along = ((x - l.x0) * (l.x1 - l.x0) + (y - l.y0) * (l.y1 - l.y0)) / l.len;
  const at = l.at + Math.max(0, Math.min(l.len, along));
  s = { ...s, x, y, vx, vy, leg, at };

  const next = posts[s.post + 1];
  if (next && at >= next.at) s = { ...s, post: s.post + 1, bumps: 0 };
  const near = SL.half + 5;
  clocks.forEach((c, i) => {
    if (s.taken[i] || Math.abs(c.x - x) > near || Math.abs(c.y - y) > near) return;
    s = {
      ...s,
      taken: s.taken.map((t, k) => t || k === i),
      left: s.left + SL.clockSec,
      clockAt: s.time,
    };
  });
  return s;
}

/** On its way back to a post: quick in the middle. */
const hauled = (from: { x: number; y: number }, to: { x: number; y: number }, t: number) => {
  const e = t * t * (3 - 2 * t);
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
};

export function step(s: SupplyState, dt: number): SupplyState {
  if (s.over) return s;
  const time = s.time + dt;
  if (s.end) {
    const endLeft = s.endLeft - dt;
    return { ...s, time, endLeft, over: endLeft <= 0 };
  }
  const now = ride({ ...s, time, left: s.left - dt }, dt);
  if (now.at >= now.course.total - 6)
    return { ...now, end: 'camp', endLeft: SL.doneSec, left: Math.max(0, now.left) };
  if (now.left <= 0) return { ...now, left: 0, end: 'time', endLeft: SL.answerSec };
  return now;
}

export function act(s: SupplyState, a: SupplyAct, place: number): SupplyState {
  const mine = waysFor(s.held.length, place);
  const ways = mine.filter((w) => a.ways.includes(w));
  const was = s.held[place];
  if (s.end || !was || was.join() === ways.join()) return s;
  return { ...s, held: s.held.map((h, i) => (i === place ? ways : h)) };
}

export const SUPPLY_RULES: CoopRules<SupplyState, SupplyAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
