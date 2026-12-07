/**
 * Cocoa Counter, rebuilt (docs/design/50-gallery-mode-fixes-and-new-looks.md,
 * section 6; the kitchen and its brewers are 52-gallery-dodge-biome-games-
 * and-muffin.md, section 7): an opportunity, a movement game in a ski-lodge
 * cocoa bar.
 *
 * - **The room:** counters run left to right, from the door to the kitchen's
 *   rail. Patrons come in at the door and walk toward the rail, each wishing
 *   for one kind of cocoa, either of two, any, or several (50, section 6.4).
 * - **The kitchen:** the open floor right of the rail. WASD or the arrows
 *   walk the hiker anywhere in it ([70] units/s); on a phone a finger drags
 *   them. The brewers stand in its corners, 2 up top and 2 below: kind 1 top
 *   left, 2 top right, 3 bottom left, 4 bottom right, only the first `kinds`
 *   of them. The hiker walks around them.
 * - **E does everything,** by where the hiker stands: near a brewer with
 *   cocoa, take 1 mug onto the tray ([4] mugs, first in, first out); near a
 *   dry brewer, hold E to brew faster; at a counter's end, slide the tray's
 *   first mug.
 * - **Brewers** hold [5, 5, 4, 4, 3] mugs by tier and start a shift full
 *   (Claude's call). One that runs dry brews a full batch in [6] s, ×[3] as
 *   fast while E is held there; then it's full again.
 * - **Serving:** a mug slides down the counter. The first patron it reaches
 *   who wants that kind takes it; each mug taken is 1 served (Claude's call).
 *   A "several" patron waits for every mug, then leaves.
 * - **A miss:** a mug nobody takes falls off at the door end, or a patron
 *   reaches the rail still cold. [3] misses end the shift, and so does the
 *   clock.
 * - **Winnings** by how many were served: [4] a Morale prize, [8] Energy,
 *   [12] more Energy and Morale (the prize ladder's stat numbers).
 * - One shift each, in line order.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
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
import { winsResult } from '../prizes/prizes';

const CC = BALANCE.minigames.cocoaCounter;
const PZ = BALANCE.minigames.prizes;

// ── The room, in scene units (320 × 240; the mock-ups' pixels) ─────────────

/**
 * The counters run from the door end (x = DOOR) to the kitchen's rail
 * (x = END). Claude's call: the mock-up's rail, rounded, so the kitchen has
 * room to walk.
 */
export const DOOR = 34;
export const END = 200;
/** A patron is this wide; they come in at x = ENTER (their left edge). */
export const PATRON_W = 24;
export const ENTER = 10;
/** A mug is this wide. It meets a patron this far in from their left edge. */
export const MUG_W = 7;
const MEET = 14;
/** The first counter's top and the last one's, the others evenly between. */
export const FIRST_Y = 74;
export const LAST_Y = 154;

/** The kitchen's floor, right of the rail (the room layer's checkered floor). */
export const KITCHEN = { left: END + 3, right: 320, top: 44, bottom: 196 } as const;
/** The hiker's feet stay this far from the kitchen's sides and the brewers (half their width). */
export const HIKER_HALF = 8;
/** How high and low the hiker's feet go: the wall's foot, and the play area's bottom. */
export const FEET = {
  left: KITCHEN.left + HIKER_HALF,
  right: KITCHEN.right - HIKER_HALF,
  top: 60,
  bottom: 192,
} as const;
/** The brewers' feet go this far past their tops and bottoms, so the hiker stands clear of them. */
const BREWER_FOOT = 2;
/** Where the hiker stands to use a brewer: this far out from its front. */
const FRONT = 4;

/** A brewer's size (the layer's). */
export const BREWER_W = 29;
export const BREWER_H = 28;
/**
 * Each kind's brewer (its top-left), 2 up top and 2 below (section 7):
 * Classic top left, Marshmallow top right, Peppermint bottom left, Mint
 * bottom right.
 */
