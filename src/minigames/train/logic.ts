/**
 * Train! (docs/design/17-minigames-lanes.md, section 2; run and grab in
 * 53-dec-7-fixes-games-and-dodge-weather.md, section 12): run along
 * railroad tracks and hop between them, grabbing the gear people dropped,
 * as trains come through. Pure and seeded, in small steps.
 *
 * - **One party sprite,** like Dodge: the active hiker switches every few
 *   seconds, and each hiker has lives. It runs along its track ([70] units
 *   a second) and hops up and down, one track at a time.
 * - **Gear** ([2] out at a time) glows on the tracks. Running over one grabs
 *   it for the active hiker, and another drops somewhere else: never on a
 *   track with a train warned or passing, and not right next to the sprite.
 * - **Trains** (an engine and a few cars) come from the right on Tiers I
 *   and II, from either side from Tier III. Each is warned first (a
 *   headlight flashing at the edge it comes from, and a "!"). At least one
 *   track always stays clear for the next moment.
 * - **A hit** costs the active hiker a life, then a moment of safety; a
 *   hiker with none left is out and the next takes over at once.
 * - **The end:** when the clock runs out, everyone is out, or every hiker
 *   still in has their grabs ([3–6] by tier). A passing challenge: a hiker
 *   with lives left and their grabs moves on; the rest lose Energy.
 * - **Pass and play** (72-pass-and-play.md, section 7.3): the clock is cut
 *   into the players' parts (`coop`). In a part only that player's hikers
 *   switch and grab; at its end the next player's first hiker still in takes
 *   over and the game stands still until the handoff's CONTINUE. A player
 *   with nobody left, or whose hikers still in all have their grabs, skips
 *   the rest of their part (the clock is that much shorter); nobody left in
 *   the parts to come: it ends.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { cutPart, inPart, newRun, partIndexAt, sideOf, type CoopRun, type Side } from '../coop';
import { passingResult } from '../passing';
import type { MinigameResult, Pay, Tier } from '../types';

const T = BALANCE.minigames.train;

export type { Tier };
export type CarKind = 'boxcar' | 'tanker';

/** The scene's width (units): trains come on and go off its edges. */
const WIDTH = 320;

/** What people dropped on the tracks. */
export const GEAR_KINDS = ['bottle', 'map', 'hat', 'phone'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];

/** A piece of gear on a track, at `x` (scene units, its middle). */
export interface Gear {
  id: number;
  track: number;
  x: number;
  kind: GearKind;
}

/** A train: its track, which way it goes (1 left to right, −1 right to left), its cars, speed and timing. */
export interface Train {
  id: number;
  track: number;
  dir: 1 | -1;
  cars: CarKind[];
  length: number;
  speed: number;
  /** Warned from `warnAt`; it comes onto the screen at `enterAt` and is gone at `leaveAt`. */
  warnAt: number;
  enterAt: number;
  leaveAt: number;
}

export interface TrainState {
  tier: Tier;
  tracks: number;
  order: string[];
  lives: Record<string, number>;
  maxLives: number;
  /** Each hiker's lives at the start (Prepare's +1 LIFE adds to one hiker's). */
  startLives: Record<string, number>;
  /** The share of the tier's speed the trains go (Prepare's SLOWER TRAINS). */
  pace: number;
  active: string;
  switchSec: number;
  switchIn: number;
  /** The sprite's track, and a hop on its way. */
  track: number;
  hop?: { from: number; to: number; at: number };
  /** Where the sprite is along the track (its middle, scene units), and which way it runs (held). */
  x: number;
  run: -1 | 0 | 1;
  /** The gear out on the tracks, and each hiker's grabs and how many they need. */
  gear: Gear[];
  nextGear: number;
  grabs: Record<string, number>;
  goal: number;
  lastGrab?: { hikerId: string; at: number; x: number; track: number; kind: GearKind };
  trains: Train[];
  nextTrain: number;
  nextId: number;
  safeFor: number;
  warnSec: number;
  fog: boolean;
  lengthSec: number;
  lastHit?: { hikerId: string; at: number };
  time: number;
  over: boolean;
  /**
   * Pass and play (72-pass-and-play.md, section 7.3): the players' parts of
   * the clock. In a part only that player's hikers play; a new part stands
   * still until the handoff's CONTINUE.
   */
  coop?: CoopRun;
  rng: RngState;
}

