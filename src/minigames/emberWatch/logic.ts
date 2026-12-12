/**
 * Ember Watch (docs/design/48-hikers-games-and-gallery.md, section 9.6): a
 * challenge, Missile Command at camp. Lava Lands.
 *
 * - **Embers rain down** on three tents over one wave ([22 s]). Click or tap
 *   where to throw water: it lands a moment later ([0.25 s]) and splashes a
 *   ring that puts out every ember inside. A short wait between throws.
 *   Keys: move the aim with the arrows or WASD and press Space.
 * - **From Tier III** some embers split in two halfway down; **from Tier IV**
 *   some fall fast.
 * - **Each hiker defends one wave,** tents good as new. They pass if no more
 *   than [1] tent burns ([0] from Tier IV).
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng } from '../../engine/rng';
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

const EW = BALANCE.minigames.emberWatch;
export const GROUND = 196;
const TOP = 24;

export interface Ember {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'normal' | 'split' | 'fast';
}
export interface Splash {
  x: number;
  y: number;
  at: number;
}
export interface Puff {
  x: number;
  y: number;
  at: number;
  out: boolean;
}

export interface EmberWatchState {
  tier: Tier;
  /** The splash's radius: the base, plus Prepare's BIGGER SPLASH (50, section 4). */
  splash: number;
  turns: Turns;
  embers: Ember[];
  /** Spawn times left this wave (seconds into the wave), soonest first. */
  queue: number[];
  wave: number;
  standing: boolean[];
  splashes: Splash[];
  puffs: Puff[];
  lastThrow: number;
  aim: { x: number; y: number };
  ids: number;
  waveOver: boolean;
  endAt: number;
  passed: Record<string, boolean>;
  time: number;
  over: boolean;
  rng: RngState;
  /** Custom hikes' Extra Heart: more tents a hiker may lose. */
  extraLose?: number;
}

/** The tents a hiker may lose and still pass. */
export const tentsAllowed = (s: Pick<EmberWatchState, 'tier' | 'extraLose'>): number =>
  EW.tiers[s.tier].lose + (s.extraLose ?? 0);

function waveQueue(rng: RngState, tier: Tier): number[] {
  const n = EW.tiers[tier].embers;
  return Array.from(
    { length: n },
    (_, k) => 0.8 + ((k + nextFloat(rng) * 0.8) / n) * (EW.waveSec - 4),
  ).sort((a, b) => a - b);
}

/** The splash's radius with `extra` from Prepare, capped. */
export const splashRadius = (extra = 0): number =>
  Math.min(EW.splashMax, EW.splashR + Math.max(0, extra));

export function newEmberWatch(
  options: { tier: Tier; splashExtra?: number; extraLives?: number },
  order: readonly string[],
  seed: number,
): EmberWatchState {
  const rng = seedRng(seed);
  return {
    ...(options.extraLives ? { extraLose: options.extraLives } : {}),
    tier: options.tier,
    splash: splashRadius(options.splashExtra),
    turns: newTurns(order),
    embers: [],
    queue: waveQueue(rng, options.tier),
    wave: 0,
    standing: EW.tents.map(() => true),
    splashes: [],
    puffs: [],
    lastThrow: -9,
    aim: { x: 160, y: 110 },
    ids: 0,
    waveOver: false,
    endAt: 0,
    passed: {},
    time: 0,
    over: order.length === 0,
    rng,
  };
}

function aimAt(
  rng: RngState,
  s: EmberWatchState,
  x: number,
  y: number,
  kind: Ember['kind'],
  id: number,
): Ember {
  const up = EW.tents.filter((_, k) => s.standing[k]);
  const tx =
    (up.length ? up[int(rng, 0, up.length - 1)]! : EW.tents[int(rng, 0, EW.tents.length - 1)]!) +
    (nextFloat(rng) - 0.5) * 10;
  const speed = EW.tiers[s.tier].fall * (kind === 'fast' ? 1.6 : 1);
  const dx = tx - x;
  const dy = GROUND - y;
  const d = Math.hypot(dx, dy);
  return { id, x, y, vx: (dx / d) * speed, vy: (dy / d) * speed, kind };
}

/** Throw water at a point (a click, or Space at the aim). */
/** Where water can be thrown (and the aim can go): over the camp, above the ground. */
export const AIM_FIELD = { x0: 4, y0: TOP, x1: 316, y1: GROUND - 4 } as const;