export const BREWER_AT: readonly { x: number; y: number }[] = [
  { x: 232, y: 46 },
  { x: 276, y: 46 },
  { x: 232, y: 167 },
  { x: 276, y: 167 },
];
/** Whether a kind's brewer is up top (its front faces down). */
export const upTop = (kind: number): boolean => kind < 2;

/** The kinds, in order (52, section 7): Classic, Marshmallow, Peppermint, Mint. */
export const KIND_COUNT = BREWER_AT.length;

/** A counter's top. */
export function counterY(i: number, counters: number): number {
  if (counters <= 1) return Math.round((FIRST_Y + LAST_Y) / 2);
  return Math.round(FIRST_Y + ((LAST_Y - FIRST_Y) * i) / (counters - 1));
}

// ── The state ──────────────────────────────────────────────────────────────

export type WishMode = 'one' | 'either' | 'any' | 'several';

/** One kind, either of two (A / B), any (?), or several (A + B, each once). */
export interface Wish {
  mode: WishMode;
  /** The kinds wished for (none for "any"). */
  kinds: readonly number[];
}

export interface Patron {
  id: number;
  counter: number;
  /** The left edge. */
  x: number;
  /** Which patron: a bunny, a fox or a skier. */
  look: number;
  wish: Wish;
  /** The kinds they've taken so far. */
  got: readonly number[];
  state: 'walk' | 'drink' | 'leave';
  t: number;
}

export interface Mug {
  id: number;
  counter: number;
  /** The left edge. */
  x: number;
  kind: number;
  /** Patrons it has already slid past (they didn't want it). */
  passed: readonly number[];
}

export interface Miss {
  counter: number;
  x: number;
  at: number;
  why: 'mug' | 'cold';
}

export interface Brewer {
  kind: number;
  fill: number;
  /** Once it's dry: how far the new batch is brewed, 0 to 1. */
  brew: number;
}

/**
 * A place where E does something: a brewer (its kind) or a counter's end
 * (its index). (x, y) is where the hiker's feet go to use it (the bot and a
 * finger walk there).
 */
export interface Spot {
  what: 'brewer' | 'counter';
  index: number;
  x: number;
  y: number;
}

/** What E would do now. */
export type EUse = 'take' | 'brew' | 'slide';

export interface Point {
  x: number;
  y: number;
}

