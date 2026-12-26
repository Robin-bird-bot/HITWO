/**
 * Bear Breakfast's bot (docs/design/98-new-games.md, section 7.6): it plays
 * for a player who's gone and for everyone in the pop-up's demo, and it's how
 * the tiers are checked.
 *
 * It goes through the orders, the least patient bear first, and works out
 * what each still needs from what's already on plates, on the stations and in
 * hands. That gives the kitchen's chores; whoever has something in their
 * hands sees to that, and the rest are shared out by the nearest and by each
 * place's job. Every bot works out the same plan, so no two do one chore.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat } from '../../../engine/rng';
import type { CoopBot, CoopMemory } from '../frame';
import type { Way } from '../walk';
import {
  becomes,
  CHOPS,
  COOKS,
  DISHES,
  FROM,
  isReady,
  type Food,
  type Raw,
  type Ready,
} from './food';
import { allOf, stepsTo, wayTo } from './kitchen';
import {
  grabbed,
  kitchenOf,
  panLook,
  workAt,
  type BreakfastAct,
  type BreakfastState,
  type Thing,
} from './logic';

const BB = BALANCE.coopGames.bearBreakfast;
const FAR = 9999;

/** The jobs in Line up, by place (section 7.6). They're only where a bot looks first. */
export const BREAKFAST_JOBS: readonly string[] = [
  'FETCH AND CHOP',
  'COOK AND SERVE',
  'WASH AND PLATE',
  'FETCH',
];
type Sort = 'fetch' | 'chop' | 'cook' | 'serve' | 'wash' | 'plate';
const DOES: readonly (readonly Sort[])[] = [
  ['fetch', 'chop'],
  ['cook', 'serve'],
  ['wash', 'plate'],
  ['fetch'],
];

/** Something to do: go to this station, then GRAB there or hold USE. */
export interface Chore {
  sort: Sort;
  station: number;
  use: boolean;
  /** How long it can wait (s): the least first. */
  wait: number;
}

/** Where something is: in a hiker's hands, or on a station. */
type Where = { hand: number } | { on: number };

