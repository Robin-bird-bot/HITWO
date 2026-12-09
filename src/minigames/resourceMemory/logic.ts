/**
 * Resource Memory (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.2; 48-hikers-games-and-gallery.md, section 6.8): Memory Puzzle
 * with resources. An opportunity: every match is the hiker's to keep.
 *
 * - One hiker at a time, in line order, each with a new deal.
 * - **The deal:** the tier's pairs of resource cards (the place's
 *   resources), face up for the preview, then face down.
 * - **The shuffle (Tier III+):** after the preview, face down, the cards
 *   swap places a few times where the hiker can follow them.
 * - **A try:** flip two cards. A match stays up and gives the hiker 1 of
 *   that resource (a golden pair, from Tier III, gives 2). A miss stays up
 *   a moment and turns back over.
 * - **Wrong guesses:** the tier allows some (1 at Tier I, 1 more a tier).
 *   A wrong guess with none left ends the turn.
 * - **The dark (Tier IV+):** only what's under the flashlight shows (the
 *   screen's business; the engine only says so).
 * - **The end of a turn:** every pair matched, or a wrong guess too many.
 *   The hiker keeps their matches either way.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { winsResult } from '../prizes/prizes';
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

const RM = BALANCE.minigames.resourceMemory;

export interface MemoryCard {
  /** Which pair it's in (both cards share it). */
  pair: number;
  resource: string;
  golden: boolean;
}

export interface ResourceMemoryOptions {
  tier: Tier;
  /** The resources the cards show (the place's). */
  pool: readonly string[];
  /** Testing: the pairs, wrong guesses allowed, swaps and the dark, instead of the tier's. */
  pairs?: number;
  wrong?: number;
  swaps?: number;
  dark?: boolean;
  /** Custom hikes' Extra Heart: more wrong guesses allowed. */
  extraLives?: number;
}

export interface ResourceMemoryState {
  tier: Tier;
  pairs: number;
  /** Wrong guesses allowed in a turn. */
  wrong: number;
  previewSec: number;
  golden: number;
  /** Swaps after the preview, and whether it's played in the dark. */
  swapCount: number;
  dark: boolean;
  pool: readonly string[];
  turns: Turns;
  cards: MemoryCard[];
  /** Face up in this try (card positions). */
  up: number[];
  /** Matched pairs this turn. */
  matched: number[];
  wrongLeft: number;
  phase: 'preview' | 'shuffle' | 'play' | 'miss';
  /** Seconds left of the preview, the swap under way, or the miss. */
  phaseLeft: number;
  /** This turn's swaps (card positions), and how many are done. */
  swaps: [number, number][];
  swapsDone: number;
  wins: Record<string, Win>;
  /** The last match or miss, for the screen. */
  events: { at: number; kind: 'match' | 'miss'; pos: number[] }[];
  time: number;
  over: boolean;
  rng: RngState;
}

/** A new deal: the pairs (distinct resources while the pool lasts), shuffled; the golden ones picked at random. */
function deal(s: ResourceMemoryState, rng: RngState): MemoryCard[] {
  const picks: string[] = [];
  while (picks.length < s.pairs) picks.push(...shuffle(rng, s.pool));
  const kinds = picks.slice(0, s.pairs);
  const golden = new Set(
    shuffle(
      rng,
      kinds.map((_, k) => k),
    ).slice(0, s.golden),
  );
  const cards = kinds.flatMap((resource, pair) =>
    [0, 1].map(() => ({ pair, resource, golden: golden.has(pair) })),
  );
  return shuffle(rng, cards);
}

/** The swaps: two different cards each time, and never the same two twice in a row. */
function planSwaps(rng: RngState, cards: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  if (cards < 2) return out;
  while (out.length < n) {
    const a = int(rng, 0, cards - 1);
    const b = (a + int(rng, 1, cards - 1)) % cards;
    const last = out.at(-1);
    if (last && Math.min(a, b) === Math.min(...last) && Math.max(a, b) === Math.max(...last))
      continue;
    out.push([a, b]);
  }
  return out;
}

function startTurn(s: ResourceMemoryState): ResourceMemoryState {
  const rng: RngState = [...s.rng];
  const cards = deal(s, rng);
  return {
    ...s,
    cards,
    up: [],
    matched: [],
    wrongLeft: s.wrong,
    phase: 'preview',
    phaseLeft: s.previewSec,
    swaps: planSwaps(rng, cards.length, s.swapCount),
    swapsDone: 0,
    rng,
  };
}

