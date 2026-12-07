/**
 * Dodge's weather (53-dec-7-fixes-games-and-dodge-weather.md, section 9):
 * in a run the day's weather sits on top of the biome's floor; in the
 * Gallery, MORE SETTINGS picks it. Pure and seeded, from the weather's own
 * stream, so the attacks are the same whatever the weather.
 *
 * - **Rain** (9.1): a wet, slippery floor: ice physics, with only part of
 *   ice's slide (logic.ts moves the sprite).
 * - **Wind** (9.2): calm, then the next direction's arrow blinks (the last
 *   part of the calm), then a gust from one of 8 directions pushes the
 *   sprite; and around again. A new gust never comes from the last one's
 *   direction. A gust never pushes harder than part of the sprite's top
 *   speed, so it can always move upwind (even on sand).
 * - **Snow** (9.3): ice and snow patches in clumps, like the sand's
 *   (sand.ts). On an icy floor (the snow animals, the Alpine and Glacier
 *   Fields) the whole box is ice already, so only the snow is laid on it.
 * - **Heat wave** (9.4): the sprite is tired (slower), and sun spots on the
 *   floor give a burst of speed when touched. They come by the clock, at
 *   most a few at a time, never right under the sprite, and never in a
 *   hole or the Ant Hill.
 *
 * Scene units. A sun spot never moves: if the box squeezes past it, it
 * fades out.
 */
