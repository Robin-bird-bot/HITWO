/**
 * Snake Slots (docs/design/47-opportunities-and-new-challenges.md, section
 * 6.3): a pixel slot machine run by a snake. An opportunity.
 *
 * - One hiker at a time, in line order, up to [5] spins each.
 * - **The first spin is free.** Each spin after that costs 1 random
 *   resource from the hiker's own pack, picked before the spin and shown:
 *   "NEXT SPIN: 1 WOOD FROM GDOG". With nothing left to bet, only Cash Out.
 * - **The tray:** prizes go into a tray, not the pack. CASH OUT banks the
 *   tray and ends the turn; the last spin cashes out on its own.
 * - **Three snakes** steal back the last prize in the tray.
 * - The result is rolled when the lever's pulled; the reels stop on it,
 *   one after another.
 * - Dec 5 (48-hikers-games-and-gallery.md, section 6.9): the caps line pays
 *   [5], and the packing machine's sounds play for the spins and wins
 *   (`winSize` and `teasing` say which).
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng, weightedPick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, rollPrize, winsResult, type Prize } from '../prizes/prizes';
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

const SS = BALANCE.minigames.snakeSlots;

export type Symbol = 'seven' | 'tent' | 'pack' | 'caps' | 'log' | 'berries' | 'acorn' | 'snake';
export const SYMBOLS: readonly Symbol[] = [
  'seven',
  'tent',
  'pack',
  'caps',
  'log',
  'berries',
  'acorn',
  'snake',
];

export type Outcome =
  'tier3' | 'shelter' | 'item' | 'lotOfCaps' | 'big' | 'small' | 'fewCaps' | 'snakes' | 'nothing';

/** Each winning line's symbol. */
const LINE: Readonly<Record<Exclude<Outcome, 'nothing'>, Symbol>> = {
  tier3: 'seven',
  shelter: 'tent',
  item: 'pack',
  lotOfCaps: 'caps',
  big: 'log',
  small: 'berries',
  fewCaps: 'acorn',
  snakes: 'snake',
};

export interface Spin {
  outcome: Outcome;
  symbols: readonly [Symbol, Symbol, Symbol];
  prize: Prize;
  /** When it was pulled, and when each reel stops (game time). */
  at: number;
  stops: readonly [number, number, number];
}

export interface SnakeSlotsState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  /** Each hiker's pack as it is now (resources by id, one each). */
  packs: Record<string, string[]>;
  spins: number;
  maxSpins: number;
  tray: Prize[];
  /** What the next spin costs (a resource id), or null when it's free or there's nothing to bet. */
  nextCost: string | null;
  spinning: Spin | null;
  /** The last spin that stopped, for the screen. */
  last: (Spin & { stolen?: Prize }) | null;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

export interface SnakeSlotsOptions {
  tier: Tier;
  pool: readonly string[];
  /** Each hiker's pack: resource id → count. */
  packs: Readonly<Record<string, Readonly<Partial<Record<string, number>>>>>;
  spins?: number;
}

const unpack = (p: Readonly<Partial<Record<string, number>>> | undefined): string[] =>
  Object.entries(p ?? {}).flatMap(([id, n]) => Array.from({ length: n ?? 0 }, () => id));

function startTurn(s: SnakeSlotsState): SnakeSlotsState {
  return { ...s, spins: 0, tray: [], nextCost: null, spinning: null, last: null };
}

