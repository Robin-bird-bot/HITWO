/**
 * The Woods Monster's attacks (docs/design/12-minigames-dodge.md, section
 * 12). He's the night events' monster, with two cultists holding candles
 * beside the box, and he's meant to be really hard.
 *
 * - **Fire** (Wyatt's idea; area; 76-daily-paths-geocache-and-gallery.md,
 *   section 9.1): flames reach the far wall in columns, in two waves, each
 *   burning column warned by a "!" at its end: first from the ceiling, and
 *   once those have sunk, from the floor
 *   (82-woods-monster-citro-tub-and-fixes.md, section 1.5). A few columns
 *   never burn and have no "!" (fewer at higher tiers). From Tier III two
 *   more waves follow, in rows: from the left wall, then from the right
 *   (84-woods-monster-entrance-gift-and-song.md, section 5.2).
 * - **Long arms** (Wyatt's idea; missile): two long arms reach out from
 *   behind his head, taking turns. One winds up beside him, aiming at the
 *   sprite (a dotted line and a "!"), then thrusts down along the line,
 *   grabs and pulls back, while the other winds up.
 * - **Glare** (area; it was The Eye): his eyes flash red, then a beam from
 *   each eye sweeps across the box, the two in opposite directions;
 *   staying in one a moment is a hit.
 *
 * And:
 * - **Grasping hands** (missile): a chain of hands bursts up where the
 *   sprite is, each warned by a crack a moment before.
 * - **Candle wisps** (missile): wisps drift from the cultists' candles
 *   toward the sprite, turning slowly, and fade after a while. From Tier IV
 *   two more cultists stand by the box's bottom (82, section 1.7), and at
 *   Tier V two more by its middle (84, section 5.1).
 * - **Rune beams** (area): lines flash, then burn. Tier III: sometimes a
 *   5-line star through the middle.
 * - **Rune circles** (area; 76, section 9.2; 82, sections 1.1 to 1.4): runes
 *   draw a ring around the sprite; when it closes it takes a color by tier,
 *   and the next attack can come while it lasts. Purple slows and pulls the
 *   sprite in, red hurts, yellow throws stars out but speeds the sprite up,
 *   orange draws stars in to its middle, and blue's inside is the only safe
 *   spot when its fire comes. From Tier III there can be more than one, but
 *   never two attacks' circles at once.
 * - **Darkness** (changer, Tier III second half): the box goes dark but for
 *   a light around the sprite; other attacks and their warnings go on.
 */
import { BALANCE } from '../../../config/balance';
import { int, weightedPick } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import {
  between,
  coin,
  count,
  DEG,
  dist,
  edges,
  onSide,
  oneOf,
  SIDES,
  spotIn,
  unit,
  type Box,
} from '../geometry';
import { MONSTER_EYES, portraitAt } from '../animals';
import { touches, type Point, type Shape } from '../shapes';
import type { AttackCtx, AttackDef, PartBase, PartRules, World } from '../types';
import { base, from, warnFor } from './common';

const D = BALANCE.minigames.dodge;

/**
 * The cultists' candles (where wisps come from): the tips of `candle.png`,
 * as in mockup 14. The first two are beside the top of the box; from Tier
 * IV two more stand by its bottom (82, section 1.7), `up` units above its
 * bottom edge and moving with it; at Tier V two more stand halfway between
 * the two pairs (84, section 5.1), so they move with the box too. The
 * portraits draw them here.
 */
export const CANDLES: readonly { x: number; y?: number; up?: number; between?: true }[] = [
  { x: 55, y: 78 },
  { x: 265, y: 78 },
  { x: 55, up: 3 },
  { x: 265, up: 3 },
  { x: 55, between: true },
  { x: 265, between: true },
];

/** How many candles are lit at a tier: 2, 4 from Tier IV, 6 at Tier V. */
export const candlesAt = (tier: Tier): number =>
  tier >= D.wisps.sixFrom ? 6 : tier >= D.wisps.fourFrom ? 4 : 2;

/** Where a candle's flame is, by the box as it is now. */
export function candleAt(k: number, box: Box): Point {
  const c = CANDLES[k] ?? CANDLES[0]!;
  if (c.between) {
    // Halfway between the pair above and the pair below on its side.
    return { x: c.x, y: (candleAt(0, box).y + candleAt(2, box).y) / 2 };
  }
  return { x: c.x, y: c.y ?? edges(box).bottom - (c.up ?? 0) };
}

// ── Parts ──────────────────────────────────────────────────────────────────

/**
 * A flame rising from the floor (or the ceiling) in one column of the box,
 * to the far wall (76, section 9.1), or from a side wall in one row of it
 * (84, section 5.2).
 */
export interface FlamePart extends PartBase {
  kind: 'flame';
  /**
   * Its middle and width as shares of the box's width (a row's: of its
   * height), so it follows the box as it is now.
   */
  u: number;
  uw: number;
  ceiling?: true;
  /** A row's: the wall it comes from. */
  wall?: 'left' | 'right';
  /** The share of its length at full width; the rest narrows to its tip. */
  fullFor: number;
  /** Its wave (3 and 4: the walls), and when its "!" turns bright (once the wave before starts sinking). */
  wave: 1 | 2 | 3 | 4;
  brightAt: number;
  riseSec: number;
  flickerSec: number;
  sinkSec: number;
}

/**
 * The walls' two waves, waiting (84, section 5.2): their rows are picked at
 * `activeAt`, as the floor's wave starts sinking, by where the sprite is
 * then, so one safe row is always within its reach.
 */
export interface FireRowsPart extends PartBase {
  kind: 'fireRows';
  rows: number;
  /** How many of them never burn. */
  safe: number;
  planned?: true;
  /** When each wall's wave rises. */
  leftAt: number;
  rightAt: number;
}

/** A hand bursting up where the sprite was when its crack showed (`warnAt`), at `activeAt`. */
export interface HandPart extends PartBase {
  kind: 'hand';
  x: number;
  y: number;
  aimPending?: true;
  riseSec: number;
  grabSec: number;
}

/** A wisp drifting from a candle toward the sprite, turning slowly. */
export interface WispPart extends PartBase {
  kind: 'wisp';
  candle: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  /** The fastest it turns (radians a second), and when it fades out. */
  turn: number;
  until: number;
}