import { BALANCE } from '../../config/balance';
import { hashText, int, nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { between, edges, type Box } from './geometry';
import { placeClumps, startCells } from './sand';
import type { Point } from './shapes';
import {
  DODGE_WEATHERS,
  type Block,
  type DodgeState,
  type DodgeWeather,
  type DodgeWeatherOn,
  type SunSpot,
  type SunState,
  type Tier,
  type WindState,
} from './types';

const W = BALANCE.minigames.dodge.weather;
const SAND = BALANCE.minigames.dodge.sand;

export { DODGE_WEATHERS };
export type { DodgeWeather, DodgeWeatherOn };

export const isDodgeWeather = (v: unknown): v is DodgeWeather =>
  typeof v === 'string' && (DODGE_WEATHERS as readonly string[]).includes(v);

/** The weather's own randomness, from the game's seed: the attacks' stream stays as it was. */
export const weatherRng = (seed: number): RngState => seedRng(hashText(`${seed}|dodge|weather`));

/** What the weather adds to the game's state. */
export type WeatherStart = Pick<
  DodgeState,
  'weather' | 'wxRng' | 'iceCells' | 'snowCells' | 'wind' | 'sun'
>;

/** The weather at the start of a game: its stream, and the snow's patches, the wind or the sun. */
export function startWeather(
  weather: DodgeWeatherOn,
  tier: Tier,
  icy: boolean,
  seed: number,
): WeatherStart {
  const wxRng = weatherRng(seed);
  const base = { weather, wxRng };
  switch (weather) {
    case 'snow': {
      // Ice first, then snow beside it; neither where the sprite starts, and no whole row or column.
      const blocked = startCells();
      const ice = icy ? [] : placeClumps(wxRng, W.snow.ice[tier], SAND.seeds[tier], blocked);
      const snow = placeClumps(wxRng, W.snow.snow[tier], SAND.seeds[tier], blocked, new Set(ice));
      return { ...base, ...(ice.length ? { iceCells: ice } : {}), snowCells: snow };
    }
    case 'wind':
      // A game starts calm; the first gust's arrow blinks at the end of the lull.
      return { ...base, wind: { phase: 'calm', dir: int(wxRng, 0, 7), until: calmPart() } };
    case 'heatwave':
      return {
        ...base,
        sun: { spots: [], nextAt: W.heat.spotEverySec, boostUntil: 0, taken: 0, nextId: 1 },
      };
    case 'rain':
      return base;
  }
}

// ── Wind ───────────────────────────────────────────────────────────────────

/**
 * The shortest a wind phase or the sun's clock can be, so numbers of 0 in
 * balance.ts can't freeze the game.
 */
const LEAST_SEC = 0.05;

/** The warning's share of the lull: the arrow blinks for its last `warnSec`. */
const warnPart = () => Math.max(LEAST_SEC, Math.min(W.wind.warnSec, W.wind.calmSec));
/** The lull before the arrow blinks. */
const calmPart = () => Math.max(LEAST_SEC, W.wind.calmSec - warnPart());

/** A wind direction (eighths of a turn from right) as a unit vector, screen y down. */
export function windVector(dir: number): Point {
  const a = (dir * Math.PI) / 4;
  const snap = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
  return { x: snap(Math.cos(a)), y: snap(Math.sin(a)) };
}

/**
 * The wind by `time` (9.2): calm → warn (a new direction, never the last
 * one) → gust → calm…, each phase starting exactly when the last ended.
 * The calm and the warning together last `calmSec`.
 */
export function windAt(w: WindState, time: number, rng: RngState): WindState {
  let out = w;
  while (time >= out.until) {
    if (out.phase === 'calm') {
      out = {
        phase: 'warn',
        dir: (out.dir + int(rng, 1, 7)) % 8,
        until: out.until + warnPart(),
      };
    } else if (out.phase === 'warn') {
      const [lo, hi] = W.wind.gustSec;
      out = { ...out, phase: 'gust', until: out.until + Math.max(LEAST_SEC, between(rng, lo, hi)) };
    } else {
      out = { ...out, phase: 'calm', until: out.until + calmPart() };
    }
  }
  return out;
}

/**
 * The wind's push on the sprite now, in units a second: only while a gust
 * blows. It's at most `pushMost` of the sprite's top speed now (`top`), so
 * on sand or snow it can still walk into the wind.
 */
export function windPush(
  s: Pick<DodgeState, 'wind' | 'hudTier'>,
  top: number = BALANCE.minigames.dodge.moveSpeed,
): Point {
  if (s.wind?.phase !== 'gust') return { x: 0, y: 0 };
  const v = windVector(s.wind.dir);
  const push = Math.min(W.wind.push[s.hudTier], W.wind.pushMost * Math.max(0, top));
  return { x: v.x * push, y: v.y * push };
}

// ── Heat wave ──────────────────────────────────────────────────────────────

/** A sun spot's middle, in scene units. It stays put whatever the box does. */
export const spotAt = (spot: Pick<SunSpot, 'x' | 'y'>): Point => ({ x: spot.x, y: spot.y });

/** Whether a spot still lies wholly on the floor of the box as it is now. */
function spotInBox(box: Box, spot: Pick<SunSpot, 'x' | 'y'>): boolean {
  const e = edges(box);
  const r = W.heat.spotR;
  return (
    spot.x >= e.left + r && spot.x <= e.right - r && spot.y >= e.top + r && spot.y <= e.bottom - r
  );
}

/** How many places a new sun spot tries before it settles for the last. */
const SPOT_TRIES = 12;

/**
 * Where a new sun spot goes, in scene units: inside the box, never within
 * `spotGap` of the sprite, not on another spot, and clear of the holes and
 * the Ant Hill (`blocks`). Undefined when no try fits: it comes next time.
 */
function placeSpot(
  box: Box,
  pos: Point,
  spots: readonly SunSpot[],
  blocks: readonly Block[],
  rng: RngState,
): Point | undefined {
  const r = W.heat.spotR;
  const e = edges(box);
  const mx = Math.min(box.w / 2, r);
  const my = Math.min(box.h / 2, r);
  for (let i = 0; i < SPOT_TRIES; i++) {
    const p = {
      x: e.left + mx + nextFloat(rng) * (box.w - 2 * mx),
      y: e.top + my + nextFloat(rng) * (box.h - 2 * my),
    };
    const far = Math.hypot(p.x - pos.x, p.y - pos.y) >= W.heat.spotGap;
    const apart = spots.every((sp) => Math.hypot(p.x - sp.x, p.y - sp.y) >= 2 * r);
    const clear = blocks.every((b) => Math.hypot(p.x - b.x, p.y - b.y) >= b.r + r);
    if (far && apart && clear) return p;
  }
  return undefined;
}

/**
 * The sun spots by `time` (9.4): old ones go after `spotSec`, and one comes
 * every `spotEverySec` (unless `spotMost` are out already, or there's no
 * clear place for it). A spot the box squeezes past fades out early.
 */
export function sunAt(
  sun: SunState,
  time: number,
  box: Box,
  pos: Point,
  rng: RngState,
  blocks: readonly Block[] = [],
): SunState {
  const fade = Math.max(0, W.heat.spotFadeSec);
  let changed = false;
  let spots = sun.spots.flatMap((sp) => {
    if (time >= sp.until) {
      changed = true;
      return [];
    }
    if (!spotInBox(box, sp) && sp.until > time + fade) {
      changed = true;
      return [{ ...sp, until: time + fade }];
    }
    return [sp];
  });
  let { nextAt, nextId } = sun;
  const every = Math.max(LEAST_SEC, W.heat.spotEverySec);
  while (time >= nextAt) {
    if (spots.filter((sp) => time < sp.until).length < W.heat.spotMost) {
      const at = placeSpot(box, pos, spots, blocks, rng);
      if (at)
        spots = [...spots, { id: nextId++, ...at, at: nextAt, until: nextAt + W.heat.spotSec }];
    }
    nextAt += every;
  }
  return !changed && nextAt === sun.nextAt ? sun : { ...sun, spots, nextAt, nextId };
}

/**
 * The sprite takes a sun spot its middle is on: a burst of speed for
 * `boostSec` (a new one starts it over), and the spot goes.
 */
export function takeSun(sun: SunState, time: number, pos: Point): SunState {
  const spot = sun.spots.find(
    (sp) => time < sp.until && Math.hypot(sp.x - pos.x, sp.y - pos.y) <= W.heat.spotR,
  );
  if (!spot) return sun;
  const c = spotAt(spot);
  return {
    ...sun,
    spots: sun.spots.filter((sp) => sp !== spot),
    boostUntil: time + W.heat.boostSec,
    taken: sun.taken + 1,
    last: { x: c.x, y: c.y, at: time },
  };
}

/** Whether a sun spot's burst of speed is on. */
export const boosted = (s: Pick<DodgeState, 'sun' | 'time'>): boolean =>
  !!s.sun && s.time < s.sun.boostUntil;

/** The heat wave's share of the sprite's speed: tired, and faster during a sun spot's burst. */
export const heatSpeed = (s: Pick<DodgeState, 'weather' | 'sun' | 'time'>): number =>
  s.weather === 'heatwave' ? W.heat.speed * (boosted(s) ? W.heat.boost : 1) : 1;

/** How visible a sun spot is now: it fades in and out rather than popping. */
export function spotShow(spot: Pick<SunSpot, 'at' | 'until'>, time: number): number {
  const f = W.heat.spotFadeSec;
  if (f <= 0) return time >= spot.at && time < spot.until ? 1 : 0;
  return Math.max(0, Math.min(1, (time - spot.at) / f, (spot.until - time) / f));
}

// ── The look ───────────────────────────────────────────────────────────────

/** Where the puddles and the wind's streaks start, from the game's seed (their own stream). */
const lookRng = (seed: number, what: string): RngState =>
  seedRng(hashText(`${seed}|dodge|${what}`));

/**
 * Rain's puddles (9.1), just for the look: their middles as fractions of the
 * box (kept off its edges) and their width in units; each is `puddleTall` as
 * tall as it's wide.
 */
export function rainPuddles(seed: number): { x: number; y: number; w: number }[] {
  const rng = lookRng(seed, 'puddles');
  const [lo, hi] = W.rain.puddleW;
  return Array.from({ length: W.rain.puddles }, () => ({
    x: between(rng, W.rain.puddleIn[0], W.rain.puddleIn[1]),
    y: between(rng, W.rain.puddleIn[0], W.rain.puddleIn[1]),
    w: between(rng, lo, hi),
  }));
}

/**
 * The wind's streaks (9.2), just for the look: where each starts, as
 * fractions of the box, and its length in units. They drift with the wind.
 */
export function windStreaks(seed: number): { x: number; y: number; len: number }[] {
  const rng = lookRng(seed, 'streaks');
  const [lo, hi] = W.wind.streakLen;
  return Array.from({ length: W.wind.streaks }, () => ({
    x: nextFloat(rng),
    y: nextFloat(rng),
    len: between(rng, lo, hi),
  }));
}

/**
 * A streak at `time` (9.2): it drifts the wind's way at `streakSpeed`,
 * coming back in on the far side, in a box as it is now. Its head and its
 * tail (a streak's length behind), in scene units. Still under reduced
 * motion.
 */
export function streakAt(
  box: Box,
  streak: { x: number; y: number; len: number },
  dir: number,
  time: number,
): { head: Point; tail: Point } {
  const e = edges(box);
  const v = windVector(dir);
  const d = time * W.wind.streakSpeed;
  const span = (size: number) => size + 2 * streak.len;
  const wrap = (base: number, size: number, move: number) =>
    (((base * span(size) + move) % span(size)) + span(size)) % span(size);
  const head = {
    x: e.left - streak.len + wrap(streak.x, box.w, v.x * d),
    y: e.top - streak.len + wrap(streak.y, box.h, v.y * d),
  };
  return { head, tail: { x: head.x - v.x * streak.len, y: head.y - v.y * streak.len } };
}