export function newResourceMemory(
  options: ResourceMemoryOptions,
  order: readonly string[],
  seed: number,
): ResourceMemoryState {
  const t = RM.tiers[options.tier];
  const s: ResourceMemoryState = {
    tier: options.tier,
    pairs: options.pairs ?? t.pairs,
    wrong: Math.max(0, options.wrong ?? t.wrong) + (options.extraLives ?? 0),
    previewSec: t.previewSec,
    golden: t.golden,
    swapCount: Math.max(0, options.swaps ?? t.swaps),
    dark: options.dark ?? t.dark,
    pool: options.pool.length ? options.pool : ['wood'],
    turns: newTurns(order),
    cards: [],
    up: [],
    matched: [],
    wrongLeft: 0,
    phase: 'preview',
    phaseLeft: 0,
    swaps: [],
    swapsDone: 0,
    wins: {},
    events: [],
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
  return s.over ? s : startTurn(s);
}

function finishTurn(s: ResourceMemoryState): ResourceMemoryState {
  const turns = endTurn(s.turns, true);
  const next = { ...s, turns, up: [] };
  if (allDone(turns)) return { ...next, over: true };
  return startTurn(next);
}

/** Whether a card is face up now (matched, in this try, or in the preview). */
export const faceUp = (s: ResourceMemoryState, pos: number): boolean =>
  s.phase === 'preview' || s.up.includes(pos) || s.matched.includes(s.cards[pos]?.pair ?? -1);

/** The swap under way, and how far along it is (0 to 1). */
export function swapping(s: ResourceMemoryState): { a: number; b: number; k: number } | null {
  if (s.phase !== 'shuffle') return null;
  const swap = s.swaps[s.swapsDone];
  if (!swap) return null;
  return { a: swap[0], b: swap[1], k: Math.min(1, Math.max(0, 1 - s.phaseLeft / RM.swapSec)) };
}

/** Flips a card. */
export function flip(s: ResourceMemoryState, pos: number): ResourceMemoryState {
  if (s.over || !playing(s.turns) || s.phase !== 'play') return s;
  const card = s.cards[pos];
  if (!card || faceUp(s, pos)) return s;
  const up = [...s.up, pos];
  if (up.length < 2) return { ...s, up };
  const [a, b] = up.map((p) => s.cards[p]!);
  const recent = s.events.filter((e) => s.time - e.at < 2);
  if (a!.pair !== b!.pair) {
    // A wrong guess: one of the allowed ones, or (none left) the end of the turn.
    return {
      ...s,
      up,
      phase: 'miss',
      phaseLeft: RM.missSec,
      wrongLeft: s.wrongLeft - 1,
      events: [...recent, { at: s.time, kind: 'miss', pos: up }],
    };
  }
  const id = current(s.turns)!;
  const mine = s.wins[id] ?? {};
  const n = a!.golden ? 2 : 1;
  const won: Win = {
    ...mine,
    resources: [...(mine.resources ?? []), ...Array.from({ length: n }, () => a!.resource)],
  };
  const out: ResourceMemoryState = {
    ...s,
    up: [],
    matched: [...s.matched, a!.pair],
    wins: { ...s.wins, [id]: won },
    events: [...recent, { at: s.time, kind: 'match', pos: up }],
  };
  return out.matched.length >= s.pairs ? finishTurn(out) : out;
}

/** The swaps, one after another; then play. */
function shuffleStep(s: ResourceMemoryState, dt: number): ResourceMemoryState {
  let left = s.phaseLeft - dt;
  let cards = s.cards;
  let done = s.swapsDone;
  while (left <= 0 && done < s.swaps.length) {
    const [a, b] = s.swaps[done]!;
    cards = cards.map((c, k) => (k === a ? cards[b]! : k === b ? cards[a]! : c));
    done++;
    left += RM.swapSec;
  }
  if (done >= s.swaps.length) return { ...s, cards, swapsDone: done, phase: 'play', phaseLeft: 0 };
  return { ...s, cards, swapsDone: done, phaseLeft: left };
}

export function tick(s0: ResourceMemoryState, dt: number): ResourceMemoryState {
  if (s0.over) return s0;
  const s: ResourceMemoryState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns) || s.phase === 'play') return s;
  if (s.phase === 'shuffle') return shuffleStep(s, dt);
  const left = s.phaseLeft - dt;
  if (left > 0) return { ...s, phaseLeft: left };
  if (s.phase === 'preview')
    return s.swaps.length
      ? { ...s, phase: 'shuffle', phaseLeft: RM.swapSec }
      : { ...s, phase: 'play', phaseLeft: 0 };
  // A miss turns back over; a wrong guess with none left ends the turn.
  const back = { ...s, phase: 'play' as const, phaseLeft: 0, up: [] };
  return back.wrongLeft < 0 ? finishTurn(back) : back;
}

/** How many of a hiker's resources they've matched so far. */
export const matchedCount = (s: ResourceMemoryState, id: string): number =>
  s.wins[id]?.resources?.length ?? 0;

export const result = (s: ResourceMemoryState): MinigameResult => winsResult(s.turns.order, s.wins);

/** The grid for a number of cards: columns and rows. */
export function gridFor(cards: number): { cols: number; rows: number } {
  const rows = cards <= 12 ? 3 : 4;
  return { cols: Math.ceil(cards / rows), rows };
}
