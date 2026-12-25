/**
 * Firefly Catch (docs/design/18-minigames-quick.md, section 2; an
 * opportunity since 48-hikers-games-and-gallery.md, section 6.13):
 * fireflies bounce around a night meadow. Tap when one is inside your jar
 * ring.
 *
 * - One hiker at a time, in line order, each with the tier's time and a jar
 *   that holds the tier's catches. The turn ends when the jar is full or the
 *   time runs out. Everyone keeps what they caught.
 * - **More fireflies:** several fly at once, in straight lines, bouncing off
 *   the box's edges; every [0.5–1 s] each one's heading wobbles by up to
 *   ±[20°]. From Tier III each goes dark for a moment now and then. It can
 *   still be caught.
 * - **The ring drifts toward the pointer** (or moves with the arrows)
 *   instead of jumping to it.
 * - **What they give:** a plain firefly gives Energy; a colored one gives
 *   resources (the prize ladder's small number of the resource it carries);
 *   a rare golden one gives an item, and only stays a moment.
 * - A tap with no firefly in the ring is a miss: from Tier II it costs [1 s].
 *
 * Pure and seeded; scene units (320 × 240), y down.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { turnRng } from '../ghosts';
import { addPrize, winsResult, type Prize } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier, Win } from '../types';

const F = BALANCE.minigames.fireflyCatch;
const PZ = BALANCE.minigames.prizes;
const BOX = F.box;

export interface FireflyOptions {
  tier: Tier;
  /** The resources colored fireflies carry (the biome's; all of them in the testing tab). */
  pool: readonly string[];
  /** How many the jar holds ("auto": the tier's). */
  catches?: number | 'auto';
  /** The Time setting, seconds per hiker ("auto": the tier's). */
  timeSec?: number | 'auto';
  /** Online, on one map: the same fireflies for every player (96, section 1). */
  oneMap?: boolean;
}

/** Something moving in a straight line: where it is, and its heading (radians). */
export interface Mover {
  x: number;
  y: number;
  angle: number;
}

export type FlyKind = 'plain' | 'colored' | 'golden';

export interface Fly extends Mover {
  id: number;
  kind: FlyKind;
  /** A colored one's resource. */
  res?: string;
  /** When its heading wobbles next, and when it next goes dark (turn time). */
  wobbleAt: number;
  darkAt: number;
  /** The golden one flies off at this turn time. */
  leaveAt?: number;
  /** One map: its own dice, so catching another one doesn't change where it goes. */
  rng?: RngState;
}

export interface FireflyState {
  tier: Tier;
  pool: readonly string[];
  /** How many the jar holds, and the seconds each hiker has. */
  catchesNeeded: number;
  timeSec: number;
  /** The ring's size (across, units), the fireflies' speed and the ring's drift (units a second). */
  ring: number;
  speed: number;
  follow: number;
  turns: Turns;
  /** This hiker's turn. */
  caught: number;
  timeLeft: number;
  /** Seconds into this hiker's turn. */
  turnTime: number;
  flies: Fly[];
  nextId: number;
  ringAt: { x: number; y: number };
  /** Where the ring drifts toward (the pointer), and the arrows held. */
  target: { x: number; y: number } | null;
  steer: { x: number; y: number };
  /** The last catch (flying to the jar) and the last miss, for the screen. */
  lastCatch?: { at: number; x: number; y: number; by: string; kind: FlyKind; prize: Prize };
  lastMiss?: { at: number };
  /** Each hiker's catches, once done. */
  record: Readonly<Record<string, number>>;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  /** One map: its seed (each turn's fireflies come from it). */
  oneMap?: number;
  rng: RngState;
}

const span = (rng: RngState, [a, b]: readonly [number, number]) => a + nextFloat(rng) * (b - a);

/** Whether a firefly is dark now (from Tier III, for a moment every so often). */
export const isDark = (s: FireflyState, f: Fly): boolean =>
  F.tiers[s.tier].darkSec > 0 &&
  s.turnTime >= f.darkAt &&
  s.turnTime < f.darkAt + F.tiers[s.tier].darkSec;

/** Whether a firefly's center is inside the ring. */
export const inRing = (s: FireflyState, f: { x: number; y: number }): boolean =>
  Math.hypot(f.x - s.ringAt.x, f.y - s.ringAt.y) <= s.ring / 2;

/** The firefly a tap now would catch: the one in the ring nearest its middle. */
export function inReach(s: FireflyState): Fly | undefined {
  const d = (f: Fly) => Math.hypot(f.x - s.ringAt.x, f.y - s.ringAt.y);
  return s.flies.filter((f) => inRing(s, f)).sort((a, b) => d(a) - d(b))[0];
}