export interface CocoaCounterState {
  tier: Tier;
  counters: number;
  kinds: number;
  /** Mugs a brewer holds. */
  holds: number;
  trayMax: number;
  /** The brewers' fronts, then the counters' ends. */
  spots: readonly Spot[];
  turns: Turns;
  /** The hiker's feet. */
  x: number;
  y: number;
  /** The way the held keys walk them, each −1, 0 or 1. */
  dir: { x: -1 | 0 | 1; y: -1 | 0 | 1 };
  /** Where a finger (or the bot) sent them, until they get there. */
  goal: Point | null;
  /** The way they face. */
  facing: -1 | 1;
  /** E is down. */
  holding: boolean;
  /** By kind. */
  brewers: readonly Brewer[];
  /** Kinds, in the order they were taken: the first goes next. */
  tray: readonly number[];
  patrons: readonly Patron[];
  mugs: readonly Mug[];
  misses: readonly Miss[];
  served: number;
  clock: number;
  nextIn: number;
  ids: number;
  shiftOver: boolean;
  endTime: number;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** Mugs a brewer holds at a tier. */
export const holdsAt = (tier: Tier): number => CC.holds[tier];

/** The brewers' fronts (the first `kinds`), then each counter's end. */
export function spotsFor(counters: number, kinds: number): Spot[] {
  const brewers = BREWER_AT.slice(0, kinds).map((b, index): Spot => ({
    what: 'brewer',
    index,
    x: b.x + Math.floor(BREWER_W / 2),
    y: upTop(index) ? b.y + BREWER_H + FRONT : b.y - FRONT,
  }));
  const ends = Array.from({ length: counters }, (_, index): Spot => ({
    what: 'counter',
    index,
    x: FEET.left,
    y: counterY(index, counters),
  }));
  return [...brewers, ...ends];
}

/** Where a shift starts: in front of the Classic brewer (top left). Claude's call. */
const startAt = (spots: readonly Spot[]): Point => {
  const p = spots.find((q) => q.what === 'brewer' && q.index === 0);
  return { x: p?.x ?? FEET.left, y: p?.y ?? FEET.top };
};

const freshBrewers = (kinds: number, holds: number): Brewer[] =>
  Array.from({ length: kinds }, (_, kind) => ({ kind, fill: holds, brew: 0 }));

export function newCocoaCounter(
  options: { tier: Tier; holds?: number; trayMax?: number },
  order: readonly string[],
  seed: number,
): CocoaCounterState {
  const t = CC.tiers[options.tier];
  const kinds = Math.min(KIND_COUNT, t.kinds);
  const holds = Math.max(1, Math.round(options.holds ?? holdsAt(options.tier)));
  const spots = spotsFor(t.counters, kinds);
  return {
    tier: options.tier,
    counters: t.counters,
    kinds,
    holds,
    trayMax: Math.max(1, Math.round(options.trayMax ?? CC.trayMax)),
    spots,
    turns: newTurns(order),
    ...startAt(spots),
    dir: { x: 0, y: 0 },
    goal: null,
    facing: 1,
    holding: false,
    brewers: freshBrewers(kinds, holds),
    tray: [],
    patrons: [],
    mugs: [],
    misses: [],
    served: 0,
    clock: t.clockSec,
    nextIn: CC.firstSec,
    ids: 0,
    shiftOver: false,
    endTime: 0,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

/** What a shift's serving wins. */
export function winFor(served: number, tier: Tier): Win {
  if (served >= CC.served.big) return { energy: PZ.stat.big[tier], morale: PZ.morale[tier] };
  if (served >= CC.served.medium) return { energy: PZ.stat.medium[tier] };
  if (served >= CC.served.small) return { morale: PZ.morale[tier] };
  return {};
}

// ── Where the hiker is ─────────────────────────────────────────────────────

const active = (s: CocoaCounterState): boolean => !s.over && playing(s.turns) && !s.shiftOver;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Whether feet at (x, y) would stand in one of the brewers there. */
export function inBrewer(x: number, y: number, kinds: number): boolean {
  return BREWER_AT.slice(0, kinds).some(
    (b) =>
      x > b.x - HIKER_HALF &&
      x < b.x + BREWER_W + HIKER_HALF &&
      y > b.y - BREWER_FOOT &&
      y < b.y + BREWER_H + BREWER_FOOT,
  );
}

/**
 * How far the hiker's feet are from a spot's brewer (to its box) or counter's
 * end (from the nearest the feet can stand to it, just inside the rail).
 */
function distanceTo(s: CocoaCounterState, p: Spot): number {
  if (p.what === 'counter') return Math.hypot(s.x - FEET.left, s.y - counterY(p.index, s.counters));
  const b = BREWER_AT[p.index]!;
  const dx = Math.max(b.x - s.x, 0, s.x - (b.x + BREWER_W));
  const dy = Math.max(b.y - s.y, 0, s.y - (b.y + BREWER_H));
  return Math.hypot(dx, dy);
}

/** The spot the hiker is at: the nearest brewer or counter's end within [14] units, or −1. */
export function spotIndexAt(s: CocoaCounterState): number {
  let best = -1;
  let gap = CC.reach + 1e-9;
  s.spots.forEach((p, k) => {
    const d = distanceTo(s, p);
    if (d < gap) {
      best = k;
      gap = d;
    }
  });
  return best;
}

export const spotAt = (s: CocoaCounterState): Spot | undefined => s.spots[spotIndexAt(s)];

/** What E would do where the hiker stands: take a mug, brew, slide a mug, or nothing. */
export function eDoes(s: CocoaCounterState): EUse | null {
  if (!active(s)) return null;
  const at = spotAt(s);
  if (!at) return null;
  if (at.what === 'counter') return s.tray.length > 0 ? 'slide' : null;
  const b = s.brewers[at.index];
  if (!b) return null;
  if (b.fill <= 0) return 'brew';
  return s.tray.length < s.trayMax ? 'take' : null;
}

/** The brewer being brewed faster now (E held at it while it's dry), or −1. */
export function boostedBrewer(s: CocoaCounterState): number {
  if (!s.holding || !active(s)) return -1;
  const at = spotAt(s);
  if (at?.what !== 'brewer') return -1;
  return (s.brewers[at.index]?.fill ?? 1) <= 0 ? at.index : -1;
}

// ── What the player does ───────────────────────────────────────────────────

/** The walking keys held: each way −1, 0 or 1 (both 0 when let go). */
export function move(s: CocoaCounterState, x: -1 | 0 | 1, y: -1 | 0 | 1): CocoaCounterState {
  if (!active(s)) return s;
  const walking = x !== 0 || y !== 0;
  if (s.dir.x === x && s.dir.y === y && (!walking || s.goal === null)) return s;
  return { ...s, dir: { x, y }, goal: walking ? null : s.goal };
}

/** Walk to a point and stop there (a finger on a phone, and the bot). */
export function walkTo(s: CocoaCounterState, x: number, y: number): CocoaCounterState {
  if (!active(s)) return s;
  const goal = { x: clamp(x, FEET.left, FEET.right), y: clamp(y, FEET.top, FEET.bottom) };
  if (s.goal && s.goal.x === goal.x && s.goal.y === goal.y) return s;
  return { ...s, goal, dir: { x: 0, y: 0 } };
}

/** Walk to a spot (the bot). */
export function walkToSpot(s: CocoaCounterState, spot: number): CocoaCounterState {
  const p = s.spots[spot];
  return p ? walkTo(s, p.x, p.y) : s;
}

/**
 * E goes down: near a brewer with cocoa, take a mug (if the tray has room);
 * at a counter's end, slide the tray's first mug. Held at a dry brewer, it
 * brews faster until let go.
 */
export function press(s: CocoaCounterState): CocoaCounterState {
  if (!active(s)) return s;
  const out = s.holding ? s : { ...s, holding: true };
  const at = spotAt(s);
  if (!at) return out;
  if (at.what === 'brewer') {
    const b = s.brewers[at.index];
    if (!b || b.fill <= 0 || s.tray.length >= s.trayMax) return out;
    return {
      ...out,
      brewers: s.brewers.map((q) => (q.kind === b.kind ? { ...q, fill: q.fill - 1, brew: 0 } : q)),
      tray: [...s.tray, b.kind],
    };
  }
  const [kind, ...rest] = s.tray;
  if (kind === undefined) return out;
  return {
    ...out,
    tray: rest,
    ids: s.ids + 1,
    mugs: [...s.mugs, { id: s.ids, counter: at.index, x: END - MUG_W, kind, passed: [] }],
  };
}

/** E comes up. */
export const release = (s: CocoaCounterState): CocoaCounterState =>
  s.holding ? { ...s, holding: false } : s;

/** The hiker walks for `dt`: the held keys' way, or on toward the goal, around the brewers. */
function walkStep(
  s: CocoaCounterState,
  dt: number,
): Pick<CocoaCounterState, 'x' | 'y' | 'goal' | 'facing'> {
  const step = CC.walkSpeed * dt;
  let to: Point | null = null;
  if (s.dir.x !== 0 || s.dir.y !== 0) {
    const n = Math.hypot(s.dir.x, s.dir.y);
    to = { x: s.x + (s.dir.x / n) * step, y: s.y + (s.dir.y / n) * step };
  } else if (s.goal) {
    const d = Math.hypot(s.goal.x - s.x, s.goal.y - s.y);
    to =
      d <= step
        ? s.goal
        : { x: s.x + ((s.goal.x - s.x) / d) * step, y: s.y + ((s.goal.y - s.y) / d) * step };
  }
  if (!to) return { x: s.x, y: s.y, goal: s.goal, facing: s.facing };
  // Each way on its own, so they slide along a brewer they walk into.
  let { x, y } = s;
  const nx = clamp(to.x, FEET.left, FEET.right);
  if (!inBrewer(nx, y, s.kinds)) x = nx;
  const ny = clamp(to.y, FEET.top, FEET.bottom);
  if (!inBrewer(x, ny, s.kinds)) y = ny;
  let goal = s.goal;
  // There, or stuck against something: they stop.
  if (goal && ((x === goal.x && y === goal.y) || (x === s.x && y === s.y))) goal = null;
  const facing = x > s.x + 1e-6 ? 1 : x < s.x - 1e-6 ? -1 : s.facing;
  return { x, y, goal, facing };
}

// ── Wishes ─────────────────────────────────────────────────────────────────

/** Whether a patron would take a mug of this kind now. */
export function wants(p: Patron, kind: number): boolean {
  if (p.state !== 'walk') return false;
  switch (p.wish.mode) {
    case 'any':
      return true;
    case 'several':
      return p.wish.kinds.includes(kind) && !p.got.includes(kind);
    default:
      return p.wish.kinds.includes(kind);
  }
}

/** The kinds a patron still waits for (a "several" patron's shrink as they're served). */
export const stillWants = (p: Patron): readonly number[] =>
  p.wish.mode === 'several' ? p.wish.kinds.filter((k) => !p.got.includes(k)) : p.wish.kinds;

/** A new patron's wish at this tier (section 6.4). */
function newWish(rng: RngState, tier: Tier, kinds: number): Wish {
  const t = CC.tiers[tier];
  const modes = (['one', 'either', 'any', 'several'] as const).filter(
    (m) => (t.wishes[m] ?? 0) > 0 && (m === 'one' || m === 'any' || kinds >= 2),
  );
  const total = modes.reduce((n, m) => n + (t.wishes[m] ?? 0), 0);
  let r = nextFloat(rng) * total;
  let mode: WishMode = modes[modes.length - 1] ?? 'one';
  for (const m of modes) {
    const w = t.wishes[m] ?? 0;
    if (r < w) {
      mode = m;
      break;
    }
    r -= w;
  }
  if (mode === 'any') return { mode, kinds: [] };
  const n =
    mode === 'one'
      ? 1
      : mode === 'either'
        ? 2
        : Math.min(kinds, int(rng, t.several[0], Math.max(t.several[0], t.several[1])));
  // Different kinds, in the order the bubble shows them.
  const left = Array.from({ length: kinds }, (_, k) => k);
  const chosen: number[] = [];
  for (let i = 0; i < n && left.length; i++)
    chosen.push(left.splice(int(rng, 0, left.length - 1), 1)[0]!);
  return { mode, kinds: chosen.sort((a, b) => a - b) };
}

// ── The clock ──────────────────────────────────────────────────────────────

function endShift(s: CocoaCounterState): CocoaCounterState {
  const id = current(s.turns);
  const wins = id ? { ...s.wins, [id]: winFor(s.served, s.tier) } : s.wins;
  return {
    ...s,
    wins,
    shiftOver: true,
    endTime: s.time,
    dir: { x: 0, y: 0 },
    goal: null,
    holding: false,
  };
}

function nextTurn(s: CocoaCounterState): CocoaCounterState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return {
    ...s,
    turns,
    ...startAt(s.spots),
    dir: { x: 0, y: 0 },
    goal: null,
    facing: 1,
    holding: false,
    brewers: freshBrewers(s.kinds, s.holds),
    tray: [],
    patrons: [],
    mugs: [],
    misses: [],
    served: 0,
    clock: CC.tiers[s.tier].clockSec,
    nextIn: CC.firstSec,
    shiftOver: false,
  };
}

export function tick(s0: CocoaCounterState, dt: number): CocoaCounterState {
  if (s0.over) return s0;
  const s: CocoaCounterState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.shiftOver) return s.time - s.endTime >= CC.endSec ? nextTurn(s) : s;
  const t = CC.tiers[s.tier];
  const rng: RngState = [...s.rng];
  const misses = [...s.misses];
  let { served, ids, nextIn } = s;

  // The hiker walks.
  const moved: CocoaCounterState = { ...s, ...walkStep(s, dt) };

  // Dry brewers brew a new batch, faster where E is held; done, they're full again.
  const boosted = boostedBrewer(moved);
  const brewers = s.brewers.map((b) => {
    if (b.fill > 0) return b;
    const brew = b.brew + (dt / CC.batchSec) * (b.kind === boosted ? CC.heldTimes : 1);
    return brew >= 1 ? { ...b, fill: s.holds, brew: 0 } : { ...b, brew };
  });

  // Someone new comes in at the door.
  let patrons: Patron[] = s.patrons.map((p) => ({ ...p, t: p.t + dt }));
  nextIn -= dt;
  if (nextIn <= 0) {
    const open = Array.from({ length: s.counters }, (_, c) => c).filter(
      (c) =>
        patrons.filter((p) => p.counter === c && p.state === 'walk').length < CC.perCounter &&
        !patrons.some((p) => p.counter === c && p.x < ENTER + PATRON_W + 2),
    );
    if (open.length) {
      const counter = open[int(rng, 0, open.length - 1)]!;
      const wish = newWish(rng, s.tier, s.kinds);
      patrons.push({
        id: ids++,
        counter,
        x: ENTER,
        look: int(rng, 0, 2),
        wish,
        got: [],
        state: 'walk',
        t: 0,
      });
    }
    nextIn = t.every[0] + nextFloat(rng) * (t.every[1] - t.every[0]);
  }

  // Patrons walk toward the rail; the served sip, then walk back out.
  patrons = patrons.flatMap((p) => {
    if (p.state === 'walk') {
      const x = p.x + t.walk * dt;
      if (x + PATRON_W >= END) {
        misses.push({ counter: p.counter, x: END - PATRON_W / 2, at: s.time, why: 'cold' });
        return [];
      }
      return [{ ...p, x }];
    }
    if (p.state === 'drink') return p.t >= CC.drinkSec ? [{ ...p, state: 'leave', t: 0 }] : [p];
    const x = p.x - CC.leaveSpeed * dt;
    return x < -PATRON_W ? [] : [{ ...p, x }];
  });

  // Mugs slide; the first patron each reaches who wants it takes it.
  const mugs: Mug[] = [];
  for (const m0 of s.mugs) {
    const x = m0.x - CC.mugSpeed * dt;
    const passed = [...m0.passed];
    let taken = false;
    const met = patrons
      .filter(
        (p) =>
          p.counter === m0.counter &&
          p.state === 'walk' &&
          !passed.includes(p.id) &&
          x <= p.x + MEET,
      )
      .sort((a, b) => b.x - a.x);
    for (const p of met) {
      if (!wants(p, m0.kind)) {
        passed.push(p.id);
        continue;
      }
      const got = [...p.got, m0.kind];
      const warm = p.wish.mode !== 'several' || p.wish.kinds.every((k) => got.includes(k));
      patrons = patrons.map((q) =>
        q.id === p.id ? { ...q, got, ...(warm ? { state: 'drink' as const, t: 0 } : {}) } : q,
      );
      served++;
      taken = true;
      break;
    }
    if (taken) continue;
    if (x + MUG_W < DOOR) {
      misses.push({ counter: m0.counter, x: DOOR, at: s.time, why: 'mug' });
      continue;
    }
    mugs.push({ ...m0, x, passed });
  }

  const next: CocoaCounterState = {
    ...moved,
    rng,
    brewers,
    patrons,
    mugs,
    misses,
    served,
    ids,
    nextIn,
    clock: s.clock - dt,
  };
  if (misses.length >= CC.misses || next.clock <= 0) return endShift(next);
  return next;
}

export const result = (s: CocoaCounterState): MinigameResult => winsResult(s.turns.order, s.wins);
