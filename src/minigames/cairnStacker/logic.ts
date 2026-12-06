/**
 * Cairn Stacker (docs/design/48-hikers-games-and-gallery.md, section 9.1):
 * an opportunity, the arcade prize game Stacker as a cairn of stones.
 *
 * - **A row of stones slides** back and forth, a cell at a time. Press to
 *   drop it on the cairn: stones that miss the row below fall away, so the
 *   rows get narrower. Each row slides a little faster.
 * - **Miss the row below completely** and the cairn topples: the pot is lost.
 * - **Prizes wait at rows 4, 8 and 12** (small, medium, big on the prize
 *   ladder). At rows 4 and 8 the hiker takes the pot or keeps stacking for
 *   the next one: double or nothing. Row 12 is the top; from Tier III it
 *   may hold an item as well.
 * - **Dec 6 (50, section 4):** each stone still in the row at a prize row
 *   adds `perStone` to that prize, and the top also gives an item of the
 *   card's tier at Quality 2 + the stones left (at most 5).
 * - One cairn each, in line order; each hiker keeps their own winnings.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, rollPrize, winsResult, type Prize, type PrizeSize } from '../prizes/prizes';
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

const CS = BALANCE.minigames.cairnStacker;

export type Phase = 'slide' | 'offer' | 'fell' | 'top' | 'took';

export interface Row {
  left: number;
  width: number;
}

export interface Piece extends Row {
  row: number;
  at: number;
}

export interface CairnStackerState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  rows: Row[];
  /** The sliding row: its left cell, width, direction, and seconds since its last step. */
  moving: { x: number; width: number; dir: 1 | -1; stepSec: number; t: number };
  phase: Phase;
  phaseTime: number;
  pot: Prize | null;
  potSize: PrizeSize | null;
  /** An item on top as well (the top row, from Tier III). */
  topItem: boolean;
  /** Stones that fell off, for the screen. */
  fallen: Piece[];
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

const startRow = (width: number, speed: number, left: boolean) => ({
  x: left ? 0 : CS.cols - width,
  width,
  dir: (left ? 1 : -1) as 1 | -1,
  stepSec: 1 / speed,
  t: 0,
});

