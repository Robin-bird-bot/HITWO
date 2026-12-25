/**
 * Dodge (docs/design/12-minigames-dodge.md): an Undertale-style dodging game
 * for animal encounters. Pure and seeded, stepped in small fixed steps.
 *
 * - One sprite stands for the party, in the active hiker's color. Every few
 *   seconds the next hiker in line still in takes over (wrapping around).
 * - Whoever is active when the sprite is hit loses a life, then the sprite
 *   is safe for a moment. A hiker with no lives left is out for good; if the
 *   active hiker goes out, the next takes over at once.
 * - Survive until the clock runs out; it ends early if everyone is out.
 * - **Tiers and levels** (section 4): the challenge tier (I to V) sets the
 *   length and the overlaps, and picks the animal's level (Easy, 1, 2 or 3),
 *   which sets its attacks, their speed and the gap between them.
 * - **Attacks** come from the shared library (library.ts): picked at random
 *   from the animal's list (animals.ts), only what plays at the level,
 *   never the same attack twice in a row. In the Stampede the box and the
 *   portrait follow whoever is attacking, and no animal attacks more than
 *   twice in a row.
 * - **Pacing** (section 6): the next attack comes the level's gap after the
 *   running ones end. Only at Tier V can it overlap the current one (with
 *   the tier's chance): one area attack and one changer at a time, never
 *   more than the tier's most at once. A changer (a bear hug, Darkness)
 *   doesn't hold up the next attack, or count toward the most at once,
 *   once its warning is over.
 * - **The Woods Monster** always plays Level 3; at Tier V he also gets his
 *   boss boost. At half time the box shrinks and Darkness can come.
 * - Every attack warns first. Honey puddles and sprung bear traps slow the
 *   sprite; a bear hug or a shrinking box pushes it back inside, and holes
 *   and the Ant Hill push it out to their edge, like walls.
 * - **Floors:** ice slides, the hot floor never stops, and sand
 *   (52-gallery-dodge-biome-games-and-muffin.md, section 2) slows the sprite
 *   on a few cells of a grid over the box, in clumps (sand.ts). Ice wins
 *   over sand.
 * - **Weather** (53-dec-7-fixes-games-and-dodge-weather.md, section 9) sits
 *   on top of the floor (weather.ts): rain makes it slippery (but not on
 *   sand, and ice is no slicker), wind gusts push the sprite, snow lays ice
 *   and snow patches (they replace sand; snow on ice gives grip), and a heat
 *   wave tires the sprite while sun spots give it a burst of speed (with the
 *   hot floor, both apply). What's on top wins: an oil puddle slides on
 *   snow, and snow on ice doesn't.
 * - **Hits** are checked part by part: most cost 1 heart, a snipe 2, and a
 *   trap snaps shut as it hits.
 * - **Pass and play** (72-pass-and-play.md, section 7.3): the clock is cut
 *   into the players' parts (`coop`). In a part only that player's hikers
 *   switch; at its end (or when they're all out) the next player's first
 *   hiker still in takes over and the game stands still until the handoff's
 *   CONTINUE. A player with nobody left skips the rest of their part (the
 *   clock is that much shorter); nobody left in the parts to come: it ends.
 * - **Online** (88-minigames-online.md, section 2): everyone's in the box at
 *   once, each player's hikers on their own device (`together`, together.ts).
 *   The attacks, the box and the weather are the same on every device: they
 *   come from a copy of the game with nobody in it. An attack that aims goes
 *   for one player, picked from the seed.
 *
 * Positions are in scene units (320 × 240).
 */
import { BALANCE } from '../../config/balance';
import { hashText, int, nextFloat, seedRng, weightedPick } from '../../engine/rng';
import { cutPart, inPart, newRun, partIndexAt, sideOf, type Side } from '../coop';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import { isTier, type MinigameResult } from '../types';
import {
  attackChoices,
  boxFor,
  eagleVersionFor,
  isAnimal,
  pool,
  rankFor,
  SNOW_ANIMALS,
  type LevelPick,
  type PoolEntry,
  weightAt,
  type Rank,
} from './animals';
import { oneClawRow } from './attacks/bear';
import { puddleShape, squeezed } from './attacks/moreAttacks';
import { between, clampToBox, coin, edges, SPRITE_HALF, type Box } from './geometry';
import { ATTACKS, rulesFor } from './library';
import { onCellsAt, onSandAt, placeSand } from './sand';
import { touches, type Point, type Shape } from './shapes';
import { aimAt, allOut } from './together';
import {
  heatSpeed,
  isDodgeWeather,
  startWeather,
  sunAt,
  takeSun,
  windAt,
  windPush,
  type DodgeWeather,
  type DodgeWeatherOn,
} from './weather';
import type {
  AnimalId,
  AttackCtx,
  AttackId,
  AttackStart,
  Attacker,
  Block,
  BoxMove,
  DodgeState,
  EagleVersion,
  Level,
  Part,
  Round,
  Tier,
  World,
} from './types';

export type {
  AnimalId,
  AttackId,
  Attacker,
  DodgeState,
  EagleVersion,
  Level,
  Part,
  Tier,
} from './types';
export type { LevelPick, Rank } from './animals';
export type { Box } from './geometry';
export type { Point, Shape } from './shapes';
export { clampToBox, markSpot, rayToWall, SPRITE_HALF } from './geometry';
export { beeAt } from './attacks/bees';
export { DODGE_WEATHERS, isDodgeWeather } from './weather';
export type { DodgeWeather, DodgeWeatherOn } from './weather';

const D = BALANCE.minigames.dodge;
const WX = D.weather;

