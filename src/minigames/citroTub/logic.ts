/**
 * Citro Tub (docs/design/48-hikers-games-and-gallery.md, section 6.12): a top
 * view of bottles in an ice tub. An opportunity, and pure luck.
 *
 * - One hiker at a time, in line order, each with a full tub.
 * - **Pick a bottle:** it lifts out and its label shows what it gives: 0 to
 *   3 Energy, or some Morale, or some Appetite.
 * - **One pick each.** More picks cost [2] caps each from the party purse,
 *   at most [5] extra picks across the whole party. Once a hiker can't buy
 *   another, their turn ends on its own.
 *
 * Pure and seeded. The screen sends a pick (a bottle), another (buy a
 * pick) and done. The party's caps come in as the `caps` setting.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng, weightedPick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, winsResult } from '../prizes/prizes';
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

const CT = BALANCE.minigames.citroTub;
const PZ = BALANCE.minigames.prizes;

export type Drink =
  { kind: 'energy'; n: number } | { kind: 'morale'; n: number } | { kind: 'appetite'; n: number };

export interface Bottle {
  /** Where it stands in the tub (scene units), and how its cap is turned. */
  x: number;
  y: number;
  turn: number;
  drink: Drink;
  picked: boolean;
}

export type Stage = 'pick' | 'reveal' | 'decide';