/** A rune beam: a line that flashes, then burns. */
export interface BeamPart extends PartBase {
  kind: 'beam';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  half: number;
  endAt: number;
}

/** A rune circle's colors (76, section 9.2; orange: 82, section 1.3). */
export type RuneColor = 'purple' | 'red' | 'yellow' | 'orange' | 'blue';
export const RUNE_COLORS: readonly RuneColor[] = ['purple', 'red', 'yellow', 'orange', 'blue'];

/**
 * A rune circle drawing itself around a spot; when it closes (`activeAt`)
 * it shows its color, which says what it does, until `endAt`.
 */
export interface RitualPart extends PartBase {
  kind: 'ritual';
  cx: number;
  cy: number;
  r: number;
  runes: number;
  /** Rolled at the start, shown when it closes. */
  color: RuneColor;
  endAt: number;
  /** Blue: when its "!" shows, and when its fire starts coming in from the walls. */
  bangAt?: number;
  flamesAt?: number;
  /** Whether it shows its color's sign (82, section 1.4: not at Tier V). */
  sign?: true;
  /** Purple: it pulls from anywhere in the box, not only from inside it. */
  pullsFar?: true;
  /** Yellow and orange: the next ring of stars and its turn (radians). */
  nextStarAt?: number;
  starTurn?: number;
  /** Yellow: whether the sprite was inside last step, and its speed-up. */
  inside?: true;
  boostUntil?: number;
}

/**
 * One of a yellow rune circle's stars, flying out from its middle, or one of
 * an orange circle's, flying in to it (82, section 1.3).
 */
export interface RuneStarPart extends PartBase {
  kind: 'runeStar';
  child: true;
  /** Orange's: how far it flies before it reaches the middle and goes. */
  inTo?: number;
  x0: number;
  y0: number;
  /** Its way (a unit vector), speed and size. */
  dx: number;
  dy: number;
  speed: number;
  r: number;
}

/**
 * Glare: a beam from each of his eyes (on screen), each one's middle at
 * the floor going from `from` to `to` (x) over `sweepSec` from `activeAt`.
 */
export interface GlarePart extends PartBase {
  kind: 'glare';
  eyes: readonly [Point, Point];
  from: readonly [number, number];
  to: readonly [number, number];
  sweepSec: number;
  width: number;
  /** How long the sprite has been in a beam, and whether that's long enough to hit this step. */
  gaze: number;
  firing?: true;
}

/**
 * One thrust of a long arm: its shoulder (behind his head), which side it
 * reaches from (−1 left, 1 right), and its target (set when the wind-up
 * starts, where the sprite is then). Wind-up from `warnAt`, the thrust from
 * `activeAt`, the grab from `grabAt`, the pull back from `pullAt` to `endAt`.
 */
export interface ArmPart extends PartBase {
  kind: 'arm';
  side: -1 | 1;
  shoulder: Point;
  target?: Point;
  grabAt: number;
  pullAt: number;
  endAt: number;
}

/** Darkness: the box goes dark but for a light around the sprite, until `until`. */
export interface DarkPart extends PartBase {
  kind: 'dark';
  until: number;
  light: number;
}

export type MonsterPart =
  | FlamePart
  | FireRowsPart
  | HandPart
  | WispPart
  | BeamPart
  | RitualPart
  | RuneStarPart
  | GlarePart
  | ArmPart
  | DarkPart;

// ── Fire ───────────────────────────────────────────────────────────────────

const F = D.fire;

/** How long a flame is now (units): rising to the far wall, flickering, then sinking. */
export function flameHeight(p: FlamePart, box: Box, time: number): number {
  const full = p.wall ? box.w : box.h;
  const t = time - p.activeAt;
  if (t <= 0) return 0;
  if (t < p.riseSec) return full * (t / p.riseSec);
  if (t < p.riseSec + p.flickerSec) return full;
  const sink = t - p.riseSec - p.flickerSec;
  return sink < p.sinkSec ? full * (1 - sink / p.sinkSec) : 0;
}

/** A flame's base (its middle on the floor, ceiling or wall, and its width), in the box as it is now. */
export function flameBase(p: FlamePart, box: Box): { x: number; y: number; w: number } {
  const e = edges(box);
  if (p.wall) {
    return { x: p.wall === 'left' ? e.left : e.right, y: e.top + p.u * box.h, w: p.uw * box.h };
  }
  return { x: e.left + p.u * box.w, y: p.ceiling ? e.top : e.bottom, w: p.uw * box.w };
}

/** The columns' range at a tier: [10–12] at Tiers I–II, [12–14] from III. */
export const fireColumns = (tier: Tier): readonly [number, number] =>
  tier <= 2 ? F.columns.low : F.columns.high;

/** The rows' range at a tier (84, section 5.2): [7–8] at Tier III, [8–9] at IV and V; none below. */
export const fireRows = (tier: Tier): readonly [number, number] | undefined => F.rows[tier];

/**
 * Which columns burn, and in which wave (76, section 9.1): `safe` columns
 * never burn, one of them within reach of the sprite (`nearSafe`). The
 * columns the sprite touches (`here`), and any between them and that safe
 * column, wait for wave 2, so standing still survives wave 1 and there's
 * always time to get across. The rest split about half and half. The walls'
 * rows are planned the same way, by the sprite's y (84, section 5.2).
 */
export function planFire(
  rng: RngState,
  n: number,
  safeCount: number,
  here: readonly number[],
  nearSafe: readonly number[],
): { safe: number[]; wave1: number[]; wave2: number[] } {
  const all = Array.from({ length: n }, (_, c) => c);
  const first = nearSafe.length ? oneOf(rng, nearSafe) : (here[0] ?? 0);
  const safe = new Set([first]);
  while (safe.size < Math.min(n - 1, safeCount)) {
    safe.add(
      oneOf(
        rng,
        all.filter((c) => !safe.has(c)),
      ),
    );
  }
  // On the way: from the columns the sprite touches to that safe one.
  const lo = Math.min(first, ...here);
  const hi = Math.max(first, ...here);
  const burning = all.filter((c) => !safe.has(c));
  // A seeded shuffle, then about half go first, never one on the way.
  for (let i = burning.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [burning[i], burning[j]] = [burning[j]!, burning[i]!];
  }
  const firstCount = coin(rng) ? Math.floor(burning.length / 2) : Math.ceil(burning.length / 2);
  const wave1: number[] = [];
  const wave2: number[] = [];
  for (const c of burning) {
    if ((c < lo || c > hi) && wave1.length < firstCount) wave1.push(c);
    else wave2.push(c);
  }
  const byCol = (a: number, b: number) => a - b;
  return { safe: [...safe].sort(byCol), wave1: wave1.sort(byCol), wave2: wave2.sort(byCol) };
}