export interface DodgeOptions {
  animal: AnimalId;
  /** The challenge tier, I to V. */
  tier: Tier;
  /** The testing tab's Level: Auto (the tier's), Easy, or a numbered level. */
  level?: LevelPick;
  /** The testing tab's Attack picker: all, or only one attack. */
  attack?: AttackId | 'all';
  /** The testing tab's Overlaps: the tier's chance (auto: Tier V only), never, or whenever they fit. */
  overlaps?: 'auto' | 'off' | 'on';
  /** The testing tab's overrides: "auto" uses the tier's value. */
  lives?: 'auto' | number;
  lengthSec?: 'auto' | number;
  switchSec?: 'auto' | number;
  /**
   * Prepare (20-challenge-popup.md, section 7): extra hearts by hiker, the
   * share slower the attacks go, bees off each wave, the share shorter (Bear
   * Spray), traps and holes lasting half as long, and the share slower ant
   * lines walk.
   */
  extraLives?: Readonly<Record<string, number>>;
  /** Speed Racer (Dec 5): how much faster each hiker moves (0.2: a fifth faster). */
  faster?: Readonly<Record<string, number>>;
  slower?: number;
  fewerBees?: number;
  /** SMOKE: every warning lasts this much longer (seconds). */
  warnExtra?: number;
  shorter?: number;
  sandbags?: boolean;
  antSlow?: number;
  /** The Eagle's version (the testing tab's Version: Auto follows the level), and GRIP (half as slippery). */
  eagleVersion?: 'auto' | EagleVersion;
  grip?: boolean;
  /**
   * The floor (47-opportunities-and-new-challenges.md, section 9.2): ice in
   * the Alpine and Glacier Fields, hot in the Lava Lands, sand in the
   * Painted Hills and the High Desert (52, section 2). The snow animals are
   * always on ice (and ice wins over sand, so they get none).
   */
  floor?: DodgeFloor;
  /**
   * The weather (53-dec-7-fixes-games-and-dodge-weather.md, section 9): the
   * day's in a run, or MORE SETTINGS' Weather. Clear changes nothing.
   */
  weather?: DodgeWeather;
  /**
   * The walls (56-custom-black-diamond-and-shop.md, section 10.3): on fire
   * in the Nightmare Lands, or MORE SETTINGS' Walls. A touch burns a heart.
   */
  walls?: DodgeWalls;
  /** Pass and play (72, section 7.3): each hiker's player; the clock is split between them. */
  coop?: Readonly<Record<string, Side>>;
}

/** Dodge's walls. */
export const DODGE_WALLS = ['normal', 'fire'] as const;
export type DodgeWalls = (typeof DODGE_WALLS)[number];
export const isDodgeWalls = (v: unknown): v is DodgeWalls =>
  typeof v === 'string' && (DODGE_WALLS as readonly string[]).includes(v);

/** Dodge's floors. */
export const DODGE_FLOORS = ['normal', 'ice', 'hot', 'sand'] as const;
export type DodgeFloor = (typeof DODGE_FLOORS)[number];
export const isDodgeFloor = (v: unknown): v is DodgeFloor =>
  typeof v === 'string' && (DODGE_FLOORS as readonly string[]).includes(v);

/** What's underfoot: the whole box icy or hot, sand patches, and the weather on top. */
export interface DodgeGround {
  ice: boolean;
  hot: boolean;
  sand: boolean;
  /** The weather, when it changes something here. */
  weather?: DodgeWeatherOn;
}

/**
 * What's underfoot for an animal on a floor in a weather (47, section 9.2;
 * 52, section 2; 53, section 9.6), for the game and the pop-up alike:
 *
 * - the snow animals are always on ice, and ice wins over sand;
 * - rain doesn't make ice any slicker, and the hot floor never stops anyway,
 *   so rain changes nothing on either;
 * - snow's patches replace the sand;
 * - a heat wave on the hot floor: both apply.
 */
export function groundFor(
  animal: AnimalId,
  floor: string | undefined,
  weather: string | undefined,
): DodgeGround {
  const ice = SNOW_ANIMALS.includes(animal) || floor === 'ice';
  const hot = floor === 'hot';
  const w = isDodgeWeather(weather) && weather !== 'clear' ? weather : undefined;
  const on = w === 'rain' && (ice || hot) ? undefined : w;
  return {
    ice,
    hot,
    sand: floor === 'sand' && !ice && on !== 'snow',
    ...(on ? { weather: on } : {}),
  };
}

const orAuto = (v: 'auto' | number | undefined, fallback: number) =>
  typeof v === 'number' ? v : fallback;

/** The length when Auto: the tier's, plus extra for the Stampede; the Woods Monster's own. */
export const autoLength = (animal: AnimalId, tier: Tier): number =>
  animal === 'monster'
    ? D.monster.lengthSec
    : D.tiers[tier].lengthSec + (animal === 'stampede' ? D.stampede.extraSec : 0);

/** A game's level as a number (0 is Easy). */
export const rankOf = (s: Pick<DodgeState, 'level' | 'easy'>): Rank => (s.easy ? 0 : s.level);

/** The level's gap before the next attack. */
const gapOf = (s: DodgeState): number => D.levels[rankOf(s)].gapSec;

const sameBox = (a: Box, b: Box) => a.cx === b.cx && a.cy === b.cy && a.w === b.w && a.h === b.h;

/** Whether a changer is on: a running one, or the sword bear's shrunk box. */
const changerOn = (s: DodgeState): boolean =>
  s.shrunk || s.rounds.some((r) => r.kind === 'changer');

/**
 * The box an attacker uses: the sword bear's shrinks while `shrunkFor`
 * lasts (but never during another changer), and the Woods Monster's in his
 * second half.
 */
function targetBox(attacker: Attacker, s: DodgeState): { box: Box; shrunk: boolean } {
  const box = boxFor(attacker);
  if (attacker === 'swordBear' && s.shrunkFor > 0 && !s.rounds.some((r) => r.kind === 'changer')) {
    return { box: { ...box, w: D.sword.shrunk[0], h: D.sword.shrunk[1] }, shrunk: true };
  }
  if (attacker === 'monster' && s.secondHalf) {
    return { box: { ...box, w: D.monster.shrunk[0], h: D.monster.shrunk[1] }, shrunk: false };
  }
  return { box, shrunk: false };
}

/** The box at a time as it moves: straight from one to the other. */
export function boxAt(m: BoxMove, time: number): Box {
  const u = m.sec > 0 ? Math.max(0, Math.min(1, (time - m.at) / m.sec)) : 1;
  const mix = (a: number, b: number) => a + (b - a) * u;
  return {
    cx: mix(m.from.cx, m.to.cx),
    cy: mix(m.from.cy, m.to.cy),
    w: mix(m.from.w, m.to.w),
    h: mix(m.from.h, m.to.h),
  };
}

/** Starts the box moving toward `to` (if it isn't already heading there). */
function moveBoxTo(s: DodgeState, to: Box, sec: number = D.boxEaseSec): BoxMove {
  return sameBox(s.boxMove.to, to) ? s.boxMove : { from: { ...s.box }, to, at: s.time, sec };
}