export interface CitroTubState {
  tier: Tier;
  turns: Turns;
  bottles: Bottle[];
  stage: Stage;
  stageTime: number;
  /** The bottle being shown (an index), during reveal and decide. */
  shown: number | null;
  /** The keyboard's highlighted bottle. */
  cursor: number;
  /** Extra picks bought by the whole party, and the caps left to buy with. */
  extras: number;
  caps: number;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** The tub's middle and size (scene units): an oval seen from above. */
export const TUB = { x: 160, y: 112, rx: 92, ry: 60 } as const;

/** The bottles stand in rows of three, a little out of line (seeded). */
function fillTub(rng: RngState, tier: Tier, count: number): Bottle[] {
  const cols = 3;
  const rows = Math.ceil(count / cols);
  return Array.from({ length: count }, (_, k) => {
    const c = k % cols;
    const r = Math.floor(k / cols);
    const jx = (nextFloat(rng) - 0.5) * 10;
    const jy = (nextFloat(rng) - 0.5) * 6;
    const turn = nextFloat(rng) * 360;
    return {
      x: TUB.x + (c - (cols - 1) / 2) * 46 + jx,
      y: TUB.y + (r - (rows - 1) / 2) * 30 + jy,
      turn,
      drink: rollDrink(rng, tier),
      picked: false,
    };
  });
}

/** What's in a bottle: the weights, with Morale and Appetite growing by tier. */
export function rollDrink(rng: RngState, tier: Tier): Drink {
  const w = CT.weights;
  const kind = weightedPick<string>(rng, [
    { item: 'energy0', weight: w.energy0 },
    { item: 'energy1', weight: w.energy1 },
    { item: 'energy2', weight: w.energy2 },
    { item: 'energy3', weight: w.energy3 },
    { item: 'morale', weight: w.morale },
    { item: 'appetite', weight: w.appetite },
  ]);
  if (kind === 'morale') return { kind: 'morale', n: PZ.morale[tier] };
  if (kind === 'appetite') return { kind: 'appetite', n: PZ.stat.medium[tier] };
  return { kind: 'energy', n: Number(kind.slice(-1)) };
}

/** A drink's label: "+2 ENERGY", "0 ENERGY", "+2 MORALE". */
export function drinkLabel(d: Drink): string {
  return d.n > 0 ? `+${d.n} ${d.kind.toUpperCase()}` : `0 ${d.kind.toUpperCase()}`;
}

function startTurn(s: CitroTubState): CitroTubState {
  const rng: RngState = [...s.rng];
  const bottles = fillTub(rng, s.tier, CT.bottles);
  return { ...s, rng, bottles, stage: 'pick', stageTime: 0, shown: null, cursor: 4 };
}

export function newCitroTub(
  options: { tier: Tier; caps?: number },
  order: readonly string[],
  seed: number,
): CitroTubState {
  return startTurn({
    tier: options.tier,
    turns: newTurns(order),
    bottles: [],
    stage: 'pick',
    stageTime: 0,
    shown: null,
    cursor: 0,
    extras: 0,
    caps: Math.max(0, Math.floor(options.caps ?? 0)),
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
}

/** Whether another pick can be bought now: caps to pay, extra picks left, a bottle left. */
export const canBuy = (s: CitroTubState): boolean =>
  s.extras < CT.extraMax && s.caps >= CT.extraCost && s.bottles.some((b) => !b.picked);

/** Picks a bottle: it lifts out, and what it gives goes to the hiker. */
export function pick(s: CitroTubState, index: number): CitroTubState {
  if (s.over || !playing(s.turns) || s.stage !== 'pick') return s;
  const b = s.bottles[index];
  const id = current(s.turns);
  if (!b || b.picked || !id) return s;
  const bottles = s.bottles.map((x, k) => (k === index ? { ...x, picked: true } : x));
  const d = b.drink;
  const won = addPrize(s.wins[id] ?? {}, { kind: 'stat', stat: d.kind, n: d.n });
  return {
    ...s,
    bottles,
    wins: { ...s.wins, [id]: won },
    stage: 'reveal',
    stageTime: 0,
    shown: index,
    cursor: index,
  };
}

/** Buys another pick for the hiker up now: its caps come off the party purse. */
export function another(s: CitroTubState): CitroTubState {
  if (s.over || s.stage !== 'decide' || !canBuy(s)) return s;
  const id = current(s.turns)!;
  const w = s.wins[id] ?? {};
  return {
    ...s,
    extras: s.extras + 1,
    caps: s.caps - CT.extraCost,
    wins: { ...s.wins, [id]: { ...w, capsPaid: (w.capsPaid ?? 0) + CT.extraCost } },
    stage: 'pick',
    stageTime: 0,
    shown: null,
    cursor: firstLeft(s.bottles, s.cursor),
  };
}

/** The hiker up now is done picking. */
export function done(s: CitroTubState): CitroTubState {
  if (s.over || s.stage !== 'decide') return s;
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return startTurn({ ...s, turns });
}

/** The nearest bottle not picked yet, from an index (for the keyboard). */
function firstLeft(bottles: readonly Bottle[], from: number): number {
  for (let d = 0; d < bottles.length; d++) {
    for (const k of [from + d, from - d]) if (bottles[k] && !bottles[k].picked) return k;
  }
  return from;
}

/** Moves the keyboard's highlight to the next bottle left (−1) or right (+1), skipping picked ones. */
export function moveCursor(s: CitroTubState, dir: -1 | 1): CitroTubState {
  if (s.stage !== 'pick') return s;
  const n = s.bottles.length;
  for (let k = 1; k <= n; k++) {
    const i = (((s.cursor + dir * k) % n) + n) % n;
    if (!s.bottles[i]!.picked) return { ...s, cursor: i };
  }
  return s;
}

export function tick(s0: CitroTubState, dt: number): CitroTubState {
  if (s0.over) return s0;
  const s: CitroTubState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const st = s.stageTime + dt;
  if (s.stage === 'reveal' && st >= CT.revealSec) {
    // Nothing more to buy: the turn ends on its own after a moment.
    return { ...s, stage: 'decide', stageTime: 0 };
  }
  if (s.stage === 'decide' && !canBuy(s) && st >= CT.afterSec) return done(s);
  return { ...s, stageTime: st };
}

export const result = (s: CitroTubState): MinigameResult => winsResult(s.turns.order, s.wins);
