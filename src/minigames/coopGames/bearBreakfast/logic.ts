/**
 * Bear Breakfast (docs/design/98-new-games.md, section 7), from Overcooked.
 * Bears sit down at the tables by a camp kitchen, and the crew fetches,
 * chops, cooks, plates and serves what they ask for. Pure: every device plays
 * the same kitchen.
 *
 * - **Everyone carries one thing:** a food, or a plate with what's on it.
 *   GRAB picks up and puts down at what they face; USE, held, chops or washes.
 * - **The pan** cooks by itself. From Tier IV food left in it burns.
 * - **A plate on the serving spot** goes to the bear that asked for just
 *   that: the least patient, if two did. Any other plate stays there.
 * - **Plates** come back to the rack, or from Tier III dirty to the creek.
 * - **A bear** whose patience runs out stomps off. That's not a fail, only an
 *   order fewer.
 * - **It's won** when enough orders are served before time runs out.
 */
import { BALANCE } from '../../../config/balance';
import { seedRng, shuffle } from '../../../engine/rng';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { setOff, standing, toward, type OnFoot, type Way } from '../walk';
import {
  CHOPS,
  COOKS,
  cratesFor,
  dishesFor,
  isDish,
  isReady,
  PLATE_ROOM,
  type DishId,
  type Food,
  type Ready,
} from './food';
import { isOpen, kitchenFor, serveSpots, stationAt, type Kitchen } from './kitchen';

const BB = BALANCE.coopGames.bearBreakfast;
const WAYS: readonly Way[] = [0, 1, 2, 3];

/** Something to carry. */
export type Thing =
  { k: 'food'; food: Food } | { k: 'plate'; foods: readonly Ready[]; dirty?: true };

export interface Cook extends OnFoot {
  has: Thing | null;
  /** USE is held down. */
  using: boolean;
  /** GRAB was pressed: done as soon as they stand still. */
  press: number | null;
}
export interface Bear {
  dish: DishId;
  /** Patience left, of `of` (s). */
  left: number;
  of: number;
  /** When it sat down. */
  since: number;
}
export interface Table {
  bear: Bear | null;
  /** No bear sits here before then. */
  free: number;
  /** The last one that left: fed, or not. */
  gone: { fed: boolean; dish: DishId; at: number } | null;
}