/**
 * The columns a sprite at `x` touches: its own, and any whose flame would
 * reach its hitbox (it may stand near a column's edge).
 */
export const columnsAt = (box: Box, n: number, x: number): number[] =>
  slicesAt(edges(box).left, box.w, n, x);

/** The rows a sprite at `y` touches, the same way (84, section 5.2). */
export const rowsAt = (box: Box, n: number, y: number): number[] =>
  slicesAt(edges(box).top, box.h, n, y);

/** Of `n` slices of a side (from `start`, `size` long), the ones a sprite at `at` touches. */
function slicesAt(start: number, size: number, n: number, at: number): number[] {
  const each = size / n;
  const reach = (F.width * each) / 2 + D.hitRadius;
  const own = Math.max(0, Math.min(n - 1, Math.floor((at - start) / each)));
  return Array.from({ length: n }, (_, c) => c).filter(
    (c) => c === own || Math.abs(start + (c + 0.5) * each - at) < reach,
  );
}

/** Of `n` slices of a side, the ones whose middle is within the sprite's reach (`reachToSafe`). */
const slicesNear = (start: number, size: number, n: number, at: number): number[] =>
  Array.from({ length: n }, (_, c) => c).filter(
    (c) => Math.abs(start + ((c + 0.5) * size) / n - at) <= F.reachToSafe,
  );

export const FIRE: AttackDef = {
  id: 'fire',
  name: 'Fire tongues',
  kind: 'area',
  // Not under a blue rune circle: its columns could burn the only safe spot (my call).
  waits: (s) => ritualsOn(s.parts, s.time).some((p) => p.color === 'blue'),
  start(ctx) {
    const tier = ctx.state.hudTier;
    const box = ctx.box;
    const e = edges(box);
    const n = count(ctx.rng, fireColumns(tier));
    const here = columnsAt(box, n, ctx.pos.x);
    const near = slicesNear(e.left, box.w, n, ctx.pos.x);
    const plan = planFire(ctx.rng, n, F.safe[tier - 1]!, here, near);
    // Wave 1 from the ceiling; wave 2 from the floor, once wave 1 has gone (82, section 1.5).
    const first = ctx.time + warnFor(ctx);
    const sinking = first + F.riseSec + F.flickerSec;
    const second = sinking + F.sinkSec + F.waveGapSec[tier - 1]!;
    const flame = (c: number, wave: 1 | 2): FlamePart => ({
      kind: 'flame',
      ...base(ctx, ctx.time, wave === 1 ? first : second),
      u: (c + 0.5) / n,
      uw: F.width / n,
      ...(wave === 1 ? { ceiling: true as const } : {}),
      fullFor: F.fullFor,
      wave,
      brightAt: wave === 1 ? ctx.time : sinking,
      riseSec: F.riseSec,
      flickerSec: F.flickerSec,
      sinkSec: F.sinkSec,
    });
    const parts: MonsterPart[] = [
      ...plan.wave1.map((c) => flame(c, 1)),
      ...plan.wave2.map((c) => flame(c, 2)),
    ];
    // From Tier III, then the walls: the left one, and the right (84, section 5.2).
    const rows = fireRows(tier);
    if (rows) {
      const gap = F.waveGapSec[tier - 1]!;
      const rise = (before: number) => before + F.riseSec + F.flickerSec + F.sinkSec + gap;
      // They're picked, and warned, as the floor's wave starts sinking; never less warning than any attack's.
      const planAt = second + F.riseSec + F.flickerSec;
      const leftAt = Math.max(rise(second), planAt + warnFor(ctx));
      parts.push({
        kind: 'fireRows',
        ...base(ctx, ctx.time, planAt),
        rows: count(ctx.rng, rows),
        safe: F.safe[tier - 1]!,
        leftAt,
        rightAt: rise(leftAt),
      });
    }
    return { parts, endsAt: 'parts' };
  },
};

/** The walls' waves, picked by where the sprite is: the left wall's rows, then the right's. */
function wallFlames(p: FireRowsPart, w: World): FlamePart[] {
  const e = edges(w.box);
  const n = p.rows;
  const plan = planFire(
    w.rng,
    n,
    p.safe,
    rowsAt(w.box, n, w.pos.y),
    slicesNear(e.top, w.box.h, n, w.pos.y),
  );
  const flame = (c: number, wall: 'left' | 'right'): FlamePart => {
    const activeAt = wall === 'left' ? p.leftAt : p.rightAt;
    return {
      kind: 'flame',
      id: w.nextId(),
      round: p.round,
      warnAt: p.activeAt,
      activeAt,
      u: (c + 0.5) / n,
      uw: F.width / n,
      wall,
      fullFor: F.fullFor,
      wave: wall === 'left' ? 3 : 4,
      brightAt: wall === 'left' ? p.activeAt : p.leftAt + F.riseSec + F.flickerSec,
      riseSec: F.riseSec,
      flickerSec: F.flickerSec,
      sinkSec: F.sinkSec,
    };
  };
  return [...plan.wave1.map((c) => flame(c, 'left')), ...plan.wave2.map((c) => flame(c, 'right'))];
}

const FIRE_ROWS_RULES: PartRules<FireRowsPart> = {
  update(p, w) {
    if (p.planned || w.time < p.activeAt) return { part: p };
    return { part: { ...p, planned: true }, spawn: wallFlames(p, w) };
  },
  shapes: () => [],
  done: (p) => !!p.planned,
};

/**
 * A flame's hit shape now: full width for `fullFor` of its length (a
 * rectangle), then narrowing to its tip (a triangle); none while it's down.
 */