export function newSnakeSlots(
  options: SnakeSlotsOptions,
  order: readonly string[],
  seed: number,
): SnakeSlotsState {
  return startTurn({
    tier: options.tier,
    pool: options.pool,
    turns: newTurns(order),
    packs: Object.fromEntries(order.map((id) => [id, unpack(options.packs[id])])),
    spins: 0,
    maxSpins: options.spins ?? SS.spins,
    tray: [],
    nextCost: null,
    spinning: null,
    last: null,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
}

/** Whether the hiker can spin now: not mid-spin, spins left, and free or something to bet. */
export const canSpin = (s: SnakeSlotsState): boolean =>
  !s.over &&
  playing(s.turns) &&
  !s.spinning &&
  s.spins < s.maxSpins &&
  (s.spins === 0 || s.nextCost !== null);

/** Rolls a spin's result: the outcome, its prize and the symbols the reels stop on. */
function roll(s: SnakeSlotsState, rng: RngState): Omit<Spin, 'at' | 'stops'> {
  const w = SS.weights;
  const outcome = weightedPick<Outcome>(rng, [
    { item: 'tier3', weight: w.tier3 },
    { item: 'shelter', weight: w.shelter },
    { item: 'item', weight: w.item },
    { item: 'lotOfCaps', weight: w.lotOfCaps },
    { item: 'big', weight: w.big },
    { item: 'small', weight: w.small },
    { item: 'fewCaps', weight: w.fewCaps },
    { item: 'snakes', weight: w.snakes },
    { item: 'nothing', weight: SS.nothing[s.tier] },
  ]);
  // Always the same draws, whatever came up.
  const big = rollPrize(rng, 'big', s.tier, s.pool);
  const small = rollPrize(rng, 'small', s.tier, s.pool);
  const mix = [pick(rng, SYMBOLS), pick(rng, SYMBOLS), pick(rng, SYMBOLS)] as const;
  const prize: Prize =
    outcome === 'tier3'
      ? { kind: 'item', item: 'tier3' }
      : outcome === 'shelter'
        ? { kind: 'item', item: 'shelter' }
        : outcome === 'item'
          ? { kind: 'item', item: 'any' }
          : outcome === 'lotOfCaps'
            ? { kind: 'caps', n: SS.lotOfCaps }
            : outcome === 'fewCaps'
              ? { kind: 'caps', n: SS.fewCaps }
              : outcome === 'big'
                ? big
                : outcome === 'small'
                  ? small
                  : { kind: 'nothing' };
  if (outcome !== 'nothing') {
    const sym = LINE[outcome];
    return { outcome, prize, symbols: [sym, sym, sym] };
  }
  // Nothing: never three of a kind.
  const symbols: [Symbol, Symbol, Symbol] = [...mix];
  if (symbols[0] === symbols[1] && symbols[1] === symbols[2])
    symbols[2] = SYMBOLS[(SYMBOLS.indexOf(symbols[2]) + 1) % SYMBOLS.length]!;
  return { outcome, prize, symbols };
}

/** Pulls the lever: pays the shown cost (after the free first spin) and starts the reels. */
export function spin(s: SnakeSlotsState): SnakeSlotsState {
  if (!canSpin(s)) return s;
  const id = current(s.turns)!;
  const rng: RngState = [...s.rng];
  let packs = s.packs;
  let wins = s.wins;
  if (s.spins > 0 && s.nextCost) {
    const pack = [...(packs[id] ?? [])];
    pack.splice(pack.indexOf(s.nextCost), 1);
    packs = { ...packs, [id]: pack };
    const mine = wins[id] ?? {};
    wins = { ...wins, [id]: { ...mine, paid: [...(mine.paid ?? []), s.nextCost] } };
  }
  const r = SS.reelStopSec;
  const spinning: Spin = {
    ...roll(s, rng),
    at: s.time,
    stops: [s.time + r[0], s.time + r[1], s.time + r[2]],
  };
  return { ...s, rng, packs, wins, spins: s.spins + 1, nextCost: null, spinning };
}

/** Banks the tray and ends the turn. */
export function cashOut(s: SnakeSlotsState): SnakeSlotsState {
  if (s.over || !playing(s.turns) || s.spinning || s.spins === 0) return s;
  const id = current(s.turns)!;
  const won = s.tray.reduce(addPrize, s.wins[id] ?? {});
  const turns = endTurn(s.turns, true);
  const next = { ...s, wins: { ...s.wins, [id]: won }, turns };
  if (allDone(turns)) return { ...next, over: true, tray: [], spinning: null };
  return startTurn(next);
}

export function tick(s0: SnakeSlotsState, dt: number): SnakeSlotsState {
  if (s0.over) return s0;
  let s: SnakeSlotsState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns) || !s.spinning || s.time < s.spinning.stops[2]) return s;
  // The reels have stopped: the prize goes in the tray, or the snakes take one back.
  const done = s.spinning;
  const tray = [...s.tray];
  let stolen: Prize | undefined;
  if (done.outcome === 'snakes') stolen = tray.pop();
  else if (done.prize.kind !== 'nothing') tray.push(done.prize);
  const rng: RngState = [...s.rng];
  const id = current(s.turns)!;
  const pack = s.packs[id] ?? [];
  const nextCost = pack.length ? pack[Math.floor(nextFloat(rng) * pack.length)]! : null;
  s = {
    ...s,
    rng,
    tray,
    spinning: null,
    nextCost,
    last: { ...done, ...(stolen ? { stolen } : {}) },
  };
  return s.spins >= s.maxSpins ? cashOut(s) : s;
}

export const result = (s: SnakeSlotsState): MinigameResult => winsResult(s.turns.order, s.wins);

/**
 * How big a spin's win is, for its sound (the packing machine's row sounds):
 * a jackpot (a Tier III item or a shelter), a big win, a small one, the
 * snakes, or nothing.
 */
export type WinSize = 'jackpot' | 'big' | 'small' | 'snakes' | null;

export function winSize(outcome: Outcome): WinSize {
  switch (outcome) {
    case 'tier3':
    case 'shelter':
      return 'jackpot';
    case 'item':
    case 'lotOfCaps':
    case 'big':
      return 'big';
    case 'small':
    case 'fewCaps':
      return 'small';
    case 'snakes':
      return 'snakes';
    case 'nothing':
      return null;
  }
}

/** The tease (as on the packing machine): the first two reels match and the third still spins. */
export const teasing = (s: SnakeSlotsState): boolean => {
  const sp = s.spinning;
  return !!sp && s.time >= sp.stops[1] && s.time < sp.stops[2] && sp.symbols[0] === sp.symbols[1];
};
