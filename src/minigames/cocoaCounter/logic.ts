/**
 * Cocoa Counter (docs/design/48-hikers-games-and-gallery.md, section 9.3):
 * an opportunity, Tapper with hot cocoa.
 *
 * - **Cold hikers and critters** come in at the far end of the counters
 *   ([3], [4] from Tier III) and shuffle toward the cocoa pot.
 * - **The hiker** stands at the pot end: up and down to change counters,
 *   and a press slides a mug down the counter they're at. A mug that
 *   reaches someone is drunk (served); they head back out.
 * - **A miss:** a mug that slides off the far end with nobody to catch it,
 *   or someone reaching the pot end still cold. [3] misses end the shift;
 *   so does the clock ([35–40 s]).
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

/** The counters run from the door (x = DOOR) to the pot (x = POT). */
export const DOOR = 34;
export const POT = 262;

export interface Customer {
  id: number;
  counter: number;
  x: number;
  state: 'walk' | 'drink' | 'leave';
  t: number;
  kind: number;
}
export interface Mug {
  id: number;
  counter: number;
  x: number;
}
export interface Miss {
  counter: number;
  x: number;
  at: number;
  why: 'mug' | 'cold';
}

export interface CocoaCounterState {
  tier: Tier;
  counters: number;
  turns: Turns;
  at: number;
  customers: Customer[];
  mugs: Mug[];
  misses: Miss[];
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

export function newCocoaCounter(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): CocoaCounterState {
  const t = CC.tiers[options.tier];
  return {
    tier: options.tier,
    counters: t.counters,
    turns: newTurns(order),
    at: 0,
    customers: [],
    mugs: [],
    misses: [],
    served: 0,
    clock: t.clockSec,
    nextIn: 0.6,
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

export function move(s: CocoaCounterState, d: -1 | 1): CocoaCounterState {
  if (s.over || !playing(s.turns) || s.shiftOver) return s;
  const at = Math.max(0, Math.min(s.counters - 1, s.at + d));
  return at === s.at ? s : { ...s, at };
}

/** Go to a counter (a tap). */
export function goTo(s: CocoaCounterState, counter: number): CocoaCounterState {
  if (s.over || !playing(s.turns) || s.shiftOver) return s;
  return { ...s, at: Math.max(0, Math.min(s.counters - 1, counter)) };
}

export function serve(s: CocoaCounterState): CocoaCounterState {
  if (s.over || !playing(s.turns) || s.shiftOver) return s;
  if (s.mugs.filter((m) => m.counter === s.at).length >= 3) return s;
  return { ...s, ids: s.ids + 1, mugs: [...s.mugs, { id: s.ids, counter: s.at, x: POT - 8 }] };
}

function endShift(s: CocoaCounterState): CocoaCounterState {
  const id = current(s.turns);
  const wins = id ? { ...s.wins, [id]: winFor(s.served, s.tier) } : s.wins;
  return { ...s, wins, shiftOver: true, endTime: s.time };
}

function nextTurn(s: CocoaCounterState): CocoaCounterState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return {
    ...s,
    turns,
    at: 0,
    customers: [],
    mugs: [],
    misses: [],
    served: 0,
    clock: CC.tiers[s.tier].clockSec,
    nextIn: 0.6,
    shiftOver: false,
  };
}

export function tick(s0: CocoaCounterState, dt: number): CocoaCounterState {
  if (s0.over) return s0;
  let s: CocoaCounterState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.shiftOver) return s.time - s.endTime >= 1.6 ? nextTurn(s) : s;
  const t = CC.tiers[s.tier];
  const rng: RngState = [...s.rng];
  let { served, ids, nextIn } = s;
  const misses = [...s.misses];
  // Someone new comes in.
  nextIn -= dt;
  let customers = s.customers.map((c) => ({ ...c, t: c.t + dt }));
  if (nextIn <= 0) {
    const counter = int(rng, 0, s.counters - 1);
    if (customers.filter((c) => c.counter === counter && c.state === 'walk').length < 3) {
      customers.push({ id: ids++, counter, x: DOOR, state: 'walk', t: 0, kind: int(rng, 0, 3) });
    }
    nextIn = t.every[0] + nextFloat(rng) * (t.every[1] - t.every[0]);
  }
  // Mugs slide; the first walker on the counter in front of a mug drinks it.
  let mugs: Mug[] = [];
  for (const m0 of s.mugs) {
    const m = { ...m0, x: m0.x - CC.mugSpeed * dt };
    const hit = customers
      .filter((c) => c.counter === m.counter && c.state === 'walk' && c.x + 6 >= m.x)
      .sort((a, b) => b.x - a.x)[0];
    if (hit) {
      customers = customers.map((c) => (c.id === hit.id ? { ...c, state: 'drink', t: 0 } : c));
      served++;
      continue;
    }
    if (m.x < DOOR - 6) {
      misses.push({ counter: m.counter, x: DOOR, at: s.time, why: 'mug' });
      continue;
    }
    mugs.push(m);
  }
  // Walkers walk; drinkers sip, then leave; the cold reach the pot.
  customers = customers.flatMap((c) => {
    if (c.state === 'walk') {
      const x = c.x + t.walk * dt;
      if (x >= POT - 10) {
        misses.push({ counter: c.counter, x: POT - 10, at: s.time, why: 'cold' });
        return [];
      }
      return [{ ...c, x }];
    }
    if (c.state === 'drink') return c.t >= 0.5 ? [{ ...c, state: 'leave' as const, t: 0 }] : [c];
    const x = c.x - t.walk * 1.6 * dt;
    return x < DOOR - 8 ? [] : [{ ...c, x }];
  });
  mugs = mugs.filter(Boolean);
  s = { ...s, rng, customers, mugs, misses, served, ids, nextIn, clock: s.clock - dt };
  if (misses.length >= CC.misses || s.clock <= 0) return endShift(s);
  return s;
}

export const result = (s: CocoaCounterState): MinigameResult => winsResult(s.turns.order, s.wins);