export function flameShapes(p: FlamePart, box: Box, time: number): Shape[] {
  const h = flameHeight(p, box, time);
  if (h < 0.5) return [];
  const b = flameBase(p, box);
  const body = h * p.fullFor;
  if (p.wall) {
    const out = p.wall === 'left' ? 1 : -1;
    const neckX = b.x + out * body;
    return [
      { kind: 'rect', x: Math.min(b.x, neckX), y: b.y - b.w / 2, w: body, h: b.w },
      {
        kind: 'triangle',
        points: [
          { x: neckX, y: b.y - b.w / 2 },
          { x: neckX, y: b.y + b.w / 2 },
          { x: b.x + out * h, y: b.y },
        ],
      },
    ];
  }
  const way = p.ceiling ? 1 : -1;
  const neck = b.y + way * body;
  const tip = b.y + way * h;
  return [
    { kind: 'rect', x: b.x - b.w / 2, y: Math.min(b.y, neck), w: b.w, h: body },
    {
      kind: 'triangle',
      points: [
        { x: b.x - b.w / 2, y: neck },
        { x: b.x + b.w / 2, y: neck },
        { x: b.x, y: tip },
      ],
    },
  ];
}

const FLAME_RULES: PartRules<FlamePart> = {
  shapes: (p, w) => flameShapes(p, w.box, w.time),
  // Dangerous from its "!" on: the bot and "Show hitboxes" see it at full length while it warns and rises.
  outline: (p, w) => flameShapes(p, w.box, Math.max(w.time, p.activeAt + p.riseSec)),
  done: (p, w) => w.time > p.activeAt + p.riseSec + p.flickerSec + p.sinkSec,
};

// ── Grasping hands ─────────────────────────────────────────────────────────

const HA = D.hands;

/** hand.png is 10 × 14, its wrist at the bottom: it stands with its wrist at the sprite's feet. */
export const HAND = { w: 10, h: 14, below: 6 } as const;

/** How far up a hand is (0 to 1): rising, grabbing, sinking. */
export function handUp(p: HandPart, time: number): number {
  const t = time - p.activeAt;
  if (t <= 0) return 0;
  if (t < p.riseSec) return t / p.riseSec;
  if (t < p.riseSec + p.grabSec) return 1;
  const sink = t - p.riseSec - p.grabSec;
  return sink < p.riseSec ? 1 - sink / p.riseSec : 0;
}

export const HANDS: AttackDef = {
  id: 'hands',
  name: 'Grasping hands',
  kind: 'missile',
  start(ctx) {
    const n = count(ctx.rng, HA.count[ctx.state.hudTier - 1]!);
    const parts = Array.from({ length: n }, (_, k): HandPart => {
      const warnAt = ctx.time + k * HA.everySec;
      return {
        kind: 'hand',
        ...base(ctx, warnAt, warnAt + warnFor(ctx, HA.crackSec)),
        x: ctx.pos.x,
        y: ctx.pos.y,
        aimPending: true,
        riseSec: HA.riseSec,
        grabSec: HA.grabSec,
      };
    });
    return { parts, endsAt: 'parts' };
  },
};

const HAND_RULES: PartRules<HandPart> = {
  update(p, w) {
    // Each one where the sprite is when its crack shows.
    if (!p.aimPending || w.time < p.warnAt) return { part: p };
    const part: HandPart = { ...p, x: w.pos.x, y: w.pos.y };
    delete part.aimPending;
    return { part };
  },
  shapes(p, w) {
    const t = w.time - p.activeAt;
    if (t < 0 || t > p.riseSec + p.grabSec) return [];
    const bottom = p.y + HAND.below;
    return [{ kind: 'rect', x: p.x - 4, y: bottom - HAND.h + 1, w: 8, h: HAND.h - 1 }];
  },
  done: (p, w) => w.time > p.activeAt + 2 * p.riseSec + p.grabSec,
};

// ── Candle wisps ───────────────────────────────────────────────────────────

const WI = D.wisps;

export const WISPS: AttackDef = {
  id: 'wisps',
  name: 'Candle wisps',
  kind: 'missile',
  start(ctx) {
    const tier = ctx.state.hudTier;
    const n = count(ctx.rng, WI.count[tier - 1]!);
    // From the lit candles in turn, a random one first.
    const lit = candlesAt(tier);
    const first = int(ctx.rng, 0, lit - 1);
    const parts = Array.from({ length: n }, (_, k): WispPart => {
      const warnAt = ctx.time + k * WI.everySec;
      const activeAt = warnAt + warnFor(ctx);
      const candle = (first + k) % lit;
      const at = candleAt(candle, ctx.box);
      return {
        kind: 'wisp',
        ...base(ctx, warnAt, activeAt),
        candle,
        x: at.x,
        y: at.y,
        vx: 0,
        vy: 0,
        speed: WI.speed * ctx.speed,
        turn: WI.turnDegPerSec * DEG,
        until: activeAt + WI.lifeSec,
      };
    });
    return { parts, endsAt: 'parts' };
  },
};

const WISP_RULES: PartRules<WispPart> = {
  update(p, w) {
    if (w.time < p.activeAt) {
      // Still on its candle, which may be moving with the box.
      const at = candleAt(p.candle, w.box);
      return { part: at.x === p.x && at.y === p.y ? p : { ...p, x: at.x, y: at.y } };
    }
    const want = unit({ x: w.pos.x - p.x, y: w.pos.y - p.y });
    let dir: Point;
    if (!p.vx && !p.vy) {
      dir = want;
    } else {
      // It can only turn so fast, so it can be outrun.
      const now = Math.atan2(p.vy, p.vx);
      let diff = Math.atan2(want.y, want.x) - now;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const step = Math.max(-p.turn * w.dt, Math.min(p.turn * w.dt, diff));
      dir = { x: Math.cos(now + step), y: Math.sin(now + step) };
    }
    const vx = dir.x * p.speed;
    const vy = dir.y * p.speed;
    return { part: { ...p, vx, vy, x: p.x + vx * w.dt, y: p.y + vy * w.dt } };
  },
  shapes(p, w) {
    if (w.time < p.activeAt || w.time > p.until) return [];
    return [{ kind: 'circle', x: p.x, y: p.y, r: WI.radius }];
  },
  done: (p, w) => w.time > p.until,
};

// ── Rune beams ─────────────────────────────────────────────────────────────

const RB = D.runes;

