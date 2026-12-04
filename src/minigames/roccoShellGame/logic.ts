/**
 * Rocco's Shell Game (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.1): Raccoon Shuffle in reverse, with double or nothing. An
 * opportunity.
 *
 * - One hiker at a time, in line order.
 * - **The show:** Rocco puts a prize under one bin (a medium prize at the
 *   tier: resources, or from Tier II sometimes Energy or Appetite), and
 *   the lids come down.
 * - **The shuffle:** two bins swap places at a time, faster as it goes.
 * - **The pick:** the right bin wins the prize into the hiker's pot; then
 *   TAKE IT, or DOUBLE OR NOTHING: a harder shuffle for twice the pot. A
 *   wrong pick loses the pot (never anything of the hiker's own).
 * - At most [3] doubles (×8); after the last one the pot is taken.
 *
 * Pure and seeded. Bins keep their ids; `slotOf` says where each one is.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, doubled, rollPrize, winsResult, type Prize } from '../prizes/prizes';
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

const RS = BALANCE.minigames.roccoShellGame;

export interface Swap {
  /** The two slots whose bins trade places. */
  a: number;
  b: number;
  /** When it starts (seconds into the shuffle) and how long it takes. */
  at: number;
  sec: number;
}

export type Stage = 'show' | 'shuffle' | 'pick' | 'reveal' | 'choose';

