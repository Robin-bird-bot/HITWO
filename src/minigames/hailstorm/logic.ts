/**
 * Hailstorm (docs/design/48-hikers-games-and-gallery.md, section 9.7): a
 * challenge, Asteroids in a snowy clearing. Snow biomes.
 *
 * - **The hiker stands in the middle;** hailstones drift across and wrap
 *   round the edges. Aim with the pointer (or ← →) and throw snowballs
 *   (click, tap or Space), a moment apart.
 * - **A big stone breaks into two middling ones, those into two small
 *   ones,** and the small ones melt.
 * - **A stone that hits the hiker** costs a heart ([3, 3, 2, 2, 1] by tier),
 *   with a moment safe after.
 * - **Pass:** clear the hail, or still have a heart when the storm passes
 *   ([30–38 s]). One hiker at a time.
 *
 * **Online** (96-online-movement-games.md, section 2) it's one clearing for
 * everyone: a round has a hiker from each player who has one left, side by
 * side, each with their own aim, snowballs and hearts. A stone costs only
 * the hiker it hits; one out of hearts falls and sits out the round, and the
 * hail goes on for the others. More hikers, more hail. A round with one
 * hiker in it is just as on one device.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import {
  allDone,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  turnWord,
  type Turns,
  type TurnWord,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const HS = BALANCE.minigames.hailstorm;
const ONLINE = BALANCE.online.minigames.hailstorm;
export const FIELD = { left: 0, right: 320, top: 22, bottom: 206 };
/** The middle of the clearing: where a hiker alone in it stands. */
export const HERO = { x: 160, y: 116 };

export type Size = 'big' | 'medium' | 'small';
export interface Stone {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: Size;
}
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}
export interface Burst {
  x: number;
  y: number;
  at: number;
  /** Hail that hit a hiker, not a stone breaking. */
  hurt?: true;
}

/** A hiker in the clearing. */
export interface Thrower {
  /** Their player's (0 on one device). */
  seat: number;
  id: string;
  x: number;
  y: number;
  /** Aim, in degrees (0 = right, 90 = down). */
  aim: number;
  /** Hearts left; at 0 they've fallen. */
  hearts: number;
  safeUntil: number;
  lastThrow: number;
}

export interface HailstormState {
  tier: Tier;
  /** Every hiker in it, in line order. */
  order: readonly string[];
  /** Who's in the clearing each round: on one device one hiker, online one from each player who has one left. */
  rounds: readonly (readonly { seat: number; id: string }[])[];
  /** The rounds, by the first hiker in each. */
  turns: Turns;
  /** This round's hikers, in seat order. */
  throwers: readonly Thrower[];
  stones: Stone[];
  balls: Ball[];
  bursts: Burst[];
  clock: number;
  ids: number;
  done: boolean;
  doneAt: number;
  passed: Record<string, boolean>;
  time: number;
  over: boolean;
  rng: RngState;
  /** Custom hikes' Extra Heart: hearts more each turn. */
  extraHearts?: number;
}

/** The hearts each turn starts with. */
export const heartsOf = (s: Pick<HailstormState, 'tier' | 'extraHearts'>): number =>
  HS.tiers[s.tier].hearts + (s.extraHearts ?? 0);

const SPEED: Readonly<Record<Size, number>> = { big: 1, medium: 1.3, small: 1.6 };

/** The big stones a storm starts with, for this many hikers in the clearing. */
export const stonesFor = (tier: Tier, hikers = 1): number =>
  HS.tiers[tier].stones + ONLINE.moreStones * Math.max(0, hikers - 1);

/** How long a storm lasts, for this many hikers in the clearing (s). */
export const stormSec = (tier: Tier, hikers = 1): number =>
  HS.tiers[tier].clockSec + (hikers >= ONLINE.longer.from ? ONLINE.longer.sec : 0);

/** Where this many hikers stand: two side by side, a triangle, or a square, round the middle. */
export function spotsFor(hikers: number): { x: number; y: number }[] {
  const d = ONLINE.apart / 2;
  const { x, y } = HERO;
  if (hikers <= 1) return [HERO];
  if (hikers === 2)
    return [
      { x: x - d, y },
      { x: x + d, y },
    ];
  if (hikers === 3) {
    // All three as far apart; the middle of the triangle is the clearing's.
    const down = d / Math.sqrt(3);
    return [
      { x: x - d, y: y + down },
      { x, y: y - 2 * down },
      { x: x + d, y: y + down },
    ];
  }
  return [
    { x: x - d, y: y - d },
    { x: x + d, y: y - d },
    { x: x - d, y: y + d },
    { x: x + d, y: y + d },
  ];
}