/** The whole of the line through a and b that's inside the box. */
function clipToBox(box: Box, a: Point, b: Point): [Point, Point] {
  const e = edges(box);
  const d = unit({ x: b.x - a.x, y: b.y - a.y });
  let lo = -Infinity;
  let hi = Infinity;
  const slab = (p: number, v: number, min: number, max: number) => {
    if (Math.abs(v) < 1e-9) return;
    const t1 = (min - p) / v;
    const t2 = (max - p) / v;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
  };
  slab(a.x, d.x, e.left, e.right);
  slab(a.y, d.y, e.top, e.bottom);
  return [
    { x: a.x + d.x * lo, y: a.y + d.y * lo },
    { x: a.x + d.x * hi, y: a.y + d.y * hi },
  ];
}

export const RUNES: AttackDef = {
  id: 'runes',
  name: 'Rune beams',
  kind: 'area',
  start(ctx) {
    const box = ctx.box;
    let lines: [Point, Point][];
    if (from(ctx, RB.starFrom) && coin(ctx.rng, RB.starChance)) {
      // A 5-line star through the middle, with safe pockets between its points.
      const r = 0.4 * Math.min(box.w, box.h);
      const turn = between(ctx.rng, 0, 2 * Math.PI);
      const v = Array.from({ length: 5 }, (_, i) => ({
        x: box.cx + r * Math.cos(turn + (i * 2 * Math.PI) / 5),
        y: box.cy + r * Math.sin(turn + (i * 2 * Math.PI) / 5),
      }));
      lines = v.map((a, i) => clipToBox(box, a, v[(i + 2) % 5]!));
    } else {
      lines = Array.from({ length: count(ctx.rng, RB.lines[ctx.state.hudTier - 1]!) }, () => {
        const s1 = oneOf(ctx.rng, SIDES);
        const s2 = oneOf(
          ctx.rng,
          SIDES.filter((x) => x !== s1),
        );
        return [
          onSide(box, s1, between(ctx.rng, 0.15, 0.85)),
          onSide(box, s2, between(ctx.rng, 0.15, 0.85)),
        ];
      });
    }
    const activeAt = ctx.time + warnFor(ctx);
    const parts = lines.map(([a, b]): BeamPart => ({
      kind: 'beam',
      ...base(ctx, ctx.time, activeAt),
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      half: RB.thickness / 2,
      endAt: activeAt + RB.burnSec,
    }));
    return { parts, endsAt: 'parts' };
  },
};

const BEAM_RULES: PartRules<BeamPart> = {
  shapes(p, w) {
    if (w.time < p.activeAt || w.time > p.endAt) return [];
    return [{ kind: 'segment', x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, half: p.half }];
  },
  done: (p, w) => w.time > p.endAt + 0.1,
};

// ── Rune circles ───────────────────────────────────────────────────────────

const RI = D.ritual;

/** How much of the ring is drawn (0 to 1). */
export const ritualDrawn = (p: RitualPart, time: number): number =>
  Math.max(0, Math.min(1, (time - p.warnAt) / Math.max(0.01, p.activeAt - p.warnAt)));

/** Whether a rune circle is doing its color's thing now (closed and not yet gone). */
export const ritualOn = (p: RitualPart, time: number): boolean =>
  time >= p.activeAt && time < p.endAt;

/** A rune circle's radius now: purple grows slowly to `grow` times its size. */
export function ritualRadius(p: RitualPart, time: number): number {
  if (p.color !== 'purple' || time <= p.activeAt) return p.r;
  const u = Math.min(1, (time - p.activeAt) / RI.purple.sec);
  return p.r * (1 + (RI.purple.grow - 1) * u);
}

/** The colors a tier can roll, by weight (76, section 9.2). */
export function runeWeights(tier: Tier): { item: RuneColor; weight: number }[] {
  const table = RI.colors[tier];
  return RUNE_COLORS.flatMap((c) => {
    const weight = table[c] ?? 0;
    return weight > 0 ? [{ item: c, weight }] : [];
  });
}

/**
 * The colors for this many circles at once: each different, never blue with
 * red (red in blue's only safe spot), so never two blues. Fewer if the
 * tier's colors run out. The same goes for circles still on the board
 * (`on`; 82, section 1.1): no red while a blue is on, nor blue while a red is.
 */
export function rollRuneColors(
  rng: RngState,
  tier: Tier,
  n: number,
  on: readonly RuneColor[] = [],
): RuneColor[] {
  const out: RuneColor[] = [];
  const has = (c: RuneColor) => out.includes(c) || on.includes(c);
  for (let k = 0; k < n; k++) {
    const left = runeWeights(tier).filter(
      (w) =>
        !out.includes(w.item) &&
        !(w.item === 'red' && has('blue')) &&
        !(w.item === 'blue' && has('red')),
    );
    if (!left.length) break;
    out.push(weightedPick(rng, left));
  }
  return out;
}

/** Rune circles still on the board: drawing, or closed and not yet gone. */
export const ritualsOn = (parts: readonly PartBase[], time: number): RitualPart[] =>
  (parts as readonly (PartBase & { kind?: string })[]).filter(
    (p): p is RitualPart => p.kind === 'ritual' && time < (p as RitualPart).endAt,
  );

/** How many circles at once: 1 below Tier III; [1–2] at III and IV, and [2–3] at V. */
export const runeCount = (rng: RngState, tier: Tier): number => {
  const range = RI.count[tier];
  return range ? count(rng, range) : 1;
};

/**
 * Where the circles go: the first around the sprite, the others at random
 * spots inside the box, at least `apart` from the others edge to edge. Their
 * middles keep as far from the walls as the first's, so a circle can reach
 * past the box's edge (at the biggest size, two can't sit side by side
 * inside it). One that can't fit after a few tries is left out (the shrunk box).
 */
export function placeRunes(rng: RngState, box: Box, pos: Point, r: number, n: number): Point[] {
  const e = edges(box);
  const m = 6;
  const out: Point[] = [
    {
      x: Math.min(e.right - m, Math.max(e.left + m, pos.x)),
      y: Math.min(e.bottom - m, Math.max(e.top + m, pos.y)),
    },
  ];
  for (let k = 1; k < n; k++) {
    for (let tries = 0; tries < 24; tries++) {
      const at = spotIn(rng, box, m);
      if (out.every((o) => dist(o, at) >= 2 * r + RI.apart)) {
        out.push(at);
        break;
      }
    }
  }
  return out;
}