export interface TrainOptions {
  tier: Tier;
  /** The testing tab's overrides: "auto" uses the tier's. */
  lives?: 'auto' | number;
  timeSec?: 'auto' | number;
  grabs?: 'auto' | number;
  fog?: 'auto' | 'on' | 'off';
  /**
   * Prepare (20-challenge-popup.md, section 7): extra lives by hiker, the
   * share slower the trains go, and seconds more warning (fog only).
   */
  extraLives?: Readonly<Record<string, number>>;
  slower?: number;
  brighter?: number;
  /** Pass and play (72, section 7.3): each hiker's player; the clock is split between them. */
  coop?: Readonly<Record<string, Side>>;
}

export function newTrain(
  options: TrainOptions,
  order: readonly string[],
  seed: number,
): TrainState {
  const t = T.tiers[options.tier];
  const lives = Math.max(1, typeof options.lives === 'number' ? options.lives : t.lives);
  const lengthSec = typeof options.timeSec === 'number' ? options.timeSec : t.sec;
  const s: TrainState = {
    tier: options.tier,
    tracks: t.tracks,
    order: [...order],
    lives: Object.fromEntries(order.map((id) => [id, lives + (options.extraLives?.[id] ?? 0)])),
    maxLives: lives,
    startLives: Object.fromEntries(
      order.map((id) => [id, lives + (options.extraLives?.[id] ?? 0)]),
    ),
    pace: 1 - Math.max(0, Math.min(0.8, options.slower ?? 0)),
    active: order[0] ?? '',
    switchSec: T.switchSec,
    switchIn: T.switchSec,
    track: Math.floor((t.tracks - 1) / 2),
    x: WIDTH / 2,
    run: 0,
    gear: [],
    nextGear: 1,
    grabs: Object.fromEntries(order.map((id) => [id, 0])),
    goal: Math.max(1, typeof options.grabs === 'number' ? options.grabs : t.grabs),
    trains: [],
    nextTrain: 0.6,
    nextId: 1,
    safeFor: 0,
    warnSec: t.warnSec + (options.brighter ?? 0),
    fog: options.fog === 'on' ? true : options.fog === 'off' ? false : t.fog,
    lengthSec,
    time: 0,
    over: order.length === 0,
    ...(options.coop ? { coop: newRun(options.coop, lengthSec, order) } : {}),
    rng: seedRng(seed),
  };
  // The first gear is out from the start.
  return dropGear(s, s.rng);
}

/** Where a train's body is along the screen now (x from its back to its front, or nothing yet). */
export function trainSpan(tr: Train, time: number): { left: number; right: number } | null {
  if (time < tr.enterAt) return null;
  const run = tr.speed * (time - tr.enterAt);
  if (tr.dir < 0) {
    const left = WIDTH + 2 - run;
    return { left, right: left + tr.length };
  }
  const right = -2 + run;
  return { left: right - tr.length, right };
}

/** Whether a track has a train warned or on it at any time between `from` and `to`. */
const busy = (trains: readonly Train[], track: number, from: number, to: number) =>
  trains.some((tr) => tr.track === track && tr.warnAt <= to && tr.leaveAt >= from);

/** The sprite's track now (the nearer one, part way through a hop). */
export function spriteTrack(s: TrainState): number {
  if (!s.hop) return s.track;
  const u = Math.min(1, (s.time - s.hop.at) / T.hopSec);
  return u < 0.5 ? s.hop.from : s.hop.to;
}

/** Where the sprite is drawn now, as a track number (part way during a hop). */
export function spriteAt(s: TrainState): number {
  if (!s.hop) return s.track;
  const u = Math.min(1, (s.time - s.hop.at) / T.hopSec);
  return s.hop.from + (s.hop.to - s.hop.from) * u;
}

/** Run left (−1) or right (1) along the track, or stop (0): the keys or the Pad held. */
export const run = (s: TrainState, dir: -1 | 0 | 1): TrainState =>
  s.over || s.run === dir ? s : { ...s, run: dir };

/** Whether a track has a train warned or passing now. */
export const trackBusy = (s: TrainState, track: number): boolean =>
  busy(s.trains, track, s.time, s.time);

/** How far a spot on a track is from the sprite (scene units, tracks `trackGap` apart). */
export const fromSprite = (s: TrainState, track: number, x: number): number =>
  Math.hypot(x - s.x, (track - spriteAt(s)) * T.trackGap);

/**
 * New gear until [2] are out, each on a track with no train warned or
 * passing, not right next to the sprite or other gear. Where there's no such
 * spot now, it tries again next moment.
 */