export interface BreakfastState {
  tier: Tier;
  players: number;
  seed: number;
  cooks: readonly Cook[];
  /** What's on each station, by its place in the kitchen's list. */
  on: readonly (Thing | null)[];
  /** How long each has been worked at: a stump's chopping, the pan's cooking, the creek's washing (s). */
  work: readonly number[];
  /** Clean plates in the rack; clean and dirty ones at the creek; and when each of the others is back. */
  rack: number;
  clean: number;
  dirty: number;
  back: readonly number[];
  tables: readonly Table[];
  /** Bears so far, and when the next one can sit down. */
  sat: number;
  nextAt: number;
  /** The serving spot, when it last moved, and how often it has. */
  serve: number;
  movedAt: number;
  moves: number;
  served: number;
  huffed: number;
  goal: number;
  patienceSec: number;
  /** The last one who pressed GRAB with nothing to be done. */
  cant: { place: number; at: number } | null;
  time: number;
  /** Time left, of `total` (s). */
  left: number;
  total: number;
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type BreakfastAct =
  { k: 'go'; ways: readonly Way[] } | { k: 'grab' } | { k: 'use'; on: boolean };

/** The clock, with a testing-tab setting and Prepare's card. */
export const breakfastSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', BB.tiers[tier].sec) + prep(settings, 'prep.extraSec');
export const patienceFor = (tier: Tier, settings: MinigameSettings = {}): number =>
  BB.tiers[tier].patienceSec + prep(settings, 'prep.patience');
export const ordersFor = (tier: Tier, players: number): number =>
  BB.tiers[tier].orders + Math.max(0, players - 2) * BB.moreOrders;

/** How many bears wait at once, at most. */
export const waitingFor = (tier: Tier, players: number): number =>
  BB.tiers[tier].waiting + Math.max(0, players - 2) * BB.moreWaiting;

/** What the nth bear asks for: every dish comes round before one is asked for again. */
export function dishFor(seed: number, tier: Tier, n: number): DishId {
  const all = dishesFor(tier);
  const round = Math.floor(n / all.length);
  return shuffle(seedRng((seed ^ 0x2bea) + round * 131), all)[n % all.length]!;
}

/** The serving spot in the mock-up: over the plating table, a little to the right. */
const firstSpot = (k: Kitchen): number => stationAt(k, { x: 6, y: 4 });

export function newBreakfast(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): BreakfastState {
  const k = kitchenFor(players);
  const sec = breakfastSec(tier, settings);
  return {
    tier,
    players,
    seed,
    cooks: k.starts.slice(0, players).map((p) => ({
      ...standing(p),
      want: [],
      face: 2,
      has: null,
      using: false,
      press: null,
    })),
    on: k.stations.map(() => null),
    work: k.stations.map(() => 0),
    rack: BB.plates[players] ?? BB.plates[2]!,
    clean: 0,
    dirty: 0,
    back: [],
    tables: k.seats.map(() => ({ bear: null, free: 0, gone: null })),
    sat: 0,
    nextAt: 0,
    serve: firstSpot(k),
    movedAt: 0,
    moves: 0,
    served: 0,
    huffed: 0,
    goal: ordersFor(tier, players),
    patienceSec: patienceFor(tier, settings),
    cant: null,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}

export const passed = (s: BreakfastState): boolean => !!s.end?.won;
export const kitchenOf = (s: Pick<BreakfastState, 'players'>): Kitchen => kitchenFor(s.players);
export const isGrumpy = (b: Bear): boolean => b.left <= b.of * BB.grumpyAt;

// ── The pan ────────────────────────────────────────────────────────────────

export type PanLook = 'cooking' | 'cooked' | 'smoking' | 'burnt';
/** How the food in a pan is doing, or null with nothing in it. */
export function panLook(s: BreakfastState, station: number): PanLook | null {
  const thing = s.on[station];
  if (thing?.k !== 'food') return null;
  if (thing.food === 'burnt') return 'burnt';
  if (COOKS[thing.food]) return 'cooking';
  return BB.tiers[s.tier].burns && s.work[station]! >= BB.cookSec + BB.smokeSec
    ? 'smoking'
    : 'cooked';
}

// ── GRAB ───────────────────────────────────────────────────────────────────

const setAt = <T>(all: readonly T[], i: number, v: T): T[] => all.map((x, k) => (k === i ? v : x));
const withCook = (s: BreakfastState, i: number, c: Cook): BreakfastState => ({
  ...s,
  cooks: setAt(s.cooks, i, c),
});
/** With this in their hands, and that on the station. */
function swapped(
  s: BreakfastState,
  place: number,
  has: Thing | null,
  station: number,
  on: Thing | null,
): BreakfastState {
  return {
    ...withCook(s, place, { ...s.cooks[place]!, has }),
    on: setAt(s.on, station, on),
    work: setAt(s.work, station, 0),
  };
}

/** The plate with this on it too, or null when it can't go there. */
function plated(plate: Thing, food: Food): Thing | null {
  if (plate.k !== 'plate' || plate.dirty || !isReady(food)) return null;
  if (plate.foods.includes(food) || plate.foods.length >= PLATE_ROOM) return null;
  return { ...plate, foods: [...plate.foods, food] };
}
const PLATE: Thing = { k: 'plate', foods: [] };
const DIRTY: Thing = { k: 'plate', foods: [], dirty: true };
const isEmptyPlate = (t: Thing) => t.k === 'plate' && !t.dirty && !t.foods.length;

/** The kitchen once they've picked up or put down here, or null when there's nothing to be done. */
export function grabbed(s: BreakfastState, place: number, station: number): BreakfastState | null {
  const at = kitchenOf(s).stations[station]!;
  const { has } = s.cooks[place]!;
  const on = s.on[station]!;
  const hand = (t: Thing | null) => withCook(s, place, { ...s.cooks[place]!, has: t });

  switch (at.kind) {
    case 'crate': {
      const food = at.holds!;
      if (!cratesFor(s.tier).has(food)) return null;
      if (!has) return hand({ k: 'food', food });
      // Not that after all; or honey, straight onto a plate.
      if (has.k === 'food') return has.food === food ? hand(null) : null;
      const plate = plated(has, food);
      return plate && hand(plate);
    }
    case 'rack':
      if (!has) return s.rack > 0 ? { ...hand(PLATE), rack: s.rack - 1 } : null;
      return isEmptyPlate(has) ? { ...hand(null), rack: s.rack + 1 } : null;
    case 'wash':
      if (!has) {
        if (s.clean > 0) return { ...hand(PLATE), clean: s.clean - 1 };
        // A dirty one can be carried off, with nobody halfway through it.
        if (s.dirty > 0 && !s.work[station]) return { ...hand(DIRTY), dirty: s.dirty - 1 };
        return null;
      }
      if (has.k !== 'plate' || has.foods.length) return null;
      return has.dirty
        ? { ...hand(null), dirty: s.dirty + 1 }
        : { ...hand(null), clean: s.clean + 1 };
    case 'bucket':
      if (!has) return null;
      if (has.k === 'food') return hand(null);
      return has.foods.length ? hand(PLATE) : null;
    case 'pan':
      if (!has)
        return on && panLook(s, station) !== 'cooking'
          ? swapped(s, place, on, station, null)
          : null;
      if (has.k === 'food')
        return !on && COOKS[has.food] ? swapped(s, place, null, station, has) : null;
      break;
    case 'stump':
      if (!has) return on ? swapped(s, place, on, station, null) : null;
      if (has.k === 'food') return on ? null : swapped(s, place, null, station, has);
      break;
    default:
      if (!has) return on ? swapped(s, place, on, station, null) : null;
      // Only a plate goes on the serving spot, and not a dirty one.
      if (!on)
        return station === s.serve && (has.k === 'food' || has.dirty)
          ? null
          : swapped(s, place, null, station, has);
      // Onto a plate that's there.
      if (has.k === 'food') {
        const plate = plated(on, has.food);
        return plate && swapped(s, place, null, station, plate);
      }
  }
  // A plate in hand takes the food that's there.
  if (on?.k !== 'food') return null;
  const plate = plated(has, on.food);
  return plate && swapped(s, place, plate, station, null);
}

/** Is there something to chop or wash here? */
export const canWork = (s: BreakfastState, station: number): boolean => {
  const { kind } = kitchenOf(s).stations[station]!;
  if (kind === 'wash') return s.dirty > 0;
  const on = s.on[station];
  return kind === 'stump' && on?.k === 'food' && !!CHOPS[on.food];
};

/**
 * What this hiker can reach: the station they face, or when that's open
 * ground, one beside them where `does` holds. −1: nothing.
 */
function reach(s: BreakfastState, place: number, does: (station: number) => boolean): number {
  const c = s.cooks[place]!;
  const k = kitchenOf(s);
  const faced = stationAt(k, toward(c, c.face));
  if (faced >= 0) return faced;
  const by = WAYS.map((way) => stationAt(k, toward(c, way)));
  return by.find((i) => i >= 0 && does(i)) ?? -1;
}
export const grabAt = (s: BreakfastState, place: number): number =>
  reach(s, place, (i) => grabbed(s, place, i) !== null);
export const workAt = (s: BreakfastState, place: number): number => {
  const i = reach(s, place, (j) => canWork(s, j));
  return i >= 0 && canWork(s, i) ? i : -1;
};
/** What they'd work on or grab next, for the marks round it (−1: nothing). */
export function facing(s: BreakfastState, place: number): number {
  if (s.cooks[place]!.t < 1) return -1;
  const work = workAt(s, place);
  if (work >= 0) return work;
  const grab = grabAt(s, place);
  return grab >= 0 && grabbed(s, place, grab) ? grab : -1;
}
/** Are they chopping or washing right now? */
export const working = (s: BreakfastState, place: number): number => {
  const c = s.cooks[place]!;
  return c.using && c.t >= 1 && !c.want.length ? workAt(s, place) : -1;
};

function pressed(s: BreakfastState, i: number): BreakfastState {
  const c = s.cooks[i]!;
  if (c.press === null) return s;
  if (s.time - c.press > BB.keepSec) return withCook(s, i, { ...c, press: null });
  if (c.t < 1) return s;
  const now = withCook(s, i, { ...c, press: null });
  const at = grabAt(now, i);
  const done = at < 0 ? null : grabbed(now, i, at);
  return done ? served(done) : { ...now, cant: { place: i, at: s.time } };
}

function act(s: BreakfastState, a: BreakfastAct, place: number): BreakfastState {
  const c = s.cooks[place];
  if (!c || s.end) return s;
  if (a.k === 'go') {
    if (a.ways.join() === c.want.join()) return s;
    const k = kitchenOf(s);
    // A quick tap still walks a tile: they set off at once.
    return withCook(
      s,
      place,
      setOff({ ...c, want: [...a.ways] }, (x, y) => isOpen(k, x, y)),
    );
  }
  if (a.k === 'use') return a.on === c.using ? s : withCook(s, place, { ...c, using: a.on });
  return pressed(withCook(s, place, { ...c, press: s.time }), place);
}

// ── The bears ──────────────────────────────────────────────────────────────

/** The table whose bear asked for just this: the least patient (−1: none did). */
export function whoWants(s: BreakfastState, foods: readonly Food[]): number {
  let best = -1;
  s.tables.forEach(({ bear }, i) => {
    if (bear && isDish(foods, bear.dish) && (best < 0 || bear.left < s.tables[best]!.bear!.left))
      best = i;
  });
  return best;
}

/** The plate on the serving spot goes to a bear that asked for it. */
function served(s: BreakfastState): BreakfastState {
  const plate = s.on[s.serve];
  if (plate?.k !== 'plate' || s.end) return s;
  const at = whoWants(s, plate.foods);
  if (at < 0) return s;
  const now: BreakfastState = {
    ...s,
    on: setAt(s.on, s.serve, null),
    tables: setAt(s.tables, at, {
      bear: null,
      free: s.time + BB.fedSec,
      gone: { fed: true, dish: s.tables[at]!.bear!.dish, at: s.time },
    }),
    back: [...s.back, s.time + BB.plateSec],
    served: s.served + 1,
  };
  return now.served >= now.goal ? { ...now, end: { won: true, at: s.time } } : now;
}

function bears(s: BreakfastState, dt: number): BreakfastState {
  let huffed = s.huffed;
  const tables = s.tables.map((t): Table => {
    if (!t.bear) return t;
    const left = t.bear.left - dt;
    if (left > 0) return { ...t, bear: { ...t.bear, left } };
    huffed += 1;
    return {
      bear: null,
      free: s.time + BB.huffSec,
      gone: { fed: false, dish: t.bear.dish, at: s.time },
    };
  });
  const now = { ...s, tables, huffed };
  const most = waitingFor(s.tier, s.players);
  const waiting = tables.filter((t) => t.bear || (most === 1 && t.free > s.time)).length;
  // One at a time (Tier I), the next one comes once the last one's gone.
  if (s.time < s.nextAt || waiting >= most) return now;
  const empty = tables.flatMap((t, i) => (!t.bear && t.free <= s.time ? [i] : []));
  if (!empty.length) return now;
  const at = shuffle(seedRng((s.seed ^ 0x5ea7) + s.sat * 17), empty)[0]!;
  const bear: Bear = {
    dish: dishFor(s.seed, s.tier, s.sat),
    left: s.patienceSec,
    of: s.patienceSec,
    since: s.time,
  };
  return {
    ...now,
    tables: setAt(tables, at, { ...tables[at]!, bear }),
    sat: s.sat + 1,
    nextAt: most === 1 ? s.time : s.time + BB.bearSec,
  };
}

/** Tier V: the serving spot goes to another free place on the counter. */
function moving(s: BreakfastState): BreakfastState {
  const { moveSec } = BB.tiers[s.tier];
  if (!moveSec || s.time - s.movedAt < moveSec) return s;
  const k = kitchenOf(s);
  const x = (i: number) => k.stations[i]!.tiles[0]!.x;
  const spots = serveSpots(k).filter(
    (i) => !s.on[i] && Math.abs(x(i) - x(s.serve)) >= BB.moveLeast,
  );
  if (!spots.length) return s;
  const serve = shuffle(seedRng((s.seed ^ 0x3057) + s.moves * 23), spots)[0]!;
  return { ...s, serve, movedAt: s.time, moves: s.moves + 1 };
}

// ── Every step ─────────────────────────────────────────────────────────────

/** Chopping, washing and the pans. */
function stations(s: BreakfastState, dt: number): BreakfastState {
  const k = kitchenOf(s);
  let { on, work, dirty, clean } = s;
  const add = (i: number) => (work = setAt(work, i, work[i]! + dt));
  s.cooks.forEach((_, place) => {
    const i = working(s, place);
    if (i < 0) return;
    add(i);
    const wash = k.stations[i]!.kind === 'wash';
    // Two on one stump: whoever finishes it, it's done once.
    if (work[i]! < (wash ? BB.washSec : BB.chopSec)) return;
    work = setAt(work, i, 0);
    if (wash) {
      dirty = Math.max(0, dirty - 1);
      clean = Math.min(clean + 1, s.clean + s.dirty);
    } else {
      const was = on[i];
      const cut = was?.k === 'food' ? CHOPS[was.food] : undefined;
      if (cut) on = setAt(on, i, { k: 'food', food: cut });
    }
  });
  k.stations.forEach((at, i) => {
    const thing = on[i];
    if (at.kind !== 'pan' || thing?.k !== 'food' || thing.food === 'burnt') return;
    const cooked = COOKS[thing.food];
    // It's only on its way to burning from Tier IV.
    if (!cooked && !BB.tiers[s.tier].burns) return;
    add(i);
    if (cooked) {
      if (work[i]! >= BB.cookSec) on = setAt(on, i, { k: 'food', food: cooked });
    } else if (work[i]! >= BB.cookSec + BB.burnSec) on = setAt(on, i, { k: 'food', food: 'burnt' });
  });
  return on === s.on && work === s.work ? s : { ...s, on, work, dirty, clean };
}

/** Served plates come back. */
function plates(s: BreakfastState): BreakfastState {
  const here = s.back.filter((at) => at <= s.time).length;
  if (!here) return s;
  const back = s.back.filter((at) => at > s.time);
  return BB.tiers[s.tier].dirty
    ? { ...s, back, dirty: s.dirty + here }
    : { ...s, back, rack: s.rack + here };
}

function step(was: BreakfastState, dt: number): BreakfastState {
  if (was.over) return was;
  const time = was.time + dt;
  if (was.end) {
    const wait = was.end.won ? BB.doneSec : BB.answerSec;
    return { ...was, time, over: time >= was.end.at + wait };
  }
  const k = kitchenOf(was);
  let s: BreakfastState = { ...was, time, left: Math.max(0, was.left - dt) };
  for (let i = 0; i < s.cooks.length && !s.end; i++) {
    const c = s.cooks[i]!;
    let along = 0;
    if (c.t < 1) {
      const t = c.t + dt / BB.stepSec;
      s = withCook(s, i, { ...c, t: Math.min(1, t) });
      if (t < 1) continue;
      along = t - 1;
    }
    s = pressed(s, i);
    const next = setOff(s.cooks[i]!, (x, y) => isOpen(k, x, y), along);
    if (next !== s.cooks[i]) s = withCook(s, i, next);
  }
  if (s.end) return s;
  s = served(moving(bears(plates(stations(s, dt)), dt)));
  return !s.end && s.left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

export const BREAKFAST_RULES: CoopRules<BreakfastState, BreakfastAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