export const RITUAL: AttackDef = {
  id: 'ritual',
  name: 'Rune circle',
  kind: 'area',
  // One at a time, or the circles would pile up (82, section 1.1).
  waits: (s) => ritualsOn(s.parts, s.time).length > 0,
  start(ctx) {
    const tier = ctx.state.hudTier;
    const r = RI.radius[tier - 1]!;
    const on = ritualsOn(ctx.state.parts, ctx.time).map((p) => p.color);
    const colors = rollRuneColors(ctx.rng, tier, runeCount(ctx.rng, tier), on);
    const spots = placeRunes(ctx.rng, ctx.box, ctx.pos, r, colors.length);
    const closeAt = ctx.time + warnFor(ctx, RI.drawSec);
    const parts = spots.map((at, k): RitualPart => {
      const color = colors[k]!;
      const own = { kind: 'ritual' as const, ...base(ctx, ctx.time, closeAt) };
      const circle = {
        cx: at.x,
        cy: at.y,
        r,
        runes: RI.runes,
        color,
        ...(tier <= RI.sign.upToTier ? { sign: true as const } : {}),
        ...(color === 'purple' && tier >= RI.purple.pullFarFrom ? { pullsFar: true as const } : {}),
      };
      if (color === 'blue') {
        const bangAt = closeAt + between(ctx.rng, RI.blue.sec[0], RI.blue.sec[1]);
        const flamesAt = bangAt + RI.blue.warnSec;
        return {
          ...own,
          ...circle,
          bangAt,
          flamesAt,
          endAt: flamesAt + RI.blue.inSec + RI.blue.burnSec,
        };
      }
      if (color === 'yellow' || color === 'orange') {
        return {
          ...own,
          ...circle,
          endAt: closeAt + RI[color].sec,
          nextStarAt: closeAt + RI[color].everySec,
          starTurn: between(ctx.rng, 0, 2 * Math.PI),
        };
      }
      return { ...own, ...circle, endAt: closeAt + RI[color].sec };
    });
    // Over once they close (82, section 1.1): the next attack comes while they last, like Freeagle's oil.
    return { parts, endsAt: closeAt };
  },
};

/** Whether a point is inside a rune circle now. */
export const inRitual = (p: RitualPart, at: Point, time: number): boolean =>
  dist(at, { x: p.cx, y: p.cy }) <= ritualRadius(p, time);

/** Blue's fire now: how far in from the walls (0 to 1), or none. */
export function blueFire(p: RitualPart, time: number): number | null {
  if (p.color !== 'blue' || p.flamesAt === undefined) return null;
  if (time < p.flamesAt || time > p.endAt) return null;
  return Math.min(1, (time - p.flamesAt) / RI.blue.inSec);
}

/** Blue's fire as a hit shape: everywhere in the box but its circle, `share` of the way in. */
export const blueShape = (p: RitualPart, box: Box, share: number): Shape => ({
  kind: 'outside',
  cx: p.cx,
  cy: p.cy,
  r: p.r,
  box,
  in: share,
});

/** How far a ray from a point inside the box goes, along a unit vector, before the box's wall. */
function toWall(box: Box, at: Point, d: Point): number {
  const e = edges(box);
  const x = d.x > 1e-9 ? (e.right - at.x) / d.x : d.x < -1e-9 ? (e.left - at.x) / d.x : Infinity;
  const y = d.y > 1e-9 ? (e.bottom - at.y) / d.y : d.y < -1e-9 ? (e.top - at.y) / d.y : Infinity;
  return Math.max(0, Math.min(x, y));
}

/**
 * One star of a ring at `at`, on the ray at angle `a`: yellow's fly out from
 * the middle; orange's start `from` radiuses out (or at the box's wall) and
 * fly in to it, glowing there a moment first so none lands on the sprite
 * without a warning (82, section 1.3).
 */
function ringStar(p: RitualPart, at: number, a: number, box: Box, id: number): RuneStarPart {
  const way = { x: Math.cos(a), y: Math.sin(a) };
  const star = { kind: 'runeStar' as const, id, round: p.round, warnAt: at, child: true as const };
  if (p.color === 'orange') {
    const O = RI.orange;
    const middle = { x: p.cx, y: p.cy };
    const far = Math.min(O.from * p.r, toWall(box, middle, way));
    return {
      ...star,
      activeAt: at + O.showSec,
      x0: p.cx + way.x * far,
      y0: p.cy + way.y * far,
      dx: -way.x,
      dy: -way.y,
      speed: O.speed,
      r: RI.yellow.starRadius,
      inTo: far,
    };
  }
  return {
    ...star,
    activeAt: at,
    x0: p.cx,
    y0: p.cy,
    dx: way.x,
    dy: way.y,
    speed: RI.yellow.speed,
    r: RI.yellow.starRadius,
  };
}