function storm(rng: RngState, tier: Tier, ids: number, hikers: number): Stone[] {
  const t = HS.tiers[tier];
  const n = stonesFor(tier, hikers);
  return Array.from({ length: n }, (_, k) => {
    // Round the edge, well away from the hikers.
    const a = (k / n) * Math.PI * 2 + nextFloat(rng) * 0.8;
    const dir = nextFloat(rng) * Math.PI * 2;
    return {
      id: ids + k,
      x: HERO.x + Math.cos(a) * 150,
      y: HERO.y + Math.sin(a) * 86,
      vx: Math.cos(dir) * t.speed,
      vy: Math.sin(dir) * t.speed,
      size: 'big' as const,
    };
  });
}

/** Who's in each round: online, each player's 1st hiker together, then each one's 2nd, and so on. */
function roundsOf(
  order: readonly string[],
  seats?: Readonly<Record<string, number>>,
): { seat: number; id: string }[][] {
  if (!seats) return order.map((id) => [{ seat: 0, id }]);
  const lines = seatsIn(seats).map((seat) => ({
    seat,
    ids: order.filter((id) => seats[id] === seat),
  }));
  const most = Math.max(0, ...lines.map((l) => l.ids.length));
  return Array.from({ length: most }, (_, k) =>
    lines.flatMap(({ seat, ids }) => (ids[k] ? [{ seat, id: ids[k] }] : [])),
  );
}

/** A round's hikers, at their spots with all their hearts. Each keeps the aim and the wait of their player's last. */
function goIn(
  s: Pick<HailstormState, 'tier' | 'extraHearts'>,
  round: HailstormState['rounds'][number] = [],
  before: readonly Thrower[] = [],
): Thrower[] {
  const spots = spotsFor(round.length);
  return round.map(({ seat, id }, k) => {
    const was = before.find((t) => t.seat === seat);
    return {
      seat,
      id,
      ...spots[k]!,
      aim: was?.aim ?? -90,
      hearts: heartsOf(s),
      safeUntil: 0,
      lastThrow: was?.lastThrow ?? -9,
    };
  });
}

export function newHailstorm(
  options: {
    tier: Tier;
    extraLives?: number;
    /** Online: each hiker's player's seat. */
    seats?: Readonly<Record<string, number>>;
  },
  order: readonly string[],
  seed: number,
): HailstormState {
  const rng = seedRng(seed);
  const { tier } = options;
  const extra = options.extraLives ? { extraHearts: options.extraLives } : {};
  const rounds = roundsOf(order, options.seats);
  const hikers = rounds[0]?.length ?? 1;
  return {
    tier,
    order,
    rounds,
    turns: newTurns(rounds.map((r) => r[0]!.id)),
    throwers: goIn({ tier, ...extra }, rounds[0]),
    stones: storm(rng, tier, 0, hikers),
    balls: [],
    bursts: [],
    ...extra,
    clock: stormSec(tier, hikers),
    ids: stonesFor(tier, hikers),
    done: false,
    doneAt: 0,
    passed: {},
    time: 0,
    over: rounds.length === 0,
    rng,
  };
}

/** This player's hiker in the clearing, if they have one this round. */
export const throwerOf = (s: Pick<HailstormState, 'throwers'>, seat = 0): Thrower | undefined =>
  s.throwers.find((t) => t.seat === seat);

/** Whether a hiker's still up. */
export const standing = (t: Thrower): boolean => t.hearts > 0;

const withThrower = (s: HailstormState, seat: number, to: Partial<Thrower>): HailstormState => ({
  ...s,
  throwers: s.throwers.map((t) => (t.seat === seat ? { ...t, ...to } : t)),
});

const wrap = (v: number, lo: number, hi: number) =>
  v < lo ? v + (hi - lo) : v >= hi ? v - (hi - lo) : v;

export function setAim(s: HailstormState, deg: number, seat = 0): HailstormState {
  return s.over || !throwerOf(s, seat) ? s : withThrower(s, seat, { aim: deg });
}

/** Turns a player's hiker by this many degrees. */
export function turnBy(s: HailstormState, deg: number, seat = 0): HailstormState {
  const t = throwerOf(s, seat);
  return t ? setAim(s, t.aim + deg, seat) : s;
}

export function aimAt(s: HailstormState, x: number, y: number, seat = 0): HailstormState {
  const t = throwerOf(s, seat);
  return t ? setAim(s, (Math.atan2(y - t.y, x - t.x) * 180) / Math.PI, seat) : s;
}

export function throwBall(s: HailstormState, seat = 0): HailstormState {
  const t = throwerOf(s, seat);
  if (!t || !standing(t)) return s;
  if (s.over || !playing(s.turns) || s.done || s.time - t.lastThrow < HS.coolSec) return s;
  const a = (t.aim * Math.PI) / 180;
  const ball = {
    x: t.x + Math.cos(a) * 8,
    y: t.y + Math.sin(a) * 8,
    vx: Math.cos(a) * HS.ballSpeed,
    vy: Math.sin(a) * HS.ballSpeed,
    life: 1.1,
  };
  return { ...withThrower(s, seat, { lastThrow: s.time }), balls: [...s.balls, ball] };
}