/** Moves something in a straight line, bouncing off the box's edges (kept `pad` inside them). */
export function bounce(m: Mover, speed: number, dt: number, pad: number): Mover {
  let x = m.x + Math.cos(m.angle) * speed * dt;
  let y = m.y + Math.sin(m.angle) * speed * dt;
  let dx = Math.cos(m.angle);
  let dy = Math.sin(m.angle);
  const [l, r, t, b] = [BOX.left + pad, BOX.right - pad, BOX.top + pad, BOX.bottom - pad];
  if (x < l) [x, dx] = [2 * l - x, Math.abs(dx)];
  if (x > r) [x, dx] = [2 * r - x, -Math.abs(dx)];
  if (y < t) [y, dy] = [2 * t - y, Math.abs(dy)];
  if (y > b) [y, dy] = [2 * b - y, -Math.abs(dy)];
  return {
    x: Math.min(r, Math.max(l, x)),
    y: Math.min(b, Math.max(t, y)),
    angle: Math.atan2(dy, dx),
  };
}

/** A new firefly: anywhere in the box, at least [60] units from the ring, heading anywhere. */
function newFly(s: FireflyState, dice: RngState, id: number, flies: readonly Fly[]): Fly {
  // One map: the n-th of a turn is the same one on every device (but for where, if the ring's near).
  const own = s.oneMap === undefined ? undefined : turnRng(s.oneMap, s.turns.at, `fly ${id}`);
  const where = own ? turnRng(s.oneMap!, s.turns.at, `place ${id}`) : dice;
  const rng = own ?? dice;
  let x = BOX.left;
  let y = BOX.top;
  for (let k = 0; k < 200; k++) {
    x = span(where, [BOX.left, BOX.right]);
    y = span(where, [BOX.top, BOX.bottom]);
    if (Math.hypot(x - s.ringAt.x, y - s.ringAt.y) >= F.newAway) break;
  }
  const angle = nextFloat(rng) * Math.PI * 2;
  const kindRoll = nextFloat(rng);
  const res = pick(rng, s.pool);
  const golden = !flies.some((f) => f.kind === 'golden') && kindRoll < F.goldenChance;
  const kind: FlyKind = golden
    ? 'golden'
    : kindRoll < F.goldenChance + F.coloredChance
      ? 'colored'
      : 'plain';
  const wobbleAt = s.turnTime + span(rng, F.wobbleEverySec);
  const darkAt = s.turnTime + span(rng, F.darkEverySec);
  return {
    id,
    x,
    y,
    angle,
    kind,
    ...(kind === 'colored' ? { res } : {}),
    ...(kind === 'golden' ? { leaveAt: s.turnTime + F.goldenSec } : {}),
    wobbleAt,
    darkAt,
    ...(own ? { rng: own } : {}),
  };
}

/** Fills the meadow up to the tier's count. */
function fill(s: FireflyState, rng: RngState): FireflyState {
  const flies = [...s.flies];
  let nextId = s.nextId;
  while (flies.length < F.tiers[s.tier].count) {
    flies.push(newFly(s, rng, nextId, flies));
    nextId += 1;
  }
  return { ...s, flies, nextId };
}

/** A fresh turn for the hiker now up: the ring in the middle, the meadow full. */
function startTurn(s: FireflyState, rng: RngState): FireflyState {
  const fresh: FireflyState = {
    ...s,
    caught: 0,
    timeLeft: s.timeSec,
    turnTime: 0,
    flies: [],
    ...(s.oneMap !== undefined ? { nextId: 0 } : {}),
    ringAt: { x: (BOX.left + BOX.right) / 2, y: (BOX.top + BOX.bottom) / 2 },
    target: null,
    steer: { x: 0, y: 0 },
  };
  return fill(fresh, rng);
}

export function newFireflyCatch(
  options: FireflyOptions,
  order: readonly string[],
  seed: number,
): FireflyState {
  const t = F.tiers[options.tier];
  const rng = seedRng(seed);
  const s: FireflyState = {
    tier: options.tier,
    pool: options.pool,
    catchesNeeded: typeof options.catches === 'number' ? options.catches : t.catches,
    timeSec: typeof options.timeSec === 'number' ? options.timeSec : t.timeSec,
    ring: t.ring,
    speed: t.speed,
    follow: t.follow,
    turns: newTurns(order),
    caught: 0,
    timeLeft: 0,
    turnTime: 0,
    flies: [],
    nextId: 0,
    ringAt: { x: 0, y: 0 },
    target: null,
    steer: { x: 0, y: 0 },
    record: {},
    wins: {},
    time: 0,
    over: order.length === 0,
    ...(options.oneMap ? { oneMap: seed } : {}),
    rng,
  };
  return startTurn(s, rng);
}