const RITUAL_RULES: PartRules<RitualPart> = {
  update(p, w) {
    if (!ritualOn(p, w.time) || (p.color !== 'yellow' && p.color !== 'orange')) return { part: p };
    const part: RitualPart = { ...p };
    if (p.color === 'yellow') {
      // Stepping in (or being inside when it closes) speeds the sprite up.
      const inside = inRitual(p, w.pos, w.time);
      if (inside && !p.inside) part.boostUntil = w.time + RI.yellow.boostSec;
      if (inside) part.inside = true;
      else delete part.inside;
    }
    // A ring of stars, turning a little each time: out from its middle (yellow), or in to it (orange).
    const S = RI[p.color];
    const spawn: RuneStarPart[] = [];
    let next = p.nextStarAt ?? Infinity;
    let turn = p.starTurn ?? 0;
    while (w.time >= next && next < p.endAt) {
      for (let k = 0; k < S.stars; k++) {
        spawn.push(ringStar(p, next, turn + (k * 2 * Math.PI) / S.stars, w.box, w.nextId()));
      }
      next += S.everySec;
      turn += S.turnDeg * DEG;
    }
    part.nextStarAt = next;
    part.starTurn = turn;
    return spawn.length ? { part, spawn } : { part };
  },
  shapes(p, w) {
    if (!ritualOn(p, w.time)) return [];
    if (p.color === 'red') return [{ kind: 'circle', x: p.cx, y: p.cy, r: p.r }];
    const share = blueFire(p, w.time);
    return share === null ? [] : [blueShape(p, w.box, share)];
  },
  outline(p, w) {
    // A red one is dangerous while it draws: step out before it closes.
    if (p.color === 'red' && w.time < p.endAt) {
      return [{ kind: 'circle', x: p.cx, y: p.cy, r: p.r }];
    }
    if (!ritualOn(p, w.time)) return [];
    // Blue is dangerous from its "!" on: the bot heads inside, and "Show hitboxes" shows why.
    if (p.color === 'blue' && w.time >= (p.bangAt ?? Infinity)) return [blueShape(p, w.box, 1)];
    return [];
  },
  speed(p, w) {
    if (p.color === 'yellow') {
      return w.time < (p.boostUntil ?? -1) ? 1 + RI.yellow.boost : 1;
    }
    if (p.color === 'purple' && ritualOn(p, w.time) && inRitual(p, w.pos, w.time)) {
      return RI.purple.slow;
    }
    return 1;
  },
  push(p, w) {
    // Purple pulls toward its middle (82, section 1.2): hard inside, a little from anywhere.
    if (p.color !== 'purple' || !ritualOn(p, w.time)) return null;
    const to = { x: p.cx - w.pos.x, y: p.cy - w.pos.y };
    const d = Math.hypot(to.x, to.y);
    const pull = inRitual(p, w.pos, w.time) ? RI.purple.pull : p.pullsFar ? RI.purple.pullFar : 0;
    if (!pull || d < 1e-6) return null;
    // Easing off right at the middle, so it settles there instead of shaking.
    const k = (pull * Math.min(1, d / 2)) / d;
    return { x: to.x * k, y: to.y * k };
  },
  // A yellow circle's speed-up lasts after it's gone.
  done: (p, w) => w.time > p.endAt + 0.2 && w.time >= (p.boostUntil ?? -1),
};

/** Where a star is now. */
export const starAt = (p: RuneStarPart, time: number): Point => {
  const t = Math.max(0, time - p.activeAt);
  return { x: p.x0 + p.dx * p.speed * t, y: p.y0 + p.dy * p.speed * t };
};

const STAR_RULES: PartRules<RuneStarPart> = {
  shapes(p, w) {
    if (w.time < p.activeAt) return [];
    const at = starAt(p, w.time);
    return [{ kind: 'circle', x: at.x, y: at.y, r: p.r }];
  },
  // Gone once it's out of the box (yellow's), or at the circle's middle (orange's).
  done(p, w) {
    if (p.inTo !== undefined) return (w.time - p.activeAt) * p.speed >= p.inTo;
    const at = starAt(p, w.time);
    const e = edges(w.box);
    return at.x < e.left - 4 || at.x > e.right + 4 || at.y < e.top - 4 || at.y > e.bottom + 4;
  },
};

// ── Glare ──────────────────────────────────────────────────────────────────

const GL = D.glare;

/** Where his eyes are on screen: in his portrait, which sits above his box at the start. */
export function monsterEyes(): [Point, Point] {
  const at = portraitAt('monster');
  const [a, b] = MONSTER_EYES;
  return [
    { x: at.x + a!.x, y: at.y + a!.y },
    { x: at.x + b!.x, y: at.y + b!.y },
  ];
}

/** How far along the sweep is (0 to 1). */
const sweepAt = (p: GlarePart, time: number) =>
  Math.max(0, Math.min(1, (time - p.activeAt) / p.sweepSec));

/** One eye's beam now: a cone from the eye to the floor, `width` wide there. */
export function glareBeam(p: GlarePart, box: Box, time: number, eye: 0 | 1): Shape {
  const u = sweepAt(p, time);
  const mid = p.from[eye] + (p.to[eye] - p.from[eye]) * u;
  const floor = edges(box).bottom;
  return {
    kind: 'triangle',
    points: [p.eyes[eye], { x: mid - p.width / 2, y: floor }, { x: mid + p.width / 2, y: floor }],
  };
}

const glaring = (p: GlarePart, time: number) =>
  time >= p.activeAt && time <= p.activeAt + p.sweepSec;

export const GLARE: AttackDef = {
  id: 'glare',
  name: 'Glare',
  kind: 'area',
  start(ctx) {
    // The two beams sweep across in opposite directions, crossing in the middle.
    const e = edges(ctx.box);
    const lo = e.left + GL.floorWidth / 2;
    const hi = e.right - GL.floorWidth / 2;
    const leftFirst = coin(ctx.rng);
    return {
      parts: [
        {
          kind: 'glare',
          ...base(ctx, ctx.time, ctx.time + warnFor(ctx, GL.warnSec)),
          eyes: monsterEyes(),
          from: leftFirst ? [lo, hi] : [hi, lo],
          to: leftFirst ? [hi, lo] : [lo, hi],
          sweepSec: GL.sweepSec,
          width: GL.floorWidth,
          gaze: 0,
        },
      ],
      endsAt: 'parts',
    };
  },
};

const GLARE_RULES: PartRules<GlarePart> = {
  update(p, w) {
    // Staying in a beam long enough is a hit; then the count starts over.
    let gaze = 0;
    if (
      glaring(p, w.time) &&
      ([0, 1] as const).some((k) => touches(glareBeam(p, w.box, w.time, k), w.pos, D.hitRadius))
    ) {
      gaze = p.gaze + w.dt;
    }
    const part: GlarePart = { ...p, gaze };
    delete part.firing;
    if (gaze >= GL.holdSec - 1e-9) {
      part.gaze = 0;
      part.firing = true;
    }
    return { part };
  },
  shapes: (p, w) =>
    p.firing ? [glareBeam(p, w.box, w.time, 0), glareBeam(p, w.box, w.time, 1)] : [],
  outline: (p, w) =>
    glaring(p, w.time) ? [glareBeam(p, w.box, w.time, 0), glareBeam(p, w.box, w.time, 1)] : [],
  done: (p, w) => w.time > p.activeAt + p.sweepSec + 0.3,
};

// ── Long arms ──────────────────────────────────────────────────────────────

const AR = D.arms;

/** Where each arm's shoulder is in his portrait (behind his head, as in mockup 18). */
const SHOULDERS = [
  { x: 13, y: 51 },
  { x: 52, y: 51 },
] as const;

const lerp = (a: Point, b: Point, u: number): Point => ({
  x: a.x + (b.x - a.x) * u,
  y: a.y + (b.y - a.y) * u,
});