/** The storm's over for this round: whoever's still up passes. */
const finish = (s: HailstormState): HailstormState => ({
  ...s,
  done: true,
  doneAt: s.time,
  passed: { ...s.passed, ...Object.fromEntries(s.throwers.map((t) => [t.id, standing(t)])) },
});

function nextRound(s: HailstormState): HailstormState {
  const turns = endTurn(s.turns, s.passed[s.turns.order[s.turns.at]!] ?? false);
  if (allDone(turns)) return { ...s, turns, over: true };
  const rng: RngState = [...s.rng];
  const round = s.rounds[turns.at]!;
  return {
    ...s,
    rng,
    turns,
    throwers: goIn(s, round, s.throwers),
    stones: storm(rng, s.tier, s.ids, round.length),
    ids: s.ids + stonesFor(s.tier, round.length),
    balls: [],
    bursts: [],
    clock: stormSec(s.tier, round.length),
    done: false,
  };
}

export function tick(s0: HailstormState, dt: number): HailstormState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.done) return s.time - s.doneAt >= 1.5 ? nextRound(s) : s;
  const rng: RngState = [...s.rng];
  let { ids } = s;
  const bursts = s.bursts.filter((b) => s.time - b.at < 0.6);
  let stones = s.stones.map((st) => ({
    ...st,
    x: wrap(st.x + st.vx * dt, FIELD.left, FIELD.right),
    y: wrap(st.y + st.vy * dt, FIELD.top, FIELD.bottom),
  }));
  const balls: Ball[] = [];
  for (const b0 of s.balls) {
    const b = { ...b0, x: b0.x + b0.vx * dt, y: b0.y + b0.vy * dt, life: b0.life - dt };
    if (b.life <= 0 || b.x < 0 || b.x > 320 || b.y < FIELD.top || b.y > FIELD.bottom) continue;
    const hit = stones.find((st) => Math.hypot(st.x - b.x, st.y - b.y) <= HS.radius[st.size] + 2);
    if (!hit) {
      balls.push(b);
      continue;
    }
    bursts.push({ x: hit.x, y: hit.y, at: s.time });
    stones = stones.filter((st) => st.id !== hit.id);
    if (hit.size !== 'small') {
      const size: Size = hit.size === 'big' ? 'medium' : 'small';
      const base = Math.atan2(hit.vy, hit.vx);
      const speed = HS.tiers[s.tier].speed * SPEED[size];
      for (const turn of [-0.6, 0.6]) {
        const a = base + turn + (nextFloat(rng) - 0.5) * 0.3;
        stones.push({
          id: ids++,
          x: hit.x,
          y: hit.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size,
        });
      }
    }
  }
  // Each hiker's own hearts, and their own moment safe after.
  const throwers = s.throwers.map((t) => {
    if (!standing(t) || s.time < t.safeUntil) return t;
    if (!stones.some((st) => Math.hypot(st.x - t.x, st.y - t.y) <= HS.radius[st.size] + 6))
      return t;
    bursts.push({ x: t.x, y: t.y, at: s.time, hurt: true });
    return { ...t, hearts: t.hearts - 1, safeUntil: s.time + HS.safeSec };
  });
  const out = { ...s, rng, ids, stones, balls, bursts, throwers, clock: s.clock - dt };
  return !throwers.some(standing) || !stones.length || out.clock <= 0 ? finish(out) : out;
}

/** What the bottom bar says for a hiker. */
export function hailWord(s: HailstormState, id: string): TurnWord {
  if (s.over) return s.passed[id] ? 'PASSED' : 'FAILED';
  const t = s.throwers.find((x) => x.id === id);
  // One who's fallen is done, while the hail goes on for the others.
  if (t && !s.done && s.throwers.length > 1) return standing(t) ? 'NOW' : 'DONE';
  return t ? turnWord(s.turns, s.turns.order[s.turns.at]!) : id in s.passed ? 'DONE' : 'WAITING';
}

/** What a player does: turns to an angle, and maybe throws there. */
export interface HailstormAct {
  aim: number;
  throw?: true;
}

/** Online: one clearing, kept in step (`src/minigames/shared.ts`). */
export const HAILSTORM_RULES: SharedRules<HailstormState, HailstormAct> = {
  sec: 1 / 120,
  step: tick,
  act: (s, a, seat) => {
    if (!Number.isFinite(a.aim)) return s;
    const aimed = setAim(s, a.aim, seat);
    return a.throw ? throwBall(aimed, seat) : aimed;
  },
  over: (s) => s.over,
};

export const result = (s: HailstormState): MinigameResult =>
  quickResult(s.order, (id) => s.passed[id] === true);