function dropGear(s: TrainState, rng: RngState): TrainState {
  let out = s;
  const free = Array.from({ length: s.tracks }, (_, k) => k).filter((k) => !trackBusy(s, k));
  if (!free.length) return s;
  for (let tries = 0; out.gear.length < T.gearOut && tries < 40; tries++) {
    const track = free[int(rng, 0, free.length - 1)]!;
    const x = T.gearMargin + nextFloat(rng) * (WIDTH - 2 * T.gearMargin);
    const kind = GEAR_KINDS[int(rng, 0, GEAR_KINDS.length - 1)]!;
    if (fromSprite(out, track, x) < T.gearFar) continue;
    if (out.gear.some((g) => Math.hypot(g.x - x, (g.track - track) * T.trackGap) < T.gearFar))
      continue;
    out = {
      ...out,
      gear: [...out.gear, { id: out.nextGear, track, x, kind }],
      nextGear: out.nextGear + 1,
    };
  }
  return out;
}

/** A hop up (−1) or down (1), if the sprite isn't already hopping (nor standing still for a handoff). */
export function hop(s: TrainState, dir: -1 | 1): TrainState {
  if (s.over || s.hop || s.coop?.wait) return s;
  const to = s.track + dir;
  if (to < 0 || to >= s.tracks) return s;
  return { ...s, hop: { from: s.track, to, at: s.time } };
}

/** Hikers still in, in line order. */
export const stillIn = (s: TrainState): string[] => s.order.filter((id) => (s.lives[id] ?? 0) > 0);

/** Hikers who pass: lives left and their grabs. */
export const passers = (s: TrainState): string[] =>
  stillIn(s).filter((id) => (s.grabs[id] ?? 0) >= s.goal);

/**
 * The next hiker in line after `from` who is still in (wrapping around). In
 * pass and play, only the part's player's hikers.
 */
export function nextInLine(s: TrainState, from: string): string | undefined {
  const i = s.order.indexOf(from);
  for (let k = 1; k <= s.order.length; k++) {
    const id = s.order[(i + k) % s.order.length]!;
    if (id !== from && (s.lives[id] ?? 0) > 0 && inPart(s.coop, id)) return id;
  }
  return undefined;
}

/** Pass and play: the part now ends here, and the clock loses the rest of it. */
function skipRest(s: TrainState): TrainState {
  if (!s.coop) return s;
  const { run, by } = cutPart(s.coop, s.time);
  return { ...s, coop: run, lengthSec: s.lengthSec - by };
}

/**
 * Pass and play: part `from` (or the first after it with someone still in)
 * starts, its player's first hiker still in takes over, and a new part stands
 * still for the handoff. Nobody left in the parts to come: the game ends.
 */
export function startPart(s: TrainState, from: number): TrainState {
  const run = s.coop;
  if (!run) return { ...s, over: true };
  for (let at = from; at < run.parts.length; at++) {
    const side = run.parts[at]!.side;
    const up = s.order.find((id) => sideOf(run.owners, id) === side && (s.lives[id] ?? 0) > 0);
    if (up)
      return {
        ...s,
        coop: { ...run, at, wait: at > run.at || run.wait },
        active: up,
        switchIn: s.switchSec,
      };
  }
  return { ...s, over: true };
}

/** Pass and play: the part's hikers still in all have their grabs (nothing left for them to do). */
const partDone = (s: TrainState): boolean => {
  const mine = stillIn(s).filter((id) => inPart(s.coop, id));
  return mine.length > 0 && mine.every((id) => (s.grabs[id] ?? 0) >= s.goal);
};

/** A new train, on a track that leaves at least one track clear for the next moment (or none yet). */
function spawn(s: TrainState, rng: RngState): TrainState {
  const t = T.tiers[s.tier];
  const dir: 1 | -1 = s.tier >= T.bothSidesFrom && nextFloat(rng) < 0.5 ? 1 : -1;
  const n = int(rng, T.cars[0], T.cars[1]);
  const cars = Array.from(
    { length: n },
    () => (nextFloat(rng) < 0.5 ? 'boxcar' : 'tanker') as CarKind,
  );
  const length = T.engineLength + n * T.carLength;
  const speed = (t.speed[0] + nextFloat(rng) * (t.speed[1] - t.speed[0])) * s.pace;
  const warnAt = s.time;
  const enterAt = warnAt + s.warnSec;
  const leaveAt = enterAt + (WIDTH + 4 + length) / speed;
  const window = [s.time, s.time + T.clearSec] as const;
  for (const track of shuffle(
    rng,
    Array.from({ length: s.tracks }, (_, k) => k),
  )) {
    if (busy(s.trains, track, warnAt, leaveAt)) continue;
    const blocked = Array.from({ length: s.tracks }, (_, k) => k).filter(
      (k) => k === track || busy(s.trains, k, window[0], window[1]),
    ).length;
    if (blocked >= s.tracks) continue;
    const train: Train = {
      id: s.nextId,
      track,
      dir,
      cars,
      length,
      speed,
      warnAt,
      enterAt,
      leaveAt,
    };
    return {
      ...s,
      trains: [...s.trains, train],
      nextId: s.nextId + 1,
      nextTrain: s.time + t.everySec,
    };
  }
  // No fair track now: try again in a moment.
  return { ...s, nextTrain: s.time + 0.2 };
}

