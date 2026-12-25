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
 *
 * Online (88-minigames-online.md, section 2): one camp, bigger for more
 * players (a tent more and more embers for each), and everyone throws at
 * once, each with their own wait between throws. A wave is a hiker's from
 * each player at a time, and they pass or fail together on the tents. A
 * player with no hiker left still throws in the others' waves.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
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
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const EW = BALANCE.minigames.emberWatch;
const ONLINE = BALANCE.online.minigames.emberWatch;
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
  /** Online: whose throw it is. */
  seat?: number;
}
export interface Puff {
  x: number;
  y: number;
  at: number;
  out: boolean;
}

/** Online: the camp everyone watches. */
export interface Camp {
  /** Everyone in it, in line order (`turns` has one of them for each wave). */
  order: readonly string[];
  /** Each player's hikers, by seat: the first is out in the first wave, and so on. */
  lines: Readonly<Record<number, readonly string[]>>;
  /** Where the tents are. */
  tents: readonly number[];
  /** When each player last threw. */
  threw: Readonly<Record<number, number>>;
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
  /** Online (`lastThrow` and `aim` above aren't used). */
  camp?: Camp;
}

/** Where the tents are. */
export const tentsOf = (s: Pick<EmberWatchState, 'camp'>): readonly number[] =>
  s.camp?.tents ?? EW.tents;

/** Online: how many players are in the camp. */
const playersOf = (camp: Camp | undefined): number => (camp ? Object.keys(camp.lines).length : 1);

/** Online: whose wave it is now: a hiker from each player who has one left. */
export const watchers = (s: EmberWatchState): string[] =>
  Object.values(s.camp?.lines ?? {}).flatMap((line) => line[s.turns.at] ?? []);

/** Online: a player's hiker by the bucket now (their last one, once they have no more). */
export function bucketHiker(s: EmberWatchState, seat: number): string | undefined {
  const line = s.camp?.lines[seat];
  return line?.[Math.min(s.turns.at, line.length - 1)];
}

/** The tents a hiker may lose and still pass. */
export const tentsAllowed = (s: Pick<EmberWatchState, 'tier' | 'extraLose'>): number =>
  EW.tiers[s.tier].lose + (s.extraLose ?? 0);

function waveQueue(rng: RngState, tier: Tier, players = 1): number[] {
  const n = Math.round(EW.tiers[tier].embers * (1 + ONLINE.moreEmbers * (players - 1)));
  return Array.from(
    { length: n },
    (_, k) => 0.8 + ((k + nextFloat(rng) * 0.8) / n) * (EW.waveSec - 4),
  ).sort((a, b) => a - b);
}

/** The splash's radius with `extra` from Prepare, capped. */
export const splashRadius = (extra = 0): number =>
  Math.min(EW.splashMax, EW.splashR + Math.max(0, extra));

type Seats = Readonly<Record<string, number>>;

/** Online: the camp for these players, its tents evenly spaced. */
function campFor(order: readonly string[], seats: Seats): Camp {
  const all = seatsIn(seats);
  const count = EW.tents.length + ONLINE.moreTents * (all.length - 1);
  const [from, to] = ONLINE.tentsBetween;
  return {
    order,
    lines: Object.fromEntries(all.map((seat) => [seat, order.filter((id) => seats[id] === seat)])),
    tents: Array.from({ length: count }, (_, k) =>
      Math.round(from + ((to - from) * k) / (count - 1)),
    ),
    threw: Object.fromEntries(all.map((seat) => [seat, -9])),
  };
}

export function newEmberWatch(
  options: {
    tier: Tier;
    splashExtra?: number;
    extraLives?: number;
    /** Online: each hiker's player's seat. */
    seats?: Seats;
  },
  order: readonly string[],
  seed: number,
): EmberWatchState {
  const rng = seedRng(seed);
  const camp = options.seats && order.length > 0 ? campFor(order, options.seats) : undefined;
  // Online: a turn a wave, by the player with the most hikers.
  const most = Object.values(camp?.lines ?? {}).reduce<readonly string[]>(
    (a, b) => (b.length > a.length ? b : a),
    [],
  );
  return {
    ...(options.extraLives ? { extraLose: options.extraLives } : {}),
    tier: options.tier,
    splash: splashRadius(options.splashExtra),
    turns: newTurns(camp ? most : order),
    embers: [],
    queue: waveQueue(rng, options.tier, playersOf(camp)),
    wave: 0,
    standing: tentsOf({ camp }).map(() => true),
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
    ...(camp ? { camp } : {}),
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
  const tents = tentsOf(s);
  const up = tents.filter((_, k) => s.standing[k]);
  const tx =
    (up.length ? up[int(rng, 0, up.length - 1)]! : tents[int(rng, 0, tents.length - 1)]!) +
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

export function throwAt(s: EmberWatchState, x: number, y: number, seat = 0): EmberWatchState {
  const last = s.camp ? s.camp.threw[seat] : s.lastThrow;
  if (last === undefined) return s;
  if (s.over || !playing(s.turns) || s.waveOver || s.time - last < EW.coolSec) return s;
  const p = inField(x, y);
  if (s.camp) {
    const threw = { ...s.camp.threw, [seat]: s.time };
    const splashes = [...s.splashes, { ...p, at: s.time, seat }];
    return { ...s, camp: { ...s.camp, threw }, splashes };
  }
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
    queue: waveQueue(rng, s.tier, playersOf(s.camp)),
    wave: 0,
    standing: tentsOf(s).map(() => true),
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
      const k = tentsOf(s).findIndex((x) => Math.abs(x - e.x) < 16);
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
    const safe = lost <= tentsAllowed(s);
    const ids = s.camp ? watchers(s) : [s.turns.order[s.turns.at]!];
    return {
      ...out,
      waveOver: true,
      endAt: s.time,
      passed: { ...s.passed, ...Object.fromEntries(ids.map((id) => [id, safe])) },
    };
  }
  return out;
}

export const result = (s: EmberWatchState): MinigameResult =>
  quickResult(s.camp?.order ?? s.turns.order, (id) => s.passed[id] === true);

/** What the bottom bar says for a hiker. (Online, a hiker from each player is on watch at once.) */
export function watchWord(s: EmberWatchState, id: string): TurnWord {
  if (!s.camp) return turnWord(s.turns, id);
  if (watchers(s).includes(id)) return 'NOW';
  if (!(id in s.passed)) return 'WAITING';
  return s.over ? (s.passed[id] ? 'PASSED' : 'FAILED') : 'DONE';
}

/** What a player can do (88, section 2): throw water at a point. */
export interface EmberWatchAct {
  x: number;
  y: number;
}
export const EMBER_WATCH_RULES: SharedRules<EmberWatchState, EmberWatchAct> = {
  sec: 1 / 120,
  step: tick,
  act: (s, a, seat) => throwAt(s, a.x, a.y, seat),
  over: (s) => s.over,
};
