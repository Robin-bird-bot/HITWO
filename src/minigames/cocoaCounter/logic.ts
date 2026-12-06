/**
 * Cocoa Counter, rebuilt (docs/design/50-gallery-mode-fixes-and-new-looks.md,
 * section 6): an opportunity, a movement game in a ski-lodge cocoa bar.
 *
 * - **The room:** counters run left to right, from the door to the aisle.
 *   Patrons come in at the door and walk toward the aisle, each wishing for
 *   one kind of cocoa, either of two, any, or several (section 6.4).
 * - **The aisle:** the hiker walks up and down it while ↑ or ↓ is held
 *   ([80] px/s). Let go and they walk on to the next stop: a pot or a
 *   counter's end (Claude's call). Pots, one per kind: kind 1 top left, 2
 *   bottom left, 3 top right, 4 bottom right. The aisle is one path: past
 *   the top-left pot, ↑ walks on across to the top-right one, and past the
 *   bottom-left pot ↓ walks on to the bottom-right one (Claude's call).
 * - **Pots** brew 1 mug every [3] s on their own, or every [1] s while the
 *   button is held at them, up to [6]. A press at a pot takes 1 mug onto
 *   the tray ([4] mugs, first in, first out).
 * - **Serving:** a press at a counter's end slides the tray's first mug down
 *   it. The first patron it reaches who wants that kind takes it; each mug
 *   taken is 1 served (Claude's call). A "several" patron waits for every
 *   mug, then leaves.
 * - **A miss:** a mug nobody takes falls off at the door end, or a patron
 *   reaches the aisle still cold. [3] misses end the shift, and so does the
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

/** The counters run from the door end (x = DOOR) to their ends at the aisle (x = END). */
export const DOOR = 34;
export const END = 250;
/** A patron is this wide; they come in at x = ENTER (their left edge). */
export const PATRON_W = 24;
export const ENTER = 10;
/** A mug is this wide. It meets a patron this far in from their left edge. */
export const MUG_W = 7;
const MEET = 14;
/** The first counter's top and the last one's, the others evenly between. */
export const FIRST_Y = 74;
export const LAST_Y = 154;
/** The aisle's two columns: the hiker's x (their hat brim's left edge) at the left and right pots. */
export const LEFT_X = 264;
export const RIGHT_X = 295;
/** The hiker's feet at the top pots and the bottom pots: just behind them. */
export const TOP_FEET = 52;
export const BOTTOM_FEET = 168;

/** The kinds, in order (section 6.2): Classic, Marshmallow, Mint, Peppermint. */
export const KIND_COUNT = 4;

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

export interface Pot {
  kind: number;
  fill: number;
  /** How far the next mug is brewed, 0 to 1. */
  brew: number;
}

/**
 * A place on the aisle where the button does something: a pot (its kind) or
 * a counter's end (its index). `at` is how far along the aisle it is.
 */
export interface Stop {
  what: 'pot' | 'counter';
  index: number;
  x: number;
  feet: number;
  at: number;
}