export function newDodge(
  options: DodgeOptions,
  order: readonly string[],
  seed: number,
): DodgeState {
  const animal: AnimalId = isAnimal(options.animal) ? options.animal : 'bees';
  const hudTier: Tier = isTier(options.tier) ? options.tier : 1;
  const rank = rankFor(animal, hudTier, options.level);
  const version: EagleVersion =
    options.eagleVersion && options.eagleVersion !== 'auto'
      ? options.eagleVersion
      : eagleVersionFor(rank);
  // The Woods Monster's boss boost only comes at Tier V.
  const boost = animal === 'monster' && hudTier === 5;
  const lives = Math.max(1, Math.round(orAuto(options.lives, D.lives)));
  // A picked attack this animal doesn't make at this level plays as All.
  const wanted = options.attack ?? 'all';
  const only =
    wanted !== 'all' &&
    attackChoices(animal, rank, hudTier, version).some((c) => c.id === wanted && c.unlocked)
      ? wanted
      : 'all';
  const first: Attacker = animal === 'stampede' ? 'herd' : animal === 'eagle' ? version : animal;
  const box = boxFor(first);
  const switchSec = orAuto(options.switchSec, D.switchSec);
  const t = D.tiers[hudTier];
  const B = D.monster.boost;
  // With one attack picked, nothing overlaps: it's there to be studied alone.
  // Auto overlaps only where the tier allows (Tier V); On uses Tier V's cap.
  const overlaps = only !== 'all' ? 'off' : (options.overlaps ?? 'auto');
  const overlapChance =
    overlaps === 'off'
      ? 0
      : overlaps === 'on'
        ? 1
        : Math.min(1, t.overlapChance + (boost ? B.overlapChance : 0));
  const cap = overlaps === 'on' ? Math.max(t.maxAtOnce, D.tiers[5].maxAtOnce) : t.maxAtOnce;
  const rng = seedRng(seed);
  const ground = groundFor(animal, options.floor, options.weather);
  const ice = ground.ice;
  // The sand (52, section 2; clumps: 53, section 8): from the game's own
  // seeded randomness, never where the sprite starts (the box's middle).
  // None on ice (ice wins), nor in snow (its patches replace the sand).
  const sand = ground.sand ? placeSand(rng, hudTier) : undefined;
  const lengthSec =
    orAuto(options.lengthSec, autoLength(animal, hudTier)) *
    (1 - Math.max(0, Math.min(0.9, options.shorter ?? 0)));
  return {
    animal,
    level: Math.max(1, rank) as Level,
    easy: rank === 0,
    hudTier,
    boost,
    // The Woods Monster's attacks speed up by tier (82, section 1.6).
    speed:
      D.levels[rank].speed *
      (animal === 'monster' ? D.monster.speedByTier[hudTier - 1]! : 1) *
      (1 - (options.slower ?? 0)),
    pace: 1 - (options.slower ?? 0),
    fewerBees: Math.max(0, Math.round(options.fewerBees ?? 0)),
    warnExtra: Math.max(0, options.warnExtra ?? 0),
    antSlow: Math.max(0, Math.min(0.8, options.antSlow ?? 0)),
    sandbags: options.sandbags ?? false,
    vel: { x: 0, y: 0 },
    ice,
    ...(ground.hot ? { hot: true as const } : {}),
    ...(options.walls === 'fire' ? { fireWalls: true as const } : {}),
    ...(sand ? { sand } : {}),
    // The weather (53, section 9), from its own stream.
    ...(ground.weather ? startWeather(ground.weather, hudTier, ice, seed) : {}),
    friction: D.ice.friction * (options.grip ? D.ice.grip : 1),
    eagle: version,
    overlapChance,
    maxAtOnce: cap + (boost ? B.maxAtOnce : 0),
    only,
    order: [...order],
    lives: Object.fromEntries(order.map((id) => [id, lives + (options.extraLives?.[id] ?? 0)])),
    startLives: Object.fromEntries(
      order.map((id) => [id, lives + (options.extraLives?.[id] ?? 0)]),
    ),
    hits: Object.fromEntries(order.map((id) => [id, 0])),
    ...(options.faster && Object.keys(options.faster).length
      ? { faster: { ...options.faster } }
      : {}),
    maxLives: lives,
    active: order[0] ?? '',
    switchSec,
    switchIn: switchSec,
    safeFor: 0,
    lengthSec,
    time: 0,
    box,
    boxMove: { from: box, to: box, at: 0, sec: 0 },
    shrunk: false,
    secondHalf: false,
    pos: { x: box.cx, y: box.cy },
    parts: [],
    rounds: [],
    history: [],
    nextAttackAt: D.firstAttackSec,
    starts: [],
    showing: animal === 'stampede' ? [] : [first],
    nextId: 1,
    roundNo: 1,
    shrunkFor: 0,
    slowUntil: 0,
    over: order.length === 0,
    ...(options.coop ? { coop: newRun(options.coop, lengthSec, order) } : {}),
    rng,
  };
}

/** Hikers still in, in line order. */
export const stillIn = (s: DodgeState): string[] => s.order.filter((id) => (s.lives[id] ?? 0) > 0);

/**
 * The next hiker in line after `from` who is still in (wrapping around), or
 * none. In pass and play, only the part's player's hikers.
 */
export function nextInLine(s: DodgeState, from: string): string | undefined {
  const i = s.order.indexOf(from);
  for (let k = 1; k <= s.order.length; k++) {
    const id = s.order[(i + k) % s.order.length]!;
    if (id !== from && (s.lives[id] ?? 0) > 0 && inPart(s.coop, id)) return id;
  }
  return undefined;
}

/** Pass and play: the part now ends here, and the clock loses the rest of it. */
function skipRest(s: DodgeState): DodgeState {
  if (!s.coop) return s;
  const { run, by } = cutPart(s.coop, s.time);
  return { ...s, coop: run, lengthSec: s.lengthSec - by };
}

/**
 * Pass and play: part `from` (or the first after it with someone still in)
 * starts, its player's first hiker still in takes over, and a new part stands
 * still for the handoff. Nobody left in the parts to come: the game ends.
 */