/** Each place's chore. `here[p]` is false for someone who hasn't moved for a while. */
export function kitchenPlan(s: BreakfastState, here: readonly boolean[]): (Chore | null)[] {
  const k = kitchenOf(s);
  const plan: (Chore | null)[] = s.cooks.map(() => null);
  const crew = s.cooks.map((_, p) => p).filter((p) => here[p]);
  const steps = (p: number, station: number): number => {
    const d = stepsTo(k, station)[s.cooks[p]!.y * k.w + s.cooks[p]!.x]!;
    return d < 0 ? FAR : d;
  };
  const near = (p: number, all: readonly number[]): number =>
    [...all].sort((a, b) => steps(p, a) - steps(p, b))[0] ?? -1;

  // ── What there is ──
  const things: { thing: Thing; at: Where }[] = [];
  s.on.forEach((thing, on) => thing && things.push({ thing, at: { on } }));
  for (const hand of crew) {
    const { has } = s.cooks[hand]!;
    if (has) things.push({ thing: has, at: { hand } });
  }
  const used = new Set<object>();
  const free = (kind: 'table' | 'stump' | 'pan') =>
    allOf(k, kind).filter((i) => !s.on[i] && !busy.has(i));
  /** Stations someone's on the way to put something on. */
  const busy = new Set<number>();
  const chores: Chore[] = [];
  /** What each full pair of hands is for. */
  const holds = new Map<number, () => Chore | null>();
  const put = (sort: Sort, station: number, wait = 0): Chore | null =>
    station < 0 ? null : { sort, station, use: false, wait };
  const down = (p: number): Chore | null => {
    const at = near(p, free('table'));
    const spot =
      at >= 0
        ? at
        : near(
            p,
            allOf(k, 'counter').filter((i) => !s.on[i] && i !== s.serve && !busy.has(i)),
          );
    if (spot >= 0) busy.add(spot);
    return put('plate', spot);
  };

  // ── What each order still needs ──
  const orders = s.tables
    .flatMap((t) => (t.bear ? [t.bear] : []))
    .sort((a, b) => a.left - b.left || a.since - b.since);
  let pans = free('pan').length;
  let noPlate = 0;
  orders.forEach((bear, rank) => {
    const wants = DISHES[bear.dish].foods;
    const wait = rank * 4;
    const plates = things
      .filter(
        (o) =>
          !used.has(o) &&
          o.thing.k === 'plate' &&
          !o.thing.dirty &&
          o.thing.foods.every((f) => wants.includes(f)),
      )
      .sort((a, b) => sizeOf(b.thing) - sizeOf(a.thing));
    const plate = plates[0];
    const has: readonly Ready[] = plate?.thing.k === 'plate' ? plate.thing.foods : [];
    if (plate) used.add(plate);
    const missing = wants.filter((f) => !has.includes(f));

    if (plate && !missing.length) {
      if ('hand' in plate.at) holds.set(plate.at.hand, () => put('serve', s.serve));
      else chores.push({ sort: 'serve', station: plate.at.on, use: false, wait: wait - 6 });
      return;
    }
    if (!plate) noPlate += 1;
    /** The foods for it that are ready and on a station: a plate in hand goes round for them. */
    const ready: number[] = [];
    for (const f of missing) {
      const found = things
        .filter((o) => !used.has(o) && o.thing.k === 'food' && becomes(o.thing.food) === f)
        .sort((a, b) => far(a.thing) - far(b.thing))[0];
      if (!found) {
        fetch(f, wait, plate?.at);
        continue;
      }
      used.add(found);
      const food = (found.thing as { food: Food }).food;
      if ('hand' in found.at) {
        const p = found.at.hand;
        holds.set(p, () => {
          if (isReady(food)) return plate && 'on' in plate.at ? put('plate', plate.at.on) : down(p);
          const to = near(p, free(CHOPS[food] ? 'stump' : 'pan'));
          if (to < 0) return down(p);
          busy.add(to);
          return put(CHOPS[food] ? 'chop' : 'cook', to);
        });
        if (COOKS[food]) pans -= 1;
        continue;
      }
      const at = found.at.on;
      const { kind } = k.stations[at]!;
      if (isReady(food)) {
        ready.push(at);
        // It's no use picking it up before there's a plate to put it on, unless it's in the way.
        const hot = kind === 'pan';
        if (hot || kind === 'stump' || (plate && 'on' in plate.at))
          chores.push({
            sort: hot ? 'cook' : 'plate',
            station: at,
            use: false,
            wait: wait - (hot ? 4 : 1),
          });
      } else if (CHOPS[food]) {
        if (kind === 'stump') chores.push({ sort: 'chop', station: at, use: true, wait });
        else if (free('stump').length) chores.push({ sort: 'chop', station: at, use: false, wait });
      } else if (kind !== 'pan' && pans > 0) {
        pans -= 1;
        chores.push({ sort: 'cook', station: at, use: false, wait: wait - 1 });
      }
    }
    if (plate && 'hand' in plate.at) {
      const p = plate.at.hand;
      holds.set(p, () => {
        const honey = missing.includes('honey') ? crate('honey') : -1;
        const to = near(p, honey < 0 ? ready : [...ready, honey]);
        return to >= 0 && steps(p, to) < 14 ? put('plate', to) : down(p);
      });
    }
  });

  function crate(food: Raw): number {
    return k.stations.findIndex((o) => o.holds === food);
  }
  function fetch(f: Ready, wait: number, plate: Where | undefined): void {
    const from = FROM[f];
    if (f === 'honey') {
      // Honey goes straight onto a plate.
      if (plate && 'on' in plate)
        chores.push({ sort: 'fetch', station: crate(from), use: false, wait });
      return;
    }
    if (!CHOPS[from]) {
      if (pans <= 0) return;
      pans -= 1;
    }
    chores.push({
      sort: 'fetch',
      station: crate(from),
      use: false,
      wait: wait + (CHOPS[from] ? 0 : 1),
    });
  }

  // ── Plates ──
  const rack = allOf(k, 'rack')[0]!;
  const creek = allOf(k, 'wash')[0]!;
  for (let i = 0; i < noPlate; i++) {
    if (i < s.clean) chores.push({ sort: 'plate', station: creek, use: false, wait: 2 + i * 4 });
    else if (i < s.clean + s.rack)
      chores.push({ sort: 'plate', station: rack, use: false, wait: 2 + i * 4 });
  }
  const short = noPlate - s.clean - s.rack;
  if (s.dirty > 0 && s.clean + s.rack < 2)
    chores.push({ sort: 'wash', station: creek, use: true, wait: short > 0 ? 0 : 7 });
  // Every plate has something on it that nobody asked for: one's scraped off.
  if (short > 0 && !s.dirty) {
    const spare = things.find((o) => !used.has(o) && o.thing.k === 'plate' && 'on' in o.at);
    if (spare && 'on' in spare.at)
      chores.push({ sort: 'plate', station: spare.at.on, use: false, wait: 3 });
  }
  // Something in a pan nobody wants, burnt or not, is in the way.
  for (const { thing, at } of things)
    if ('on' in at && thing.k === 'food' && k.stations[at.on]!.kind === 'pan' && !used.has(thing)) {
      const wanted = chores.some((c) => c.station === at.on);
      if (!wanted && panLook(s, at.on) !== 'cooking')
        chores.push({
          sort: 'cook',
          station: at.on,
          use: false,
          wait: thing.food === 'burnt' ? 0 : 4,
        });
    }

  // ── Who does what ──
  for (const p of crew) {
    const { has } = s.cooks[p]!;
    if (!has) continue;
    const known = holds.get(p);
    if (known) plan[p] = known();
    else if (has.k === 'food')
      plan[p] =
        has.food !== 'burnt' && isReady(has.food) ? down(p) : put('cook', allOf(k, 'bucket')[0]!);
    else if (has.dirty) plan[p] = put('wash', creek);
    else if (has.foods.length && short > 0) plan[p] = put('plate', allOf(k, 'bucket')[0]!);
    else plan[p] = down(p);
  }
  const pairs = crew
    .filter((p) => !s.cooks[p]!.has)
    .flatMap((p) =>
      chores.map((c, i) => ({
        p,
        c,
        i,
        sec: steps(p, c.station) * BB.stepSec + c.wait - (DOES[p]?.includes(c.sort) ? 1.2 : 0),
      })),
    )
    .filter((o) => steps(o.p, o.c.station) < FAR)
    .sort((a, b) => a.sec - b.sec || a.p - b.p || a.i - b.i);
  const taken = new Set<number>();
  for (const { p, c, i } of pairs) {
    if (plan[p] || taken.has(i)) continue;
    plan[p] = c;
    taken.add(i);
  }
  return plan;
}