export interface ShellGameState {
  tier: Tier;
  pool: readonly string[];
  bins: number;
  turns: Turns;
  stage: Stage;
  /** Seconds into the current stage. */
  stageTime: number;
  /** What this round is for, and which bin it's under. */
  prize: Prize;
  prizeBin: number;
  /** Each bin's slot before the shuffle, and the swaps. */
  startSlots: number[];
  swaps: Swap[];
  /** The pot won so far (null before the first right pick). */
  pot: Prize | null;
  doubles: number;
  /** The slot picked, and whether it was right. */
  picked: number | null;
  right: boolean | null;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

const shuffleSec = (s: ShellGameState): number =>
  s.swaps.length ? s.swaps.at(-1)!.at + s.swaps.at(-1)!.sec : 0;

/** Each bin's slot after the swaps that have finished by `t` seconds into the shuffle. */
export function slotsAt(s: Pick<ShellGameState, 'startSlots' | 'swaps'>, t = Infinity): number[] {
  const slots = [...s.startSlots];
  for (const w of s.swaps) {
    if (w.at + w.sec > t) break;
    const x = slots.indexOf(w.a);
    const y = slots.indexOf(w.b);
    slots[x] = w.b;
    slots[y] = w.a;
  }
  return slots;
}

/** Where a bin is drawn (slot units, and a lift 0–1 for the arc) `t` seconds into the shuffle. */
export function binPlace(
  s: Pick<ShellGameState, 'startSlots' | 'swaps'>,
  bin: number,
  t: number,
): { slot: number; lift: number } {
  const slots = slotsAt(s, t);
  const from = slots[bin]!;
  const moving = s.swaps.find(
    (w) => t >= w.at && t < w.at + w.sec && (w.a === from || w.b === from),
  );
  if (!moving) return { slot: from, lift: 0 };
  const k = (t - moving.at) / moving.sec;
  const ease = k * k * (3 - 2 * k);
  const to = from === moving.a ? moving.b : moving.a;
  // One goes over the top, the other underneath.
  return { slot: from + (to - from) * ease, lift: Math.sin(Math.PI * k) * (from < to ? 1 : -1) };
}

function makeSwaps(s: ShellGameState, rng: RngState): Swap[] {
  const t = RS.tiers[s.tier];
  const n = t.swaps + s.doubles * RS.double.swaps;
  const speed = RS.double.faster ** s.doubles;
  const out: Swap[] = [];
  let at = 0;
  for (let k = 0; k < n; k++) {
    const share = n > 1 ? k / (n - 1) : 0;
    const sec = (t.swapSec[0] + (t.swapSec[1] - t.swapSec[0]) * share) * speed;
    const a = int(rng, 0, s.bins - 1);
    const b = (a + 1 + int(rng, 0, s.bins - 2)) % s.bins;
    out.push({ a: Math.min(a, b), b: Math.max(a, b), at, sec });
    at += sec;
  }
  return out;
}

function startRound(s: ShellGameState, prize: Prize): ShellGameState {
  const rng: RngState = [...s.rng];
  const next = {
    ...s,
    stage: 'show' as const,
    stageTime: 0,
    prize,
    prizeBin: int(rng, 0, s.bins - 1),
    startSlots: Array.from({ length: s.bins }, (_, k) => k),
    picked: null,
    right: null,
  };
  return { ...next, swaps: makeSwaps(next, rng), rng };
}

function startTurn(s: ShellGameState): ShellGameState {
  const rng: RngState = [...s.rng];
  const prize = rollPrize(rng, 'medium', s.tier, s.pool);
  return startRound({ ...s, rng, pot: null, doubles: 0 }, prize);
}

export function newShellGame(
  options: { tier: Tier; pool: readonly string[]; bins?: number },
  order: readonly string[],
  seed: number,
): ShellGameState {
  const s: ShellGameState = {
    tier: options.tier,
    pool: options.pool,
    bins: options.bins ?? RS.tiers[options.tier].bins,
    turns: newTurns(order),
    stage: 'show',
    stageTime: 0,
    prize: { kind: 'nothing' },
    prizeBin: 0,
    startSlots: [],
    swaps: [],
    pot: null,
    doubles: 0,
    picked: null,
    right: null,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
  return s.over ? s : startTurn(s);
}

function finishTurn(s: ShellGameState, take: boolean): ShellGameState {
  const id = current(s.turns)!;
  const wins = take && s.pot ? { ...s.wins, [id]: addPrize(s.wins[id] ?? {}, s.pot) } : s.wins;
  const turns = endTurn(s.turns, true);
  const next = { ...s, wins, turns, pot: null };
  if (allDone(turns)) return { ...next, over: true };
  return startTurn(next);
}

/** Picks the bin in a slot. */
export function pickSlot(s: ShellGameState, slot: number): ShellGameState {
  if (s.over || !playing(s.turns) || s.stage !== 'pick' || slot < 0 || slot >= s.bins) return s;
  const right = slotsAt(s)[s.prizeBin] === slot;
  return { ...s, stage: 'reveal', stageTime: 0, picked: slot, right };
}

/** Takes the pot and ends the turn. */
export const takeIt = (s: ShellGameState): ShellGameState =>
  s.stage === 'choose' ? finishTurn(s, true) : s;

/** Double or nothing: a harder shuffle for twice the pot. */
export function doubleIt(s: ShellGameState): ShellGameState {
  if (s.stage !== 'choose' || !s.pot || s.doubles >= RS.doubles) return s;
  return startRound({ ...s, doubles: s.doubles + 1 }, doubled(s.pot));
}

export function tick(s0: ShellGameState, dt: number): ShellGameState {
  if (s0.over) return s0;
  const s: ShellGameState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const t = s.stageTime + dt;
  if (s.stage === 'show' && t >= RS.showSec) return { ...s, stage: 'shuffle', stageTime: 0 };
  if (s.stage === 'shuffle' && t >= shuffleSec(s)) return { ...s, stage: 'pick', stageTime: 0 };
  if (s.stage === 'reveal' && t >= RS.revealSec) {
    if (!s.right) return finishTurn(s, false);
    const won = { ...s, pot: s.prize };
    return s.doubles >= RS.doubles
      ? finishTurn(won, true)
      : { ...won, stage: 'choose', stageTime: 0 };
  }
  return { ...s, stageTime: t };
}

export const result = (s: ShellGameState): MinigameResult => winsResult(s.turns.order, s.wins);

/** The bot's guess: right most of the time, worse with more swaps. */
export const botRightChance = (s: ShellGameState): number =>
  Math.max(0.35, 0.95 - s.swaps.length * 0.04);