export function newCairnStacker(
  options: { tier: Tier; width?: number },
  order: readonly string[],
  pool: readonly string[],
  seed: number,
): CairnStackerState {
  const t = CS.tiers[options.tier];
  return {
    tier: options.tier,
    pool,
    turns: newTurns(order),
    rows: [],
    moving: startRow(options.width ?? t.width, t.speed, true),
    phase: 'slide',
    phaseTime: 0,
    pot: null,
    potSize: null,
    topItem: false,
    fallen: [],
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

/** The prize a row holds, if any. */
export function prizeAt(row: number): PrizeSize | null {
  if (row === CS.prizeRows.small) return 'small';
  if (row === CS.prizeRows.medium) return 'medium';
  if (row === CS.prizeRows.big) return 'big';
  return null;
}

/** The next hiker's turn, or the end. */
function nextTurn(s: CairnStackerState): CairnStackerState {
  const turns = endTurn(s.turns, true);
  const base = { ...s, turns, rows: [], pot: null, potSize: null, topItem: false, fallen: [] };
  if (allDone(turns)) return { ...base, over: true };
  const t = CS.tiers[s.tier];
  return {
    ...base,
    moving: startRow(s.moving.width && t.width, t.speed, true),
    phase: 'slide',
    phaseTime: 0,
  };
}

/** The Big prize's item: of the card's tier, its Quality rising with the stones left. */
export const bigItemQuality = (stones: number): number =>
  Math.min(CS.bigItem.max, CS.bigItem.base + Math.max(0, stones));

/**
 * A prize made bigger by `extra`: more of the resources it holds (repeated
 * in order, so no more random draws), or a bigger number.
 */
export function widen(p: Prize, extra: number): Prize {
  if (extra <= 0) return p;
  switch (p.kind) {
    case 'resources':
      return p.ids.length
        ? {
            ...p,
            ids: [...p.ids, ...Array.from({ length: extra }, (_, k) => p.ids[k % p.ids.length]!)],
          }
        : p;
    case 'stat':
    case 'caps':
      return { ...p, n: p.n + extra };
    default:
      return p;
  }
}

function bank(s: CairnStackerState): CairnStackerState {
  const id = current(s.turns);
  if (!id || !s.pot) return s;
  let w = addPrize(s.wins[id] ?? {}, s.pot);
  if (s.potSize === 'big') {
    const stones = s.rows[s.rows.length - 1]?.width ?? 0;
    w = addPrize(w, { kind: 'item', item: 'ofTier', quality: bigItemQuality(stones) });
  }
  if (s.topItem) w = addPrize(w, { kind: 'item', item: 'any' });
  return { ...s, wins: { ...s.wins, [id]: w } };
}

/** Drop the sliding row (a press). */
export function drop(s: CairnStackerState): CairnStackerState {
  if (s.over || !playing(s.turns) || s.phase !== 'slide') return s;
  const { x, width } = s.moving;
  const below = s.rows[s.rows.length - 1];
  const left = below ? Math.max(x, below.left) : x;
  const right = below ? Math.min(x + width, below.left + below.width) : x + width;
  const kept = right - left;
  const row = s.rows.length;
  const fallen = [...s.fallen];
  for (let c = x; c < x + width; c++) {
    if (c < left || c >= right) fallen.push({ left: c, width: 1, row, at: s.time });
  }
  if (kept <= 0) return { ...s, fallen, phase: 'fell', phaseTime: 0, pot: null, potSize: null };
  const rows = [...s.rows, { left, width: kept }];
  const size = prizeAt(rows.length);
  const rng: RngState = [...s.rng];
  if (size) {
    const pot = widen(rollPrize(rng, size, s.tier, s.pool), CS.perStone * kept);
    const topItem = size === 'big' && nextFloat(rng) < CS.topItem[s.tier];
    const out = { ...s, rows, fallen, rng, pot, potSize: size, topItem, phaseTime: 0 };
    return size === 'big' ? bank({ ...out, phase: 'top' }) : { ...out, phase: 'offer' };
  }
  const speed = 1 / s.moving.stepSec;
  return {
    ...s,
    rows,
    fallen,
    moving: startRow(kept, speed * CS.faster, rows.length % 2 === 0),
  };
}

/** Take the pot and stop. */
export function take(s: CairnStackerState): CairnStackerState {
  if (s.over || s.phase !== 'offer') return s;
  return { ...bank(s), phase: 'took', phaseTime: 0 };
}

/** Keep stacking for the next prize (double or nothing). */
export function keepGoing(s: CairnStackerState): CairnStackerState {
  if (s.over || s.phase !== 'offer') return s;
  const top = s.rows[s.rows.length - 1]!;
  const speed = 1 / s.moving.stepSec;
  return {
    ...s,
    phase: 'slide',
    phaseTime: 0,
    moving: startRow(top.width, speed * CS.faster, s.rows.length % 2 === 0),
  };
}

export function tick(s0: CairnStackerState, dt: number): CairnStackerState {
  if (s0.over) return s0;
  const s = {
    ...s0,
    time: s0.time + dt,
    turns: tickTurns(s0.turns, dt),
    phaseTime: s0.phaseTime + dt,
  };
  if (!playing(s.turns)) return s;
  if (s.phase === 'fell' || s.phase === 'top' || s.phase === 'took') {
    return s.phaseTime >= 1.4 ? nextTurn(s) : s;
  }
  if (s.phase !== 'slide') return s;
  let { x, dir, t } = s.moving;
  t += dt;
  while (t >= s.moving.stepSec) {
    t -= s.moving.stepSec;
    if (x + dir < 0 || x + dir + s.moving.width > CS.cols) dir = -dir as 1 | -1;
    x += dir;
  }
  return { ...s, moving: { ...s.moving, x, dir, t } };
}

export const result = (s: CairnStackerState): MinigameResult => winsResult(s.turns.order, s.wins);