const sizeOf = (t: Thing): number => (t.k === 'plate' ? t.foods.length : 0);
/** How far a food is from being ready. */
const far = (t: Thing): number =>
  t.k !== 'food' ? 9 : isReady(t.food) ? 0 : CHOPS[t.food] ? 2 : 1;

interface KitchenMemory extends CoopMemory {
  /** Each cook's last sign of life. */
  signs?: { was: string; at: number }[];
  /** The chore they're on, and when they've thought about it. */
  on?: string;
  think?: number;
}

export const breakfastBot: CoopBot<BreakfastState, BreakfastAct> = (
  s,
  place,
  memory,
  rng,
  time,
) => {
  const mem = memory as KitchenMemory;
  const c = s.cooks[place]!;
  mem.signs = s.cooks.map((o, p) => {
    const was = `${o.x},${o.y},${o.face},${o.using},${o.has?.k}`;
    const old = mem.signs?.[p];
    return old && old.was === was && !o.using ? old : { was, at: time };
  });
  const go = (ways: readonly Way[]): BreakfastAct | null =>
    ways.join() === c.want.join() ? null : { k: 'go', ways };
  if (c.press !== null) return null;

  const here = mem.signs.map((o, p) => p === place || time - o.at < BB.bot.awaySec);
  const chore = kitchenPlan(s, here)[place] ?? null;
  const on = chore ? `${chore.sort}${chore.station}${chore.use}` : '';
  if (mem.on !== on) {
    mem.on = on;
    mem.think = time + BB.bot.thinkSec + nextFloat(rng) * BB.bot.thinkMore;
  }
  const atWork = !!chore?.use && workAt(s, place) === chore.station;
  if (c.using && !atWork) return { k: 'use', on: false };
  if (!chore || (mem.think ?? 0) > time) return go([]);

  const k = kitchenOf(s);
  const way = wayTo(k, c, chore.station);
  if (way === null) return go([]);
  const there = stepsTo(k, chore.station)[c.y * k.w + c.x] === 0;
  if (!there || c.face !== way) return go([way]);
  if (c.t < 1 || c.want.length) return go([]);
  if (chore.use) return c.using ? null : { k: 'use', on: true };
  // Not just yet (the pan's still busy): it waits there.
  return grabbed(s, place, chore.station) ? { k: 'grab' } : null;
};