/** Time passes: switching, running and hops, grabs, trains, hits and the clock. */
export function tick(s0: TrainState, dt: number): TrainState {
  // Pass and play: still while the device passes.
  if (s0.over || s0.coop?.wait) return s0;
  const rng = [...s0.rng] as RngState;
  let s: TrainState = { ...s0, rng, time: s0.time + dt, safeFor: Math.max(0, s0.safeFor - dt) };
  // Pass and play: a new part starts (and stands still for the handoff).
  if (s.coop) {
    const at = partIndexAt(s.coop.parts, s.time);
    if (at > s.coop.at) {
      s = startPart(s, at);
      if (s.over || s.coop?.wait) return s;
    }
  }

  // Switching hikers.
  const next = nextInLine(s, s.active);
  if (next) {
    const switchIn = s.switchIn - dt;
    s = switchIn <= 0 ? { ...s, active: next, switchIn: s.switchSec } : { ...s, switchIn };
  }

  // Running along the track, and the hop landing.
  if (s.run) {
    const x = s.x + s.run * T.runSpeed * dt;
    s = { ...s, x: Math.max(T.runMargin, Math.min(WIDTH - T.runMargin, x)) };
  }
  if (s.hop && s.time - s.hop.at >= T.hopSec) {
    s = { ...s, track: s.hop.to };
    delete s.hop;
  }

  // Trains come and go.
  s = { ...s, trains: s.trains.filter((tr) => s.time <= tr.leaveAt) };
  if (s.time >= s.nextTrain) s = spawn(s, rng);

  // Gear the sprite reaches is grabbed for the active hiker; more drops.
  const here = spriteTrack(s);
  const got = s.gear.find((g) => g.track === here && Math.abs(g.x - s.x) <= T.grabReach);
  if (got) {
    s = {
      ...s,
      gear: s.gear.filter((g) => g !== got),
      grabs: { ...s.grabs, [s.active]: (s.grabs[s.active] ?? 0) + 1 },
      lastGrab: { hikerId: s.active, at: s.time, x: got.x, track: got.track, kind: got.kind },
    };
  }
  if (s.gear.length < T.gearOut) s = dropGear(s, rng);

  // A train at the sprite (its middle, either side) on its track is a hit.
  if (s.safeFor <= 0) {
    const track = spriteTrack(s);
    const hitBy = s.trains.some((tr) => {
      if (tr.track !== track) return false;
      const span = trainSpan(tr, s.time);
      return !!span && span.left < s.x + T.hitHalf && span.right > s.x - T.hitHalf;
    });
    if (hitBy) {
      const who = s.active;
      const lives = { ...s.lives, [who]: Math.max(0, (s.lives[who] ?? 0) - 1) };
      s = { ...s, lives, safeFor: T.safeSec, lastHit: { hikerId: who, at: s.time } };
      if (lives[who] === 0) {
        const up = nextInLine(s, who);
        s = up
          ? { ...s, active: up, switchIn: s.switchSec }
          : // Pass and play: the part's player has nobody left, so the rest of
            // their part is skipped and the next part starts now.
            startPart(skipRest(s), (s.coop?.at ?? 0) + 1);
        if (s.over || s.coop?.wait) return s;
      }
    }
  }

  // The clock runs out, or every hiker still in has their grabs.
  const left = stillIn(s);
  if (s.time >= s.lengthSec || (left.length > 0 && passers(s).length === left.length))
    return { ...s, over: true };
  // Pass and play: the part's hikers have all their grabs, so the next part
  // starts now (after the last part, it ends).
  if (s.coop && partDone(s)) s = startPart(skipRest(s), s.coop.at + 1);
  return s;
}

/** A passing challenge: hikers with lives left and their grabs move on; the rest lose Energy. */
export function result(s: TrainState): MinigameResult {
  const pass = passers(s);
  const costs: Record<string, Pay> = {};
  for (const id of s.order) if (!pass.includes(id)) costs[id] = { energy: T.failEnergy };
  return passingResult(s.order, s.tier, pass, costs);
}