export function startPart(s: DodgeState, from: number): DodgeState {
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

/** Whether a switch is coming (someone else is still in). */
export const switches = (s: DodgeState): boolean => nextInLine(s, s.active) !== undefined;

// ── Moving ─────────────────────────────────────────────────────────────────

/** WASD or the arrow keys, as a direction; diagonals are normalized. */
export function keysToVector(keys: ReadonlySet<string>): Point {
  const has = (...k: string[]) => k.some((x) => keys.has(x));
  const x = (has('ArrowRight', 'd', 'D') ? 1 : 0) - (has('ArrowLeft', 'a', 'A') ? 1 : 0);
  const y = (has('ArrowDown', 's', 'S') ? 1 : 0) - (has('ArrowUp', 'w', 'W') ? 1 : 0);
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

/**
 * The floating joystick: the knob follows the finger up to `radius` from
 * where it landed, and the speed scales with the distance.
 */
export function joystickVector(
  start: Point,
  now: Point,
  radius: number = D.joystickPx,
): { move: Point; knob: Point } {
  const dx = now.x - start.x;
  const dy = now.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (!dist) return { move: { x: 0, y: 0 }, knob: { ...start } };
  const k = Math.min(1, dist / radius);
  return {
    move: { x: (dx / dist) * k, y: (dy / dist) * k },
    knob: {
      x: start.x + (dx / dist) * Math.min(dist, radius),
      y: start.y + (dy / dist) * Math.min(dist, radius),
    },
  };
}

/** The box as the sprite feels it now: squeezed by a bear hug, if one is on. */
export const effectiveBox = (s: DodgeState): Box => squeezed(s.box, s.parts, s.time);

/** Whether the sprite is in a honey puddle (it moves slower there). */
export const inHoney = (s: DodgeState): boolean =>
  s.parts.some((p) => p.kind === 'puddle' && touches(puddleShape(p), s.pos, D.hitRadius));

/**
 * Whether the sprite is on sand now (52, section 2): its middle decides, in
 * the box as the sprite feels it (the patches stretch with the box).
 */
export const onSand = (s: DodgeState): boolean =>
  !!s.sand?.length && onSandAt(effectiveBox(s), s.sand, s.pos);

/** What the parts do to the sprite's speed now (rune circles), as a share. */
export function partSpeed(s: DodgeState): number {
  let k = 1;
  let w: World | undefined;
  for (const p of s.parts) {
    const rules = rulesFor(p);
    if (!rules.speed) continue;
    w ??= worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
    k *= rules.speed(p, w);
  }
  return k;
}

/** Whether a sprung bear trap has the sprite slowed now. */
export const slowed = (s: DodgeState): boolean => s.time < s.slowUntil;

/** Whether the sprite is on one of snow's snow patches now (53, section 9.3). */
export const onSnow = (s: DodgeState): boolean =>
  !!s.snowCells?.length && onCellsAt(effectiveBox(s), s.snowCells, s.pos);

/** Whether the sprite is on one of snow's ice patches now (53, section 9.3). */
export const onIcePatch = (s: DodgeState): boolean =>
  !!s.iceCells?.length && onCellsAt(effectiveBox(s), s.iceCells, s.pos);

/**
 * Whether the sprite slides on ice now (23-minigames-final.md, section
 * 9.4): the snow animals' (or an icy biome's) whole box, snow's ice patches
 * (53, section 9.3), or inside one of Freeagle's oil puddles. What's on top
 * wins: an oil puddle slides anywhere, and a snow patch on ice doesn't.
 */
export function onIce(s: DodgeState): boolean {
  if (s.ice && !s.snowCells?.length) return true;
  const w = worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
  const oil = s.parts.some((p) =>
    rulesFor(p)
      .slippery?.(p, w)
      .some((sh) => touches(sh, s.pos, 0)),
  );
  if (oil) return true;
  if (onSnow(s)) return false;
  return s.ice || onIcePatch(s);
}

/**
 * Whether the rain has the floor slick here now (53, sections 9.1 and 9.6):
 * everywhere but on sand (it stays slow and isn't slick).
 */
export const rainSlick = (s: DodgeState): boolean => s.weather === 'rain' && !onSand(s);

/**
 * Any push on the sprite now (Wing Gust, and the wind's gusts: 53, section
 * 9.2), in units a second. `top`: the sprite's top speed now, which caps the
 * wind's part.
 */
function pushNow(s: DodgeState, top: number): Point {
  const parts = partsPush(s);
  const wind = windPush(s, top);
  return { x: parts.x + wind.x, y: parts.y + wind.y };
}

/** What the parts push the sprite now (Wing Gust, a purple rune circle's pull), in units a second. */
export function partsPush(s: DodgeState): Point {
  const w = worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
  return s.parts.reduce(
    (acc, p) => {
      const v = rulesFor(p).push?.(p, w);
      return v ? { x: acc.x + v.x, y: acc.y + v.y } : acc;
    },
    { x: 0, y: 0 },
  );
}

/** Every circle the sprite can't enter now (holes, the Ant Hill). */
export function blocksNow(s: DodgeState): Block[] {
  const w = worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
  return s.parts.flatMap((p) => rulesFor(p).blocks?.(p, w) ?? []);
}

/**
 * Keeps the sprite inside the box and out of every block: pushed out to a
 * block's edge (plus a pad), like a wall, the way it was going.
 */
export function keepOut(pos: Point, box: Box, blocks: readonly Block[]): Point {
  let p = clampToBox(pos, box);
  for (let pass = 0; pass < 3 && blocks.length; pass++) {
    for (const b of blocks) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const min = b.r + D.blockPad;
      if (d >= min) continue;
      p =
        d > 1e-6 ? { x: b.x + (dx / d) * min, y: b.y + (dy / d) * min } : { x: b.x + min, y: b.y };
    }
    p = clampToBox(p, box);
  }
  return p;
}

// ── Picking attacks ────────────────────────────────────────────────────────

/**
 * Whether an attack of this kind can start now: one area and one changer at
 * most, under the cap (a changer past its warning doesn't count, so other
 * attacks run during a bear hug or Darkness).
 */
function fits(s: DodgeState, e: PoolEntry): boolean {
  const def = ATTACKS[e.attack];
  if (s.rounds.filter((r) => holdsUp(s, r)).length >= s.maxAtOnce) return false;
  if (def.secondHalf && !s.secondHalf) return false;
  if (def.waits?.(s)) return false;
  if (def.kind === 'area' && s.rounds.some((r) => r.kind === 'area')) return false;
  if (def.kind === 'changer' && changerOn(s)) return false;
  return true;
}

/**
 * The next attack: from the pool, only what fits what's running, never the
 * same attack twice in a row (unless it's the only one), and in the
 * Stampede no animal more than twice in a row. An overlap comes from an
 * animal that isn't attacking yet when one fits.
 */
function pick(s: DodgeState, rng: RngState): PoolEntry | undefined {
  const all = pool(s.animal, rankOf(s), s.only, s.hudTier, s.eagle).filter((e) => fits(s, e));
  if (!all.length) return undefined;
  const last = s.history.at(-1);
  const recent = s.history.slice(-D.stampede.maxSameAnimal).map((h) => h.attacker);
  const tooMany =
    s.animal === 'stampede' &&
    recent.length === D.stampede.maxSameAnimal &&
    recent.every((a) => a === recent[0])
      ? recent[0]
      : undefined;
  const busy = new Set(s.rounds.map((r) => r.attacker));
  const tries = [
    (e: PoolEntry) => e.attack !== last?.attack && e.attacker !== tooMany && !busy.has(e.attacker),
    (e: PoolEntry) => e.attack !== last?.attack && e.attacker !== tooMany,
    (e: PoolEntry) => e.attack !== last?.attack,
    () => true,
  ];
  for (const ok of tries) {
    const list = all.filter(ok);
    if (!list.length) continue;
    // Weighted only when an entry has its own weights (the Woods Monster's
    // rune circles), so every other animal's seeded runs stay the same.
    if (list.some((e) => e.weightByTier)) {
      return weightedPick(
        rng,
        list.map((e) => ({ item: e, weight: weightAt(e, s.hudTier) })),
      );
    }
    return list[int(rng, 0, list.length - 1)];
  }
  return undefined;
}

/** Several devices: an attack's own randomness, the same on each (or none, with one device). */
const roundRng = (s: DodgeState, no: number): RngState | undefined =>
  s.roundSeed === undefined ? undefined : seedRng(hashText(`${s.roundSeed}|round|${no}`));

/** An attack's parts as it starts in a box, going for a place. */
function attackParts(
  state: DodgeState,
  entry: PoolEntry,
  at: { box: Box; pos: Point; no: number; rng: RngState },
): { started: AttackStart; parts: Part[]; nextId: number } {
  let nextId = state.nextId;
  const ctx: AttackCtx = {
    level: state.level,
    easy: state.easy,
    time: state.time,
    box: at.box,
    pos: { ...at.pos },
    rng: at.rng,
    speed: state.speed,
    round: at.no,
    nextId: () => nextId++,
    tweak: entry.tweak,
    state,
  };
  const started = ATTACKS[entry.attack].start(ctx);
  const parts = [...started.parts];
  // Bear with a Sword: sometimes a row of claws comes in on top of a sword attack.
  if (
    entry.tweak.withClaws &&
    state.only === 'all' &&
    coin(at.rng, D.claws.withSword[state.level])
  ) {
    parts.push(oneClawRow(ctx, state.time));
  }
  return { started, parts, nextId };
}

/**
 * Starts a round of an attack: its parts, the box it happens in (the
 * attacker's, unless other attacks are already running in the current
 * one), and what's remembered.
 */
function startRound(s: DodgeState, rng: RngState, entry: PoolEntry): DodgeState {
  let state = s;
  // The sword bear's shrunk box lasts for a few of its attacks. From Tier III
  // any of its attacks can start it (22-minigame-revisions.md, section 5),
  // but never while another changer (a bear hug) is on.
  if (entry.attacker === 'swordBear') {
    state = { ...state, shrunkFor: Math.max(0, state.shrunkFor - 1) };
    const shrink =
      state.level >= D.sword.shrinkFrom &&
      state.shrunkFor <= 0 &&
      !state.rounds.some((r) => r.kind === 'changer') &&
      coin(rng, D.sword.shrinkChance);
    if (shrink) state = { ...state, shrunkFor: D.sword.shrinkSwings };
  }
  const alone = !state.rounds.some((r) => r.kind !== 'changer');
  const overlapped = state.rounds.some((r) => r.kind !== 'changer');
  const box = alone ? targetBox(entry.attacker, state).box : state.boxMove.to;
  const { started, parts, nextId } = attackParts(state, entry, {
    box,
    pos: state.pos,
    no: state.roundNo,
    rng: roundRng(state, state.roundNo) ?? rng,
  });
  const def = ATTACKS[entry.attack];
  const calmAt = Math.min(...parts.filter((p) => !p.child).map((p) => p.activeAt));
  const next: DodgeState = {
    ...state,
    ...started.patch,
    parts: [...state.parts, ...parts],
    rounds: [
      ...state.rounds,
      {
        no: state.roundNo,
        attacker: entry.attacker,
        attack: entry.attack,
        kind: def.kind,
        endsAt: started.endsAt,
        calmAt: Number.isFinite(calmAt) ? calmAt : state.time,
        box,
      },
    ],
    history: [...state.history, { attacker: entry.attacker, attack: entry.attack }].slice(-6),
    starts: [...state.starts, { at: state.time, attack: entry.attack, overlapped }],
    nextId,
    roundNo: state.roundNo + 1,
  };
  const showing = [...new Set(next.rounds.map((r) => r.attacker))];
  if (!alone) return { ...next, showing };
  const target = targetBox(entry.attacker, next);
  return { ...next, showing, boxMove: moveBoxTo(next, target.box), shrunk: target.shrunk };
}

/** Whether a round is over: its time has come, or all its parts are done. */
function roundOver(s: DodgeState, r: Round): boolean {
  if (r.endsAt !== 'parts') return s.time >= r.endsAt;
  return !s.parts.some((p) => p.round === r.no && !p.child);
}

/** Whether a round still holds up the next attack (a changer doesn't, once its warning is over). */
const holdsUp = (s: DodgeState, r: Round) => !(r.kind === 'changer' && s.time >= r.calmAt);

/** Starts the next attack if it's due, then decides when the one after comes. */
function schedule(s0: DodgeState, rng: RngState): DodgeState {
  let s = s0;
  if (s.nextAttackAt === null || s.time < s.nextAttackAt) return s;
  const entry = pick(s, rng);
  if (!entry) {
    // Nothing fits now: wait for the running attacks to end (or, with none, try again after the gap).
    const waitFor = s.rounds.some((r) => holdsUp(s, r));
    return { ...s, nextAttackAt: waitFor ? null : s.time + gapOf(s) };
  }
  s = startRound(s, rng, entry);
  // The next one overlaps this one (with the chance), or waits until they end.
  const running = s.rounds.filter((r) => holdsUp(s, r)).length;
  const overlap = running < s.maxAtOnce && nextFloat(rng) < s.overlapChance;
  return {
    ...s,
    nextAttackAt: overlap ? s.time + between(rng, ...D.overlapAfterSec[s.hudTier]) : null,
  };
}

// ── Several devices (88-minigames-online.md, section 2) ─────────────────────

const STILL: Point = { x: 0, y: 0 };

/** The copy with nobody in it moves on: the same on every device. */
function stepWorld(world: DodgeState, dt: number): DodgeState {
  const next = step(world, dt, STILL);
  return { ...next, pos: { x: next.box.cx, y: next.box.cy } };
}

/** The game takes what's the same on every device from that copy: the clock's attacks, the box, the weather. */
function followWorld(s: DodgeState, world: DodgeState): DodgeState {
  const taken = new Set(s.together?.sunTaken);
  return {
    ...s,
    secondHalf: world.secondHalf,
    box: world.box,
    boxMove: world.boxMove,
    shrunk: world.shrunk,
    shrunkFor: world.shrunkFor,
    rounds: world.rounds,
    history: world.history,
    starts: world.starts,
    nextAttackAt: world.nextAttackAt,
    showing: world.showing,
    roundNo: world.roundNo,
    ...(world.wind ? { wind: world.wind } : {}),
    ...(world.sun && s.sun
      ? {
          sun: {
            ...s.sun,
            spots: world.sun.spots.filter((sp) => !taken.has(sp.id)),
            nextAt: world.sun.nextAt,
            nextId: world.sun.nextId,
          },
        }
      : {}),
  };
}

/** The attacks the copy has just started, started here too: going for one of the players. */
function startSame(s0: DodgeState, world: DodgeState, from: number, rng: RngState): DodgeState {
  let s = s0;
  for (const r of world.rounds) {
    if (r.no < from) continue;
    const entry = pool(s.animal, rankOf(s), s.only, s.hudTier, s.eagle).find(
      (e) => e.attack === r.attack && e.attacker === r.attacker,
    );
    const own = roundRng(s, r.no);
    if (!entry || !own) continue;
    // What's already on the board is the copy's, so it's the same on every device.
    const board = { ...s, parts: world.parts.filter((p) => p.round !== r.no) };
    const { parts, nextId } = attackParts(board, entry, {
      box: r.box,
      pos: aimAt(s, r.no),
      no: r.no,
      rng: own,
    });
    // What it rolls later (where the fire's safe gaps are) starts from the same place too.
    Object.assign(rng, seedRng(hashText(`${s.roundSeed}|later|${r.no}`)));
    s = { ...s, parts: [...s.parts, ...parts], nextId };
  }
  return s;
}

/** A sun spot taken here is gone here, though it's still there for the others. */
function tookSun(s: DodgeState, before: DodgeState['sun']): DodgeState {
  if (!s.together || !before || !s.sun || s.sun.taken === before.taken) return s;
  const left = new Set(s.sun.spots.map((sp) => sp.id));
  const gone = before.spots.filter((sp) => !left.has(sp.id)).map((sp) => sp.id);
  return { ...s, together: { ...s.together, sunTaken: [...s.together.sunTaken, ...gone] } };
}

// ── A step ─────────────────────────────────────────────────────────────────

/**
 * Someone is hit: the active hiker loses a life (2 for a snipe); at none,
 * they're out and the next takes over.
 */
function hit(s: DodgeState, damage = 1): DodgeState {
  const who = s.active;
  const lives = { ...s.lives, [who]: Math.max(0, (s.lives[who] ?? 0) - damage) };
  const hits = { ...s.hits, [who]: (s.hits[who] ?? 0) + damage };
  let next: DodgeState = {
    ...s,
    lives,
    hits,
    safeFor: D.safeSec,
    lastHit: { hikerId: who, at: s.time, damage },
  };
  if (lives[who] === 0) {
    const nextUp = nextInLine(next, who);
    next = nextUp
      ? { ...next, active: nextUp, switchIn: next.switchSec }
      : next.together
        ? // Several players: this one watches the rest of it.
          { ...next, together: { ...next.together, out: true } }
        : // Pass and play: the part's player has nobody left, so the rest of
          // their part is skipped and the next part starts now.
          startPart(skipRest(next), (next.coop?.at ?? 0) + 1);
  }
  return next;
}

/** How close to a wall (px) counts as touching it: the sprite is held right against it. */
const WALL_TOUCH = 0.5;

/**
 * The walls the sprite touches, as the way back in from each: none, one, or
 * two in a corner.
 */
export function wallsTouched(s: Pick<DodgeState, 'pos'>, box: Box): Point {
  const e = edges(box);
  const p = s.pos;
  const x =
    p.x - SPRITE_HALF.w <= e.left + WALL_TOUCH
      ? 1
      : p.x + SPRITE_HALF.w >= e.right - WALL_TOUCH
        ? -1
        : 0;
  const y =
    p.y - SPRITE_HALF.h <= e.top + WALL_TOUCH
      ? 1
      : p.y + SPRITE_HALF.h >= e.bottom - WALL_TOUCH
        ? -1
        : 0;
  return { x, y };
}

/** A touch of a fire wall: a heart (with the usual safe time), and a push back in. */
function burnAtWalls(s: DodgeState): DodgeState {
  const box = effectiveBox(s);
  const F = D.fireWalls;
  const touched = wallsTouched(s, box);
  // A box squeezed too small to get clear of the fire doesn't burn on that side (Claude's call).
  const way = {
    x: box.w > 2 * (SPRITE_HALF.w + F.pushPx) ? touched.x : 0,
    y: box.h > 2 * (SPRITE_HALF.h + F.pushPx) ? touched.y : 0,
  };
  if (!way.x && !way.y) return s;
  const pushed = { x: s.pos.x + way.x * F.pushPx, y: s.pos.y + way.y * F.pushPx };
  const burned = hit({ ...s, pos: keepOut(pushed, box, blocksNow(s)) }, F.hearts);
  return {
    ...burned,
    // It stops: the speed into the wall is gone (ice or the hot floor's heading too).
    vel: { x: 0, y: 0 },
    ...(burned.heading
      ? { heading: { x: way.x || burned.heading.x, y: way.y || burned.heading.y } }
      : {}),
    ...(burned.lastHit ? { lastHit: { ...burned.lastHit, burn: true as const } } : {}),
  };
}

/** Every sprite in the box: this device's, and the other players'. (The world with nobody in it has none.) */
function spritesIn(s: DodgeState): readonly Point[] {
  if (!s.together) return s.roundSeed === undefined ? [s.pos] : [];
  const others = s.together.others.filter((o) => !o.out).map((o) => o.pos);
  return s.together.out ? others : [s.pos, ...others];
}

const worldOf = (s: DodgeState, dt: number, rng: RngState, ids: { next: number }): World => ({
  time: s.time,
  dt,
  level: s.level,
  easy: s.easy,
  box: effectiveBox(s),
  pos: s.pos,
  aim: s.pos,
  sprites: spritesIn(s),
  rng,
  nextId: () => ids.next++,
  parts: s.parts,
});

/**
 * Every shape that can hit right now, for the testing tab's "Show hitboxes"
 * (a hit that only happens at one moment, like a bite's snap, shows for
 * `window` seconds after it).
 */
/**
 * What of these kinds can hit right now (their real shapes, not what's
 * coming): the demo bot won't walk through the Woods Monster's burning fire.
 */
export function liveShapes(s: DodgeState, kinds: readonly Part['kind'][]): Shape[] {
  const parts = s.parts.filter((p) => kinds.includes(p.kind));
  if (!parts.length) return [];
  const w = worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
  return parts.flatMap((p) => rulesFor(p).shapes(p, w, s.time));
}

export function hitShapes(s: DodgeState, window = 0.15): Shape[] {
  const w = worldOf(s, 0, [...s.rng] as RngState, { next: s.nextId });
  return s.parts.flatMap((p) => {
    const rules = rulesFor(p);
    return (rules.outline ?? rules.shapes)(p, w, s.time - window);
  });
}

/**
 * The hot floor's steering (48, section 6.2): a new press sets the way the
 * sprite goes; turning sharply gives a burst. Holding the same press does
 * nothing more, so a bounce off a wall stands. Letting go keeps it going.
 */
function steerHot(s: DodgeState, dir: Point, len: number): DodgeState {
  if (len <= 0.01) return s.pressed ? { ...s, pressed: undefined } : s;
  const way = { x: dir.x / len, y: dir.y / len };
  const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
  const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
  if (s.pressed && dot(way, s.pressed) >= cos(D.hot.pressDeg)) return s;
  const turned = !!s.heading && dot(way, s.heading) < cos(D.hot.turnDeg);
  return {
    ...s,
    heading: way,
    pressed: way,
    ...(turned ? { burstUntil: s.time + D.hot.burstSec } : {}),
  };
}

/**
 * Moves the game on by `dt` seconds with the player's input (a direction,
 * up to length 1): the clock, switching, the box, the sprite, the attacks,
 * and hits.
 */
export function step(s0: DodgeState, dt: number, input: Point): DodgeState {
  // Pass and play: still while the device passes.
  if (s0.over || s0.coop?.wait) return s0;
  let s: DodgeState = { ...s0, time: s0.time + dt };
  // Pass and play: a new part starts (and stands still for the handoff).
  if (s.coop) {
    const at = partIndexAt(s.coop.parts, s.time);
    if (at > s.coop.at) {
      s = startPart(s, at);
      if (s.over || s.coop?.wait) return s;
    }
  }
  // Several devices: the copy that's the same on each moves on first.
  const world = s.together && stepWorld(s.together.world, dt);
  if (world) {
    s = followWorld({ ...s, together: { ...s.together!, world } }, world);
  }
  /** This player's hikers are all out: they're only watching. */
  const watching = !!s.together?.out;
  const rng = [...s.rng] as RngState;
  s.rng = rng;

  // Switching hikers.
  if (switches(s)) {
    const switchIn = s.switchIn - dt;
    s =
      switchIn <= 0
        ? { ...s, active: nextInLine(s, s.active)!, switchIn: s.switchSec }
        : { ...s, switchIn };
  }
  s.safeFor = Math.max(0, s.safeFor - dt);

  // The Woods Monster: at half time the woods close in (at every tier).
  if (!world && s.animal === 'monster' && !s.secondHalf && s.time >= s.lengthSec / 2) {
    s = { ...s, secondHalf: true };
    s.boxMove = moveBoxTo(s, targetBox('monster', s).box, D.monster.shrinkSec);
  }

  // The box moves to its size; the sprite moves (slower in honey, a trap or
  // on sand), stays inside, and keeps out of holes and the Ant Hill.
  s.box = boxAt(s.boxMove, s.time);
  // The weather moves on (53, section 9): the wind's gusts and lulls, and
  // the sun spots coming and going, from the weather's own stream.
  if (!world && s.wxRng && (s.wind || s.sun)) {
    const wx = [...s.wxRng] as RngState;
    s.wxRng = wx;
    if (s.wind) s.wind = windAt(s.wind, s.time, wx);
    if (s.sun) s.sun = sunAt(s.sun, s.time, effectiveBox(s), s.pos, wx, blocksNow(s));
  }
  const len = Math.hypot(input.x, input.y);
  const dir = len > 1 ? { x: input.x / len, y: input.y / len } : input;
  const icy = onIce(s);
  // The hot floor (48, section 6.2): never stops; ice (a puddle) still slides.
  const hot = !!s.hot && !icy;
  const top =
    D.moveSpeed *
    (inHoney(s) ? D.honey.slow : 1) *
    (slowed(s) ? D.gun.traps.slow : 1) *
    (s.hot ? D.hot.speed : 1) *
    // Sand and snow slow it; ice wins over sand (the Freeagle's oil puddles).
    (!icy && onSand(s) ? D.sand.speed : 1) *
    (!icy && onSnow(s) ? WX.snow.speed : 1) *
    // A heat wave tires it; a sun spot's burst speeds it up (53, section 9.4).
    heatSpeed(s) *
    // Rune circles (76, section 9.2): purple slows it inside, yellow speeds it up.
    partSpeed(s) *
    (1 + (s.faster?.[s.active] ?? 0));
  // How much it slides: all of ice's on ice, part of it in the rain (53, section 9.1).
  const slide = icy ? 1 : rainSlick(s) ? WX.rain.slide : 0;
  // On ice the sprite speeds up and slides (section 9.4); elsewhere it goes where it's steered.
  let vel: Point;
  if (hot) {
    s = steerHot(s, dir, len);
    const pace = top * (s.time < (s.burstUntil ?? -1) ? D.hot.burst : 1);
    vel = s.heading ? { x: s.heading.x * pace, y: s.heading.y * pace } : { x: 0, y: 0 };
  } else if (slide > 0) {
    // Less slide: it speeds up and slows down faster, by the same share.
    if (len > 0.01) {
      const accel = (D.ice.accel / slide) * dt;
      const v = { x: s.vel.x + dir.x * accel, y: s.vel.y + dir.y * accel };
      const most = top * Math.min(1, len);
      const speed = Math.hypot(v.x, v.y);
      vel = speed > most ? { x: (v.x / speed) * most, y: (v.y / speed) * most } : v;
    } else {
      const f = Math.exp(-(s.friction / slide) * dt);
      vel = { x: s.vel.x * f, y: s.vel.y * f };
    }
  } else {
    vel = { x: dir.x * top, y: dir.y * top };
  }
  const push = pushNow(s, top);
  const want = { x: s.pos.x + (vel.x + push.x) * dt, y: s.pos.y + (vel.y + push.y) * dt };
  s.pos = keepOut(want, effectiveBox(s), blocksNow(s));
  const stopX = Math.abs(s.pos.x - want.x) > 1e-6;
  const stopY = Math.abs(s.pos.y - want.y) > 1e-6;
  if (hot && s.heading) {
    // On the hot floor it bounces off the walls.
    const h = s.heading;
    const bx = stopX && Math.sign(h.x) === Math.sign(want.x - s.pos.x);
    const by = stopY && Math.sign(h.y) === Math.sign(want.y - s.pos.y);
    if (bx || by) {
      s.heading = { x: bx ? -h.x : h.x, y: by ? -h.y : h.y };
      vel = { x: bx ? -vel.x : vel.x, y: by ? -vel.y : vel.y };
    }
  } else {
    // It stops at the walls: the speed into a wall is gone.
    if (stopX) vel = { ...vel, x: 0 };
    if (stopY) vel = { ...vel, y: 0 };
  }
  s.vel = vel;
  // A sun spot under the sprite is taken (53, section 9.4).
  if (s.sun?.spots.length && !watching) {
    const sun = s.sun;
    s = tookSun({ ...s, sun: takeSun(sun, s.time, s.pos) }, sun);
  }

  // The next attack, when it's due.
  s = world ? startSame(s, world, s0.roundNo, rng) : schedule(s, rng);

  // The parts move (and can make new ones: shrapnel, crumbs, puddles, nuts).
  const ids = { next: s.nextId };
  const w = worldOf(s, dt, rng, ids);
  const parts: Part[] = [];
  for (const p0 of s.parts) {
    const rules = rulesFor(p0);
    // With several players, each attack is after one of them.
    const at = world ? { ...w, aim: aimAt(s, p0.round) } : w;
    const moved = rules.update ? rules.update(p0, at) : { part: p0 };
    if (!rules.done(moved.part, w)) parts.push(moved.part);
    if (moved.spawn) parts.push(...moved.spawn);
  }
  s = { ...s, parts, nextId: ids.next };

  // Any that touch the sprite hit (once its safety is over): the most
  // hearts any of them costs, and a trap snaps shut and slows it.
  if (s.safeFor <= 0 && !watching) {
    const wNow = { ...w, box: effectiveBox(s), parts: s.parts };
    let damage = 0;
    let slowSec = 0;
    const after = s.parts.map((p) => {
      const rules = rulesFor(p);
      if (!rules.shapes(p, wNow, s0.time).some((sh) => touches(sh, s.pos, D.hitRadius))) return p;
      damage = Math.max(damage, rules.damage?.(p) ?? 1);
      if (!rules.onHit) return p;
      const out = rules.onHit(p, wNow);
      slowSec = Math.max(slowSec, out.slowSec ?? 0);
      return out.part;
    });
    if (damage > 0) {
      s = { ...s, parts: after };
      if (slowSec > 0) s = { ...s, slowUntil: Math.max(s.slowUntil, s.time + slowSec) };
      s = hit(s, damage);
    }
  }
  // The sprite is pushed back inside if the box moved under it (and out of any new hole).
  s = { ...s, pos: keepOut(s.pos, effectiveBox(s), blocksNow(s)) };
  // Fire walls (56, section 10.3): touching one while not safe burns a heart, and pushes it back in.
  if (s.fireWalls && s.safeFor <= 0 && !s.over && !watching) s = burnAtWalls(s);

  // Finished attacks go; once none holds up the next, it comes after the level's gap.
  // (With several devices, the copy says.)
  if (!world) {
    const rounds = s.rounds.filter((r) => !roundOver(s, r));
    if (rounds.length !== s.rounds.length) s = { ...s, rounds, showing: showingNow(s, rounds) };
    if (s.nextAttackAt === null && !s.rounds.some((r) => holdsUp(s, r))) {
      s = { ...s, nextAttackAt: s.time + gapOf(s) };
    }
  }
  // The clock.
  if (s.time >= s.lengthSec || allOut(s)) s = { ...s, over: true };
  return s;
}

/** Who's shown attacking: whoever has a round on, or the last one while none is. */
const showingNow = (s: DodgeState, rounds: readonly Round[]): Attacker[] =>
  rounds.length ? [...new Set(rounds.map((r) => r.attacker))] : s.showing;

/**
 * A hiker with lives left passes, with their hits; a hiker who ran out fails.
 * Everyone through without a hit is `clean` (the Untouchable stamp).
 */
export function result(s: DodgeState): MinigameResult {
  const clean =
    s.order.length > 0 && s.order.every((id) => (s.lives[id] ?? 0) > 0 && (s.hits[id] ?? 0) === 0);
  return {
    ...passFailResult(s.order, (id) => (s.lives[id] ?? 0) > 0),
    hits: { ...s.hits },
    ...(clean ? { clean: true as const } : {}),
  };
}
