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
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const HS = BALANCE.minigames.hailstorm;
export const FIELD = { left: 0, right: 320, top: 22, bottom: 206 };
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
}

export interface HailstormState {
  tier: Tier;
  turns: Turns;
  stones: Stone[];
  balls: Ball[];
  bursts: Burst[];
  /** Aim, in degrees (0 = right, 90 = down). */
  aim: number;
  hearts: number;
  safeUntil: number;
  lastThrow: number;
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

function storm(rng: RngState, tier: Tier, ids: number): Stone[] {
  const t = HS.tiers[tier];
  return Array.from({ length: t.stones }, (_, k) => {
    // Round the edge, well away from the hiker.
    const a = (k / t.stones) * Math.PI * 2 + nextFloat(rng) * 0.8;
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

export function newHailstorm(
  options: { tier: Tier; extraLives?: number },
  order: readonly string[],
  seed: number,
): HailstormState {
  const rng = seedRng(seed);
  const t = HS.tiers[options.tier];
  return {
    tier: options.tier,
    turns: newTurns(order),
    stones: storm(rng, options.tier, 0),
    balls: [],
    bursts: [],
    aim: -90,
    hearts: t.hearts + (options.extraLives ?? 0),
    ...(options.extraLives ? { extraHearts: options.extraLives } : {}),
    safeUntil: 0,
    lastThrow: -9,
    clock: t.clockSec,
    ids: t.stones,
    done: false,
    doneAt: 0,
    passed: {},
    time: 0,
    over: order.length === 0,
    rng,
  };
}

const wrap = (v: number, lo: number, hi: number) =>
  v < lo ? v + (hi - lo) : v >= hi ? v - (hi - lo) : v;

export function setAim(s: HailstormState, deg: number): HailstormState {
  return s.over ? s : { ...s, aim: deg };
}

export function aimAt(s: HailstormState, x: number, y: number): HailstormState {
  return setAim(s, (Math.atan2(y - HERO.y, x - HERO.x) * 180) / Math.PI);
}

export function throwBall(s: HailstormState): HailstormState {
  if (s.over || !playing(s.turns) || s.done || s.time - s.lastThrow < HS.coolSec) return s;
  const a = (s.aim * Math.PI) / 180;
  const ball = {
    x: HERO.x + Math.cos(a) * 8,
    y: HERO.y + Math.sin(a) * 8,
    vx: Math.cos(a) * HS.ballSpeed,
    vy: Math.sin(a) * HS.ballSpeed,
    life: 1.1,
  };
  return { ...s, lastThrow: s.time, balls: [...s.balls, ball] };
}

function finish(s: HailstormState, passed: boolean): HailstormState {
  const id = s.turns.order[s.turns.at]!;
  return { ...s, done: true, doneAt: s.time, passed: { ...s.passed, [id]: passed } };
}

function nextTurn(s: HailstormState): HailstormState {
  const id = s.turns.order[s.turns.at]!;
  const turns = endTurn(s.turns, s.passed[id] ?? false);
  if (allDone(turns)) return { ...s, turns, over: true };
  const rng: RngState = [...s.rng];
  const t = HS.tiers[s.tier];
  return {
    ...s,
    rng,
    turns,
    stones: storm(rng, s.tier, s.ids),
    ids: s.ids + t.stones,
    balls: [],
    bursts: [],
    hearts: heartsOf(s),
    safeUntil: 0,
    clock: t.clockSec,
    done: false,
  };
}

export function tick(s0: HailstormState, dt: number): HailstormState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.done) return s.time - s.doneAt >= 1.5 ? nextTurn(s) : s;
  const rng: RngState = [...s.rng];
  let { ids, hearts, safeUntil } = s;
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
  if (s.time >= safeUntil) {
    const hit = stones.find(
      (st) => Math.hypot(st.x - HERO.x, st.y - HERO.y) <= HS.radius[st.size] + 6,
    );
    if (hit) {
      hearts -= 1;
      safeUntil = s.time + HS.safeSec;
      bursts.push({ x: HERO.x, y: HERO.y, at: s.time });
    }
  }
  const out = { ...s, rng, ids, stones, balls, bursts, hearts, safeUntil, clock: s.clock - dt };
  if (hearts <= 0) return finish(out, false);
  if (!stones.length || out.clock <= 0) return finish(out, true);
  return out;
}

export const result = (s: HailstormState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed[id] === true);