const inField = (x: number, y: number) => ({
  x: Math.max(AIM_FIELD.x0, Math.min(AIM_FIELD.x1, x)),
  y: Math.max(AIM_FIELD.y0, Math.min(AIM_FIELD.y1, y)),
});

export function throwAt(s: EmberWatchState, x: number, y: number): EmberWatchState {
  if (s.over || !playing(s.turns) || s.waveOver || s.time - s.lastThrow < EW.coolSec) return s;
  const p = inField(x, y);
  return { ...s, lastThrow: s.time, splashes: [...s.splashes, { ...p, at: s.time }] };
}

export function moveAim(s: EmberWatchState, dx: number, dy: number): EmberWatchState {
  if (s.over) return s;
  return { ...s, aim: inField(s.aim.x + dx, s.aim.y + dy) };
}

/** A splash's radius now (0 before it lands or after it's gone). */
export function splashR(sp: Splash, time: number, radius: number = EW.splashR): number {
  const age = time - sp.at - EW.throwSec;
  if (age < 0 || age > EW.splashSec) return 0;
  return radius * Math.min(1, age / (EW.splashSec * 0.4));
}

function nextTurn(s: EmberWatchState): EmberWatchState {
  const turns = endTurn(s.turns, s.passed[s.turns.order[s.turns.at]!] ?? false);
  if (allDone(turns)) return { ...s, turns, over: true };
  const rng: RngState = [...s.rng];
  return {
    ...s,
    rng,
    turns,
    embers: [],
    queue: waveQueue(rng, s.tier),
    wave: 0,
    standing: EW.tents.map(() => true),
    splashes: [],
    puffs: [],
    waveOver: false,
  };
}

export function tick(s0: EmberWatchState, dt: number): EmberWatchState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.waveOver) return s.time - s.endAt >= 1.5 ? nextTurn(s) : s;
  const t = EW.tiers[s.tier];
  const rng: RngState = [...s.rng];
  const wave = s.wave + dt;
  let { ids } = s;
  const queue = [...s.queue];
  const standing = [...s.standing];
  const puffs = s.puffs.filter((p) => s.time - p.at < 1);
  let embers = [...s.embers];
  while (queue.length && queue[0]! <= wave) {
    queue.shift();
    const roll = nextFloat(rng);
    const kind: Ember['kind'] =
      roll < t.fast ? 'fast' : roll < t.fast + t.split ? 'split' : 'normal';
    embers.push(aimAt(rng, s, 16 + nextFloat(rng) * 288, TOP, kind, ids++));
  }
  const next: Ember[] = [];
  for (const e0 of embers) {
    const e = { ...e0, x: e0.x + e0.vx * dt, y: e0.y + e0.vy * dt };
    if (
      s.splashes.some((sp) => Math.hypot(sp.x - e.x, sp.y - e.y) <= splashR(sp, s.time, s.splash))
    ) {
      puffs.push({ x: e.x, y: e.y, at: s.time, out: true });
      continue;
    }
    if (e.kind === 'split' && e.y > 100) {
      next.push(
        aimAt(rng, { ...s, standing }, e.x, e.y, 'normal', ids++),
        aimAt(rng, { ...s, standing }, e.x, e.y, 'normal', ids++),
      );
      continue;
    }
    if (e.y >= GROUND - 4) {
      const k = EW.tents.findIndex((x) => Math.abs(x - e.x) < 16);
      if (k >= 0) standing[k] = false;
      puffs.push({ x: e.x, y: GROUND - 4, at: s.time, out: false });
      continue;
    }
    next.push(e);
  }
  embers = next;
  const splashes = s.splashes.filter((sp) => s.time - sp.at < EW.throwSec + EW.splashSec);
  const out = { ...s, rng, ids, queue, wave, embers, standing, splashes, puffs };
  if (!queue.length && !embers.length) {
    const lost = standing.filter((x) => !x).length;
    const id = s.turns.order[s.turns.at]!;
    return {
      ...out,
      waveOver: true,
      endAt: s.time,
      passed: { ...s.passed, [id]: lost <= tentsAllowed(s) },
    };
  }
  return out;
}

export const result = (s: EmberWatchState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed[id] === true);