/** The wound-up pose: the elbow out and up beside him, the hand hanging from it toward the target. */
function woundUp(p: ArmPart, target: Point): { elbow: Point; hand: Point } {
  const elbow = {
    x: p.shoulder.x + p.side * AR.elbowOut[0],
    y: p.shoulder.y - AR.elbowOut[1],
  };
  const d = unit({ x: target.x - elbow.x, y: target.y - elbow.y });
  return { elbow, hand: { x: elbow.x + d.x * AR.hang, y: elbow.y + d.y * AR.hang } };
}

/**
 * An arm now: its shoulder, elbow and hand. Wound up until the thrust; then
 * the hand shoots along the aim line to the target (the arm straightening),
 * grabs there, and pulls back.
 */
export function armAt(p: ArmPart, time: number): { shoulder: Point; elbow: Point; hand: Point } {
  const target = p.target ?? { x: p.shoulder.x, y: p.shoulder.y + 60 };
  const up = woundUp(p, target);
  const straight = lerp(p.shoulder, target, 0.5);
  const at = (u: number) => ({
    shoulder: p.shoulder,
    elbow: lerp(up.elbow, straight, u),
    hand: lerp(up.hand, target, u),
  });
  if (time < p.activeAt) return at(0);
  if (time < p.grabAt) return at((time - p.activeAt) / Math.max(0.01, p.grabAt - p.activeAt));
  if (time < p.pullAt) return at(1);
  return at(1 - Math.min(1, (time - p.pullAt) / Math.max(0.01, p.endAt - p.pullAt)));
}

/** Whether the hand is closed (grabbing) now. */
export const armGrabbing = (p: ArmPart, time: number): boolean =>
  time >= p.grabAt && time < p.pullAt;

/** The aim line: from the shoulder through the target, on to the far side of the box. */
export function armAim(p: ArmPart, box: Box): { from: Point; to: Point } | null {
  if (!p.target) return null;
  const d = unit({ x: p.target.x - p.shoulder.x, y: p.target.y - p.shoulder.y });
  const reach = Math.hypot(box.w, box.h) * 2;
  return { from: p.shoulder, to: { x: p.shoulder.x + d.x * reach, y: p.shoulder.y + d.y * reach } };
}

export const ARMS: AttackDef = {
  id: 'arms',
  name: 'Long arms',
  kind: 'missile',
  start(ctx) {
    // The thrusts take turns between the arms; the next one winds up as the last one thrusts,
    // and an arm is never used again before it's back.
    const cycle = AR.windSec + AR.thrustSec + AR.grabSec + AR.pullSec;
    const every = Math.max(AR.windSec, cycle / 2);
    const at = portraitAt('monster');
    const first: -1 | 1 = coin(ctx.rng) ? -1 : 1;
    const parts: ArmPart[] = Array.from({ length: AR.thrusts }, (_, k) => {
      const side = (k % 2 === 0 ? first : -first) as -1 | 1;
      const sh = SHOULDERS[side < 0 ? 0 : 1];
      const warnAt = ctx.time + k * every;
      const activeAt = warnAt + warnFor(ctx, AR.windSec);
      return {
        kind: 'arm',
        ...base(ctx, warnAt, activeAt),
        side,
        shoulder: { x: at.x + sh.x, y: at.y + sh.y },
        grabAt: activeAt + AR.thrustSec,
        pullAt: activeAt + AR.thrustSec + AR.grabSec,
        endAt: activeAt + AR.thrustSec + AR.grabSec + AR.pullSec,
      };
    });
    return { parts, endsAt: 'parts' };
  },
};

const ARM_RULES: PartRules<ArmPart> = {
  update(p, w) {
    // It aims where the sprite is as its wind-up starts.
    if (p.target || w.time < p.warnAt) return { part: p };
    return { part: { ...p, target: { ...w.pos } } };
  },
  shapes(p, w) {
    if (w.time < p.activeAt || w.time > p.endAt) return [];
    const a = armAt(p, w.time);
    const half = AR.thickness / 2;
    return [
      { kind: 'segment', x1: a.shoulder.x, y1: a.shoulder.y, x2: a.elbow.x, y2: a.elbow.y, half },
      { kind: 'segment', x1: a.elbow.x, y1: a.elbow.y, x2: a.hand.x, y2: a.hand.y, half },
      { kind: 'circle', x: a.hand.x, y: a.hand.y, r: AR.handRadius },
    ];
  },
  done: (p, w) => w.time > p.endAt,
};

// ── Darkness ───────────────────────────────────────────────────────────────

const DK = D.darkness;

/** How dark the box is (0 to 1): fading in over the warning, and out at the end. */
export function darkness(p: DarkPart, time: number): number {
  if (time < p.warnAt || time > p.until) return 0;
  if (time < p.activeAt) return (time - p.warnAt) / Math.max(0.01, p.activeAt - p.warnAt);
  return Math.min(1, (p.until - time) / 0.3);
}

export const DARKNESS: AttackDef = {
  id: 'darkness',
  name: 'Darkness',
  kind: 'changer',
  secondHalf: true,
  start(ctx: AttackCtx) {
    const activeAt = ctx.time + warnFor(ctx);
    return {
      parts: [
        {
          kind: 'dark',
          ...base(ctx, ctx.time, activeAt),
          until: activeAt + DK.sec,
          light: DK.light,
        },
      ],
      endsAt: 'parts',
    };
  },
};

const DARK_RULES: PartRules<DarkPart> = {
  shapes: () => [],
  done: (p, w) => w.time > p.until,
};

// ── The lists ──────────────────────────────────────────────────────────────

export const MONSTER_ATTACKS: readonly AttackDef[] = [
  FIRE,
  HANDS,
  WISPS,
  RUNES,
  RITUAL,
  GLARE,
  ARMS,
  DARKNESS,
];

export const MONSTER_RULES: {
  [K in MonsterPart['kind']]: PartRules<Extract<MonsterPart, { kind: K }>>;
} = {
  flame: FLAME_RULES,
  fireRows: FIRE_ROWS_RULES,
  hand: HAND_RULES,
  wisp: WISP_RULES,
  beam: BEAM_RULES,
  ritual: RITUAL_RULES,
  runeStar: STAR_RULES,
  glare: GLARE_RULES,
  arm: ARM_RULES,
  dark: DARK_RULES,
};