/** What a firefly gives. */
export function prizeOf(s: FireflyState, f: Fly): Prize {
  if (f.kind === 'golden') return { kind: 'item', item: 'any' };
  if (f.kind === 'colored')
    return {
      kind: 'resources',
      ids: Array.from({ length: PZ.resources.small[s.tier] }, () => f.res!),
    };
  return { kind: 'stat', stat: 'energy', n: F.energy };
}

function finish(s: FireflyState, rng: RngState): FireflyState {
  const id = current(s.turns);
  const record = id ? { ...s.record, [id]: s.caught } : s.record;
  const turns = endTurn(s.turns, true);
  const next = { ...s, record, turns };
  if (allDone(turns)) return { ...next, over: true };
  return startTurn(next, rng);
}

/** The pointer: the ring drifts toward it. */
export const aimAt = (s: FireflyState, x: number, y: number): FireflyState => ({
  ...s,
  target: { x, y },
});

/** The arrows held (each −1, 0 or 1): the ring moves that way. */
export const steer = (s: FireflyState, x: number, y: number): FireflyState => ({
  ...s,
  steer: { x: Math.sign(x), y: Math.sign(y) },
  target: x || y ? null : s.target,
});

/** A tap (or Space): catches the firefly in the ring (dark or not), else a miss. */
export function tap(s: FireflyState): FireflyState {
  if (s.over || !playing(s.turns)) return s;
  const rng: RngState = [...s.rng];
  const f = inReach(s);
  if (f) {
    const by = current(s.turns) ?? '';
    const prize = prizeOf(s, f);
    const caught = s.caught + 1;
    const out: FireflyState = {
      ...s,
      caught,
      wins: { ...s.wins, [by]: addPrize(s.wins[by] ?? {}, prize) },
      flies: s.flies.filter((x) => x.id !== f.id),
      lastCatch: { at: s.time, x: f.x, y: f.y, by, kind: f.kind, prize },
      rng,
    };
    if (caught >= s.catchesNeeded) return { ...finish(out, rng), rng };
    return { ...fill(out, rng), rng };
  }
  const timeLeft = s.timeLeft - F.tiers[s.tier].missSec;
  const out = { ...s, timeLeft, lastMiss: { at: s.time } };
  if (timeLeft <= 0) return { ...finish({ ...out, timeLeft: 0 }, rng), rng };
  return out;
}

/** The ring: with the arrows, or drifting toward the pointer, kept inside the box. */
function moveRing(s: FireflyState, dt: number): { x: number; y: number } {
  const r = s.ring / 2;
  let { x, y } = s.ringAt;
  const step = s.follow * dt;
  if (s.steer.x || s.steer.y) {
    const n = Math.hypot(s.steer.x, s.steer.y);
    x += (s.steer.x / n) * step;
    y += (s.steer.y / n) * step;
  } else if (s.target) {
    const dx = s.target.x - x;
    const dy = s.target.y - y;
    const d = Math.hypot(dx, dy);
    if (d > 0) {
      const k = Math.min(1, step / d);
      x += dx * k;
      y += dy * k;
    }
  }
  return {
    x: Math.min(BOX.right - r, Math.max(BOX.left + r, x)),
    y: Math.min(BOX.bottom - r, Math.max(BOX.top + r, y)),
  };
}

export function tick(s0: FireflyState, dt: number): FireflyState {
  if (s0.over) return s0;
  const s: FireflyState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const rng: RngState = [...s.rng];
  const timeLeft = s.timeLeft - dt;
  if (timeLeft <= 0) return { ...finish({ ...s, timeLeft: 0 }, rng), rng };

  const turnTime = s.turnTime + dt;
  const darkSec = F.tiers[s.tier].darkSec;
  const flies: Fly[] = [];
  for (const f0 of s.flies) {
    // The golden one only stays a moment.
    if (f0.leaveAt !== undefined && turnTime >= f0.leaveAt) continue;
    const dice: RngState = f0.rng ? [...f0.rng] : rng;
    let f: Fly = {
      ...f0,
      ...bounce(f0, s.speed, dt, 0),
      ...(f0.rng ? { rng: dice } : {}),
    };
    if (turnTime >= f.wobbleAt) {
      const turn = ((nextFloat(dice) * 2 - 1) * F.wobbleDeg * Math.PI) / 180;
      f = { ...f, angle: f.angle + turn, wobbleAt: turnTime + span(dice, F.wobbleEverySec) };
    }
    if (darkSec > 0 && turnTime >= f.darkAt + darkSec) {
      f = { ...f, darkAt: turnTime + span(dice, F.darkEverySec) };
    }
    flies.push(f);
  }
  const ringAt = moveRing(s, dt);
  return fill({ ...s, timeLeft, turnTime, flies, ringAt, rng }, rng);
}

/** Everyone takes part and keeps what they caught. */
export const result = (s: FireflyState): MinigameResult => winsResult(s.turns.order, s.wins);