export interface CocoaCounterState {
  tier: Tier;
  counters: number;
  kinds: number;
  potMax: number;
  trayMax: number;
  /** Along the aisle: the top pots, the counters' ends, the bottom pots. */
  stops: readonly Stop[];
  turns: Turns;
  /** Where the hiker is along the aisle. */
  pos: number;
  /** The way a key is walking them (−1 up, 1 down), or 0. */
  walking: -1 | 0 | 1;
  /** The way they last walked. */
  heading: -1 | 1;
  /** Where they're walking on to once the key is let go (or a tap sent them). */
  goal: number | null;
  /** The button is down. */
  holding: boolean;
  /** By kind. */
  pots: readonly Pot[];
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

/** The aisle's stops, top to bottom: kind 3's pot and kind 1's, the counters, kind 2's and kind 4's. */
export function stopsFor(counters: number, kinds: number): Stop[] {
  const spots: Omit<Stop, 'at'>[] = [];
  const pot = (index: number, x: number, feet: number) =>
    index < kinds && spots.push({ what: 'pot', index, x, feet });
  pot(2, RIGHT_X, TOP_FEET);
  pot(0, LEFT_X, TOP_FEET);
  for (let i = 0; i < counters; i++)
    spots.push({ what: 'counter', index: i, x: LEFT_X, feet: counterY(i, counters) });
  pot(1, LEFT_X, BOTTOM_FEET);
  pot(3, RIGHT_X, BOTTOM_FEET);
  let at = 0;
  return spots.map((p, k) => {
    const prev = spots[k - 1];
    if (prev) at += Math.abs(p.x - prev.x) + Math.abs(p.feet - prev.feet);
    return { ...p, at };
  });
}

/** Where a shift starts: at the Classic pot (top left). Claude's call. */
const startPos = (stops: readonly Stop[]): number =>
  stops.find((p) => p.what === 'pot' && p.index === 0)?.at ?? 0;

const freshPots = (kinds: number, potMax: number): Pot[] =>
  Array.from({ length: kinds }, (_, kind) => ({
    kind,
    fill: Math.min(potMax, CC.potStart),
    brew: 0,
  }));

export function newCocoaCounter(
  options: { tier: Tier; potMax?: number; trayMax?: number },
  order: readonly string[],
  seed: number,
): CocoaCounterState {
  const t = CC.tiers[options.tier];
  const kinds = Math.min(KIND_COUNT, t.kinds);
  const potMax = Math.max(1, Math.round(options.potMax ?? CC.potMax));
  const stops = stopsFor(t.counters, kinds);
  return {
    tier: options.tier,
    counters: t.counters,
    kinds,
    potMax,
    trayMax: Math.max(1, Math.round(options.trayMax ?? CC.trayMax)),
    stops,
    turns: newTurns(order),
    pos: startPos(stops),
    walking: 0,
    heading: 1,
    goal: null,
    holding: false,
    pots: freshPots(kinds, potMax),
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

/** The hiker's spot: x (their hat brim's left edge) and their feet. */
export function hikerSpot(s: CocoaCounterState): { x: number; feet: number } {
  const stops = s.stops;
  for (let k = 0; k < stops.length - 1; k++) {
    const a = stops[k]!;
    const b = stops[k + 1]!;
    if (s.pos <= b.at || k === stops.length - 2) {
      const f = b.at === a.at ? 0 : Math.max(0, Math.min(1, (s.pos - a.at) / (b.at - a.at)));
      return { x: a.x + (b.x - a.x) * f, feet: a.feet + (b.feet - a.feet) * f };
    }
  }
  const only = stops[0];
  return { x: only?.x ?? LEFT_X, feet: only?.feet ?? TOP_FEET };
}

/** The stop the hiker is at (within [4] px), or −1. */
export function stopIndexAt(s: CocoaCounterState): number {
  let best = -1;
  let gap = CC.reach + 1e-9;
  s.stops.forEach((p, k) => {
    const d = Math.abs(p.at - s.pos);
    if (d <= gap) {
      best = k;
      gap = d;
    }
  });
  return best;
}

export const stopAt = (s: CocoaCounterState): Stop | undefined => s.stops[stopIndexAt(s)];

/** The stop nearest a point on the scene (a finger dragging): measured to the hiker standing there. */
export function stopNear(s: CocoaCounterState, x: number, y: number): number {
  let best = 0;
  let gap = Infinity;
  s.stops.forEach((p, k) => {
    const d = Math.hypot(p.x + 7 - x, p.feet - 15 - y);
    if (d < gap) {
      best = k;
      gap = d;
    }
  });
  return best;
}

/** The pot being brewed faster now (the button held there, and room in it), or −1. */
export function boostedPot(s: CocoaCounterState): number {
  if (!s.holding || !active(s)) return -1;
  const at = stopAt(s);
  if (at?.what !== 'pot') return -1;
  const pot = s.pots[at.index];
  return pot && pot.fill < s.potMax ? at.index : -1;
}

/**
 * Where the hiker settles once the key is let go: the next stop the way they
 * were going. A tap let go before they've taken a step still walks on to the
 * next stop, so one tap is always one stop.
 */
function settle(s: CocoaCounterState): number | null {
  const ahead =
    s.heading > 0
      ? s.stops.find((p) => p.at > s.pos)
      : [...s.stops].reverse().find((p) => p.at < s.pos);
  return ahead ? ahead.at : null;
}

// ── What the player does ───────────────────────────────────────────────────

/** ↑ (−1) or ↓ (1) pressed, or 0 when let go (they walk on to the next stop). */
export function walk(s: CocoaCounterState, d: -1 | 0 | 1): CocoaCounterState {
  if (!active(s)) return s;
  if (d === 0) return s.walking === 0 ? s : { ...s, walking: 0, goal: settle(s) };
  if (s.walking === d && s.goal === null) return s;
  return { ...s, walking: d, heading: d, goal: null };
}

/** Walk to a stop and stop there (a drag on a phone, and the bot). */
export function walkTo(s: CocoaCounterState, stop: number): CocoaCounterState {
  const p = s.stops[stop];
  if (!active(s) || !p) return s;
  if (s.walking === 0 && (s.goal === p.at || (s.goal === null && s.pos === p.at))) return s;
  return {
    ...s,
    walking: 0,
    goal: p.at,
    heading: p.at < s.pos ? -1 : p.at > s.pos ? 1 : s.heading,
  };
}

/**
 * ← or → (−1, 1): along the top or bottom pots, which way along the aisle
 * that walks (−1, 1), or 0 where they don't walk anywhere.
 */
export function sideways(s: CocoaCounterState, d: -1 | 1): -1 | 0 | 1 {
  const st = s.stops;
  const first = st[0];
  const second = st[1];
  const last = st[st.length - 1];
  const before = st[st.length - 2];
  if (first?.what === 'pot' && second?.what === 'pot' && s.pos <= second.at) {
    // The top: the right pot comes first along the aisle.
    if (d > 0 && s.pos > first.at) return -1;
    if (d < 0 && s.pos < second.at) return 1;
    return 0;
  }
  if (last?.what === 'pot' && before?.what === 'pot' && s.pos >= before.at) {
    if (d > 0 && s.pos < last.at) return 1;
    if (d < 0 && s.pos > before.at) return -1;
  }
  return 0;
}

/**
 * The button goes down: at a pot with cocoa, take a mug (if the tray has
 * room); at a counter's end, slide the tray's first mug. Held at a pot, it
 * brews faster until let go.
 */
export function press(s: CocoaCounterState): CocoaCounterState {
  if (!active(s)) return s;
  const out = s.holding ? s : { ...s, holding: true };
  const at = stopAt(s);
  if (!at) return out;
  if (at.what === 'pot') {
    const pot = s.pots[at.index];
    if (!pot || pot.fill <= 0 || s.tray.length >= s.trayMax) return out;
    return {
      ...out,
      pots: s.pots.map((p) => (p.kind === pot.kind ? { ...p, fill: p.fill - 1 } : p)),
      tray: [...s.tray, pot.kind],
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

/** The button comes up. */
export const release = (s: CocoaCounterState): CocoaCounterState =>
  s.holding ? { ...s, holding: false } : s;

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
  return { ...s, wins, shiftOver: true, endTime: s.time, walking: 0, goal: null, holding: false };
}

function nextTurn(s: CocoaCounterState): CocoaCounterState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return {
    ...s,
    turns,
    pos: startPos(s.stops),
    walking: 0,
    heading: 1,
    goal: null,
    holding: false,
    pots: freshPots(s.kinds, s.potMax),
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
  const end = s.stops[s.stops.length - 1]?.at ?? 0;
  const step = CC.walkSpeed * dt;
  let { pos, goal } = s;
  if (s.walking !== 0) pos = Math.max(0, Math.min(end, pos + s.walking * step));
  else if (goal !== null) {
    if (Math.abs(goal - pos) <= step) {
      pos = goal;
      goal = null;
    } else pos += Math.sign(goal - pos) * step;
  }
  const moved: CocoaCounterState = { ...s, pos, goal };

  // The pots brew, faster where the button is held.
  const boosted = boostedPot(moved);
  const pots = s.pots.map((p) => {
    if (p.fill >= s.potMax) return p.brew === 0 ? p : { ...p, brew: 0 };
    let brew = p.brew + dt / (p.kind === boosted ? CC.brewHeldSec : CC.brewSec);
    let fill = p.fill;
    while (brew >= 1 && fill < s.potMax) {
      brew -= 1;
      fill++;
    }
    return { ...p, fill, brew: fill >= s.potMax ? 0 : brew };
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

  // Patrons walk toward the aisle; the served sip, then walk back out.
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
    pots,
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
