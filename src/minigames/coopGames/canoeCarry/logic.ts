/**
 * Canoe Carry's rules (89-co-op-games.md, section 10): each player walks
 * their own end of a canoe up to the lake. The canoe keeps its length:
 * pulling away drags the other end along (slower than carrying it), pushing
 * closer is blocked, and it turns between them. A bump scratches it, and the
 * [5]th cracks it. Four carry a corner each and can tip it; a third walks in
 * the middle and halves every scratch while they keep up.
 */
import { BALANCE } from '../../../config/balance';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { STEP, type Spot, type Way } from '../walk';
import { makeCourse, nearest, WIDE, type Course, type Gully } from './course';

const CC = BALANCE.coopGames.canoeCarry;

export interface CanoeState {
  tier: Tier;
  course: Course;
  players: number;
  front: Spot;
  back: Spot;
  /** The third player of three: they walk on their own, by the canoe's middle. */
  middle: Spot | null;
  /** The ways each player holds, the newest first. */
  held: readonly (readonly Way[])[];
  /** Halves, with someone in the middle. */
  scratches: number;
  /** The last scratch: where, and when. */
  hit: { x: number; y: number; at: number } | null;
  /** What it's against, and until when that's the same bump. */
  touching: readonly (readonly [thing: number, until: number])[];
  /** The rolling rocks that broke on it: the gully's number × 1000, and the rock's. */
  broken: readonly number[];
  /** When each player last pressed LIFT. */
  pressed: readonly (number | null)[];
  /** The logs they've lifted it over, and when the last one was. */
  lifted: number;
  liftedAt: number | null;
  /** Four players: how far it's tipping (1 tips it), and when it last did. */
  tip: number;
  tippedAt: number | null;
  time: number;
  left: number;
  total: number;
  end: { won: boolean; cracked: boolean; at: number } | null;
  /** The look at how it ended is over too. */
  over: boolean;
}
export type CanoeAct = { k: 'hold'; ways: readonly Way[] } | { k: 'lift' };

/** Whose end is whose: the 3rd and 4th have the right corners (or the 3rd the middle, of three). */
export const isFront = (players: number, place: number): boolean =>
  place === 0 || (players === 4 && place === 2);
export const isMiddle = (players: number, place: number): boolean => players === 3 && place === 2;

/** What each one's called. */
export const canoeJobs = (players: number): string[] =>
  ['FRONT', 'BACK', players === 3 ? 'MIDDLE' : 'FRONT RIGHT', 'BACK RIGHT'].slice(0, players);

export const canoeSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  CC.tiers[tier].sec + (Number(settings['prep.extraSec']) || 0);

