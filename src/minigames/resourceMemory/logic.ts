/**
 * Resource Memory (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.2): Memory Puzzle with resources, and lives. An opportunity:
 * every match is the hiker's to keep.
 *
 * - One hiker at a time, in line order, each with a new deal.
 * - **The deal:** the tier's pairs of resource cards (the place's
 *   resources), face up for the preview, then face down.
 * - **A try:** flip two cards. A match stays up and gives the hiker 1 of
 *   that resource (a golden pair, from Tier III, gives 2). A miss stays up
 *   a moment, turns back over and costs a life.
 * - **The end of a turn:** every pair matched, or no lives left. The hiker
 *   keeps their matches either way.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { seedRng, shuffle } from '../../engine/rng';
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
  /** Testing: the pairs and lives, instead of the tier's. */
  pairs?: number;
  lives?: number;
}

export interface ResourceMemoryState {
  tier: Tier;
  pairs: number;
  lives: number;
  previewSec: number;
  golden: number;
  pool: readonly string[];
  turns: Turns;
  cards: MemoryCard[];
  /** Face up in this try (card positions). */
  up: number[];
  /** Matched pairs this turn. */
  matched: number[];
  livesLeft: number;
  phase: 'preview' | 'play' | 'miss';
  /** Seconds left of the preview or the miss. */
  phaseLeft: number;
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

function startTurn(s: ResourceMemoryState): ResourceMemoryState {
  const rng: RngState = [...s.rng];
  return {
    ...s,
    cards: deal(s, rng),
    up: [],
    matched: [],
    livesLeft: s.lives,
    phase: 'preview',
    phaseLeft: s.previewSec,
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
    lives: options.lives ?? t.lives,
    previewSec: t.previewSec,
    golden: t.golden,
    pool: options.pool.length ? options.pool : ['wood'],
    turns: newTurns(order),
    cards: [],
    up: [],
    matched: [],
    livesLeft: 0,
    phase: 'preview',
    phaseLeft: 0,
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
    return {
      ...s,
      up,
      phase: 'miss',
      phaseLeft: RM.missSec,
      livesLeft: s.livesLeft - 1,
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

export function tick(s0: ResourceMemoryState, dt: number): ResourceMemoryState {
  if (s0.over) return s0;
  const s: ResourceMemoryState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns) || s.phase === 'play') return s;
  const left = s.phaseLeft - dt;
  if (left > 0) return { ...s, phaseLeft: left };
  if (s.phase === 'preview') return { ...s, phase: 'play', phaseLeft: 0 };
  // A miss turns back over; out of lives ends the turn.
  const back = { ...s, phase: 'play' as const, phaseLeft: 0, up: [] };
  return back.livesLeft <= 0 ? finishTurn(back) : back;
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