export function newCanoe(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): CanoeState {
  const course = makeCourse(tier, seed);
  const [{ x, y }] = course.way as [Spot];
  const sec = canoeSec(tier, settings);
  return {
    tier,
    course,
    players,
    front: { x, y },
    back: { x, y: y + CC.long },
    middle: players === 3 ? { x, y: y + CC.long / 2 } : null,
    held: Array.from({ length: players }, () => []),
    scratches: 0,
    hit: null,
    touching: [],
    broken: [],
    pressed: Array.from({ length: players }, () => null),
    lifted: 0,
    liftedAt: null,
    tip: 0,
    tippedAt: null,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}
export const passed = (s: CanoeState): boolean => !!s.end?.won;

/** Which way the ways held go, one long at most. */
export function heading(ways: readonly Way[]): Spot {
  let [x, y] = [0, 0];
  for (const way of [0, 1, 2, 3] as const) {
    const k = ways.indexOf(way);
    const o = ways.indexOf(((way + 2) % 4) as Way);
    // Two that cancel out: the newer one counts.
    if (k < 0 || (o >= 0 && o < k)) continue;
    x += STEP[way]![0];
    y += STEP[way]![1];
  }
  return x && y ? { x: x * Math.SQRT1_2, y: y * Math.SQRT1_2 } : { x, y };
}

/** The rocks rolling down a gully now: each one's number and x. */
export function rolling(g: Gully, tier: Tier, time: number): { n: number; x: number }[] {
  const every = CC.rolling.everySec[tier - 1]!;
  const speed = CC.rolling.speed;
  const out: { n: number; x: number }[] = [];
  const last = Math.floor((time - g.first) / every);
  for (let n = last; n >= 0; n--) {
    const gone = (time - g.first - n * every) * speed - CC.rolling.r * 2;
    if (gone > WIDE + CC.rolling.r * 4) break;
    out.push({ n, x: g.way > 0 ? gone : WIDE - gone });
  }
  return out;
}

export const middleOf = (s: Pick<CanoeState, 'front' | 'back'>): Spot => ({
  x: (s.front.x + s.back.x) / 2,
  y: (s.front.y + s.back.y) / 2,
});
/** The middle carrier has hold of it. */
export function steady(s: CanoeState): boolean {
  if (!s.middle) return false;
  const m = middleOf(s);
  const [dx, dy] = [s.middle.x - m.x, s.middle.y - m.y];
  return dx * dx + dy * dy <= CC.middleReach ** 2;
}
/** The log it's resting on, waiting to be lifted over. */
export function onLog(s: CanoeState): number | null {
  const y = s.course.logs[s.lifted];
  return y !== undefined && Math.min(s.front.y, s.back.y) <= y - CC.logReach + 1 ? y : null;
}
/** Being carried over the last log they lifted it for. */
export function isUp(s: CanoeState): boolean {
  const y = s.course.logs[s.lifted - 1];
  return y !== undefined && s.liftedAt !== null && Math.max(s.front.y, s.back.y) > y - CC.half;
}

/** The canoe keeps its length: how fast each end goes along it. */
export function along(a: number, b: number): [number, number] {
  if (a === b) return [a, b];
  if (a > b) {
    // Coming apart: whoever pulls drags the other along, and two pulling get nowhere.
    if (a > 0 && b < 0) return [(a + b) / 2, (a + b) / 2];
    // Someone who's carrying the same way loses less than someone standing still.
    const [pull, other] = a > 0 ? [a, b] : [b, a];
    const with_ = Math.max(0, Math.min(1, other / pull));
    const v = pull * (CC.dragging + (1 - CC.dragging) * with_);
    return [v, v];
  }
  // Coming closer: blocked, or no faster than the one in front of them.
  if (a < 0 && b > 0) return [0, 0];
  const v = Math.abs(a) < Math.abs(b) ? a : b;
  return [v, v];
}

/** Both ends moved so the canoe's length is right again, its middle where it was. */
function stiff(a: Spot, b: Spot): [Spot, Spot] {
  const [dx, dy] = [a.x - b.x, a.y - b.y];
  const n = Math.sqrt(dx * dx + dy * dy) || 1;
  const k = (CC.long - n) / 2 / n;
  return [
    { x: a.x + dx * k, y: a.y + dy * k },
    { x: b.x - dx * k, y: b.y - dy * k },
  ];
}

interface Bump extends Spot {
  thing: number;
}
/** Out of everything it's in, and what that was. */
function pushOut(s: CanoeState, front: Spot, back: Spot): { a: Spot; b: Spot; bumps: Bump[] } {
  let [a, b] = [front, back];
  const bumps = new Map<number, Bump>();
  const log = s.course.logs[s.lifted];
  const floor = log === undefined ? -Infinity : log - CC.logReach;
  const near = s.course.things
    .map((o, thing) => ({ ...o, thing }))
    .filter((o) => o.y > Math.min(a.y, b.y) - 24 && o.y < Math.max(a.y, b.y) + 24);
  for (let round = 0; round < 4; round++) {
    for (const o of near) {
      const { t, far } = nearest(b, a, o);
      const deep = o.r + CC.half - far;
      if (deep <= 0) continue;
      const at = { x: b.x + (a.x - b.x) * t, y: b.y + (a.y - b.y) * t };
      const n = far > 1e-6 ? { x: (at.x - o.x) / far, y: (at.y - o.y) / far } : { x: 0, y: 1 };
      bumps.set(o.thing, { thing: o.thing, x: o.x + n.x * o.r, y: o.y + n.y * o.r });
      // The end nearer to it moves more, so it turns off it.
      const k = deep / (t * t + (1 - t) * (1 - t));
      a = { x: a.x + n.x * k * t, y: a.y + n.y * k * t };
      b = { x: b.x + n.x * k * (1 - t), y: b.y + n.y * k * (1 - t) };
    }
    const inside = (p: Spot): Spot => ({
      x: Math.max(CC.half + 1, Math.min(WIDE - CC.half - 1, p.x)),
      y: Math.max(floor, Math.min(s.course.h + CC.long + 14, p.y)),
    });
    [a, b] = stiff(inside(a), inside(b));
  }
  return { a, b, bumps: [...bumps.values()] };
}

/** A walker on their own, round what's in the way. */
function walkMiddle(s: CanoeState, ways: readonly Way[], dt: number): Spot {
  const v = heading(ways);
  let p = {
    x: Math.max(6, Math.min(WIDE - 6, s.middle!.x + v.x * CC.middleSpeed * dt)),
    y: Math.min(s.course.h + CC.long, s.middle!.y + v.y * CC.middleSpeed * dt),
  };
  for (const o of s.course.things) {
    if (Math.abs(o.y - p.y) > 20) continue;
    const [dx, dy] = [p.x - o.x, p.y - o.y];
    const d = Math.sqrt(dx * dx + dy * dy);
    const room = o.r + 4;
    if (d < room && d > 1e-6) p = { x: o.x + (dx / d) * room, y: o.y + (dy / d) * room };
  }
  return p;
}

function step(was: CanoeState, dt: number): CanoeState {
  const time = was.time + dt;
  if (was.end)
    return { ...was, time, over: time >= was.end.at + (was.end.won ? CC.doneSec : CC.answerSec) };
  let s: CanoeState = { ...was, time, left: Math.max(0, was.left - dt) };

  const down = s.tippedAt !== null && time < s.tippedAt + CC.tip.downSec;
  const v = s.held.map((ways) => (down ? { x: 0, y: 0 } : heading(ways)));
  const mean = (p: Spot, q: Spot): Spot => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const four = s.players === 4;
  const vf = four ? mean(v[0]!, v[2]!) : v[0]!;
  const vb = four ? mean(v[1]!, v[3]!) : v[1]!;

  // Along the canoe they go as one; across it each end is its player's.
  const ux = (s.front.x - s.back.x) / CC.long;
  const uy = (s.front.y - s.back.y) / CC.long;
  const [fa, ba] = along(vf.x * ux + vf.y * uy, vb.x * ux + vb.y * uy);
  const [fx, bx] = [vf.x * -uy + vf.y * ux, vb.x * -uy + vb.y * ux];
  const far = CC.speed * dt;
  const front = {
    x: s.front.x + (ux * fa - uy * fx) * far,
    y: s.front.y + (uy * fa + ux * fx) * far,
  };
  const back = {
    x: s.back.x + (ux * ba - uy * bx) * far,
    y: s.back.y + (uy * ba + ux * bx) * far,
  };
  const { a, b, bumps } = pushOut(s, front, back);
  s = { ...s, front: a, back: b };
  if (s.middle) s = { ...s, middle: walkMiddle(s, down ? [] : s.held[2]!, dt) };

  // Rocks that rolled into it break on it.
  s.course.gullies.forEach((g, i) => {
    if (g.y < Math.min(a.y, b.y) - 20 || g.y > Math.max(a.y, b.y) + 20) return;
    for (const k of rolling(g, s.tier, time)) {
      const id = i * 1000 + k.n;
      if (s.broken.includes(id)) continue;
      if (nearest(b, a, { x: k.x, y: g.y }).far >= CC.rolling.r + CC.half) continue;
      bumps.push({ thing: -1 - id, x: k.x, y: g.y });
      s = { ...s, broken: [...s.broken, id] };
    }
  });

  // A bump's one bump until it's come off, and nothing scratches it again right away.
  const still = s.touching.filter(([, until]) => until > time);
  const same = new Set(still.map(([thing]) => thing));
  const fresh = bumps.find((o) => !same.has(o.thing));
  const until = time + CC.sameSec;
  s = {
    ...s,
    touching: [
      ...still.filter(([thing]) => !bumps.some((o) => o.thing === thing)),
      ...bumps.map((o) => [o.thing, until] as const),
    ],
  };
  if (fresh && (!s.hit || time >= s.hit.at + CC.safeSec)) s = scratch(s, fresh);

  // Four of them pulling its sides apart tip it.
  if (four && !down) {
    const [lx, ly] = [uy, -ux];
    const pull = [v[0]!, v[1]!].reduce((n, p) => n + p.x * lx + p.y * ly, 0) / 2;
    const push = [v[2]!, v[3]!].reduce((n, p) => n + p.x * lx + p.y * ly, 0) / 2;
    const gap = pull - push;
    const tip =
      gap > CC.tip.from
        ? s.tip + (gap * dt) / CC.tip.sec
        : Math.max(0, s.tip - dt / CC.tip.settleSec);
    s = tip >= 1 ? scratch({ ...s, tip: 0, tippedAt: time }, middleOf(s)) : { ...s, tip };
  }

  // Resting on a log: everyone's LIFT, near enough together.
  if (onLog(s) !== null) {
    const window = s.players > 2 ? CC.liftMoreSec : CC.liftSec;
    const has = s.pressed.filter((_, i) => !isMiddle(s.players, i) || steady(s));
    if (has.every((t) => t !== null && t >= time - window - 1e-6))
      s = { ...s, lifted: s.lifted + 1, liftedAt: time, pressed: s.pressed.map(() => null) };
  }

  if (Math.min(s.front.y, s.back.y) <= -CC.lakeIn)
    return { ...s, end: { won: true, cracked: false, at: time } };
  if (s.scratches >= CC.scratches) return { ...s, end: { won: false, cracked: true, at: time } };
  return s.left <= 0 ? { ...s, end: { won: false, cracked: false, at: time } } : s;
}
const scratch = (s: CanoeState, p: Spot): CanoeState => ({
  ...s,
  hit: { x: p.x, y: p.y, at: s.time },
  scratches: Math.min(CC.scratches, s.scratches + (steady(s) ? 0.5 : 1)),
});

function act(s: CanoeState, a: CanoeAct, place: number): CanoeState {
  if (s.end || place >= s.players) return s;
  if (a.k === 'lift') return { ...s, pressed: s.pressed.map((t, i) => (i === place ? s.time : t)) };
  if (a.ways.join() === s.held[place]!.join()) return s;
  return { ...s, held: s.held.map((w, i) => (i === place ? [...a.ways] : w)) };
}

export const CANOE_RULES: CoopRules<CanoeState, CanoeAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
