/**
 * Raccoon Cards (docs/design/48-hikers-games-and-gallery.md, section 9.2):
 * an opportunity. Rocco deals trail cards; guess whether the next is higher
 * or lower.
 *
 * - **A deck of 30:** 1 to 10 in three suits (pinecone, acorn, leaf),
 *   shuffled for each hiker. Rocco turns the first card up.
 * - **Guess HIGHER or LOWER.** Right, and the pot climbs: a small prize,
 *   then medium, then big, then the big one doubled (the most). After any
 *   right guess, TAKE THE POT, or guess again: double or nothing.
 * - **Wrong, and the pot's gone.** A tie draws again below Tier III; from
 *   Tier III a tie loses.
 * - One run each, in line order; each hiker keeps their own winnings.
 * - The screen shows THIS TURN's cards with the guesses between them
 *   (`history`), and how many of each number are still in the deck
 *   (`deckLeft`), from 50-gallery-mode-fixes-and-new-looks.md, section 10.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  addPrize,
  doubled,
  rollPrize,
  winsResult,
  type Prize,
  type PrizeSize,
} from '../prizes/prizes';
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

const RC = BALANCE.minigames.raccoonCards;

export type Suit = 'pinecone' | 'acorn' | 'leaf';
export const SUITS: readonly Suit[] = ['pinecone', 'acorn', 'leaf'];
export interface Card {
  value: number;
  suit: Suit;
}
export type Guess = 'higher' | 'lower';
export type Phase = 'guess' | 'flip' | 'lost' | 'took' | 'won';

/** A card turned up this turn, with the guess that turned it up (none for the first). */
export interface Turned {
  card: Card;
  guess: Guess | null;
  /** How that guess went; a tie that drew again (below Tier III) is neither. */
  went: 'right' | 'wrong' | 'tie' | null;
}

export interface RaccoonCardsState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  deck: Card[];
  card: Card;
  next: Card | null;
  guess: Guess | null;
  /** Right guesses this run. */
  step: number;
  pot: Prize | null;
  phase: Phase;
  phaseTime: number;
  /** A tie that drew again (for the screen). */
  tie: boolean;
  /** This turn's cards, in order: the first one dealt, then each one a guess turned up. */
  history: Turned[];
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

const STEP_SIZE: readonly PrizeSize[] = ['small', 'medium', 'big'];

function freshDeck(rng: RngState): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) for (let v = 1; v <= RC.high; v++) cards.push({ value: v, suit });
  return shuffle(rng, cards);
}

function deal(s: RaccoonCardsState): RaccoonCardsState {
  const rng: RngState = [...s.rng];
  const deck = freshDeck(rng);
  return {
    ...s,
    rng,
    deck: deck.slice(1),
    card: deck[0]!,
    next: null,
    guess: null,
    step: 0,
    pot: null,
    phase: 'guess',
    phaseTime: 0,
    tie: false,
    history: [{ card: deck[0]!, guess: null, went: null }],
  };
}

export function newRaccoonCards(
  options: { tier: Tier },
  order: readonly string[],
  pool: readonly string[],
  seed: number,
): RaccoonCardsState {
  const base: RaccoonCardsState = {
    tier: options.tier,
    pool,
    turns: newTurns(order),
    deck: [],
    card: { value: 1, suit: 'pinecone' },
    next: null,
    guess: null,
    step: 0,
    pot: null,
    phase: 'guess',
    phaseTime: 0,
    tie: false,
    history: [],
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
  return deal(base);
}

/** How many cards left in the deck would make a guess right (for the bot and the odds). */
export function odds(s: RaccoonCardsState, g: Guess): number {
  if (!s.deck.length) return 0;
  const n = s.deck.filter((c) =>
    g === 'higher' ? c.value > s.card.value : c.value < s.card.value,
  ).length;
  return n / s.deck.length;
}

export function guess(s: RaccoonCardsState, g: Guess): RaccoonCardsState {
  if (s.over || !playing(s.turns) || s.phase !== 'guess' || !s.deck.length) return s;
  return {
    ...s,
    guess: g,
    next: s.deck[0]!,
    deck: s.deck.slice(1),
    phase: 'flip',
    phaseTime: 0,
    tie: false,
  };
}

function bank(s: RaccoonCardsState): RaccoonCardsState {
  const id = current(s.turns);
  if (!id || !s.pot) return s;
  return { ...s, wins: { ...s.wins, [id]: addPrize(s.wins[id] ?? {}, s.pot) } };
}

export function takeIt(s: RaccoonCardsState): RaccoonCardsState {
  if (s.over || s.phase !== 'guess' || !s.pot) return s;
  return { ...bank(s), phase: 'took', phaseTime: 0 };
}

function reveal(s: RaccoonCardsState): RaccoonCardsState {
  const next = s.next!;
  const turned = (went: Turned['went']): Turned[] => [
    ...s.history,
    { card: next, guess: s.guess, went },
  ];
  if (next.value === s.card.value) {
    if (s.tier < RC.tieLosesFrom)
      return {
        ...s,
        card: next,
        next: null,
        guess: null,
        phase: 'guess',
        phaseTime: 0,
        tie: true,
        history: turned('tie'),
      };
    return { ...s, pot: null, phase: 'lost', phaseTime: 0, history: turned('wrong') };
  }
  const right = s.guess === 'higher' ? next.value > s.card.value : next.value < s.card.value;
  if (!right) return { ...s, pot: null, phase: 'lost', phaseTime: 0, history: turned('wrong') };
  const step = s.step + 1;
  const rng: RngState = [...s.rng];
  const pot =
    step <= STEP_SIZE.length
      ? rollPrize(rng, STEP_SIZE[step - 1]!, s.tier, s.pool)
      : doubled(s.pot!);
  const out = {
    ...s,
    rng,
    step,
    pot,
    card: next,
    next: null,
    guess: null,
    phaseTime: 0,
    history: turned('right'),
  };
  return step >= RC.steps ? { ...bank(out), phase: 'won' } : { ...out, phase: 'guess' };
}

function nextTurn(s: RaccoonCardsState): RaccoonCardsState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return deal({ ...s, turns });
}

export function tick(s0: RaccoonCardsState, dt: number): RaccoonCardsState {
  if (s0.over) return s0;
  const s = {
    ...s0,
    time: s0.time + dt,
    turns: tickTurns(s0.turns, dt),
    phaseTime: s0.phaseTime + dt,
  };
  if (!playing(s.turns)) return s;
  if (s.phase === 'flip' && s.phaseTime >= RC.flipSec) return reveal(s);
  if ((s.phase === 'lost' || s.phase === 'took' || s.phase === 'won') && s.phaseTime >= 1.5)
    return nextTurn(s);
  return s;
}

export const result = (s: RaccoonCardsState): MinigameResult => winsResult(s.turns.order, s.wins);

/**
 * The cards still in the deck: the deck, and the card being flipped until
 * it's shown (so the screen doesn't give it away).
 */
type DeckView = Pick<RaccoonCardsState, 'deck' | 'next' | 'phase'>;
const unseen = (s: DeckView): readonly Card[] =>
  s.phase === 'flip' && s.next ? [s.next, ...s.deck] : s.deck;

/** How many cards are left in the deck ({n} LEFT). */
export const cardsLeft = (s: DeckView): number => unseen(s).length;

/** IN THE DECK: how many of each number, 1 to 10, are still in the deck (up to one per suit). */
export function deckLeft(s: DeckView): Record<number, number> {
  const left: Record<number, number> = {};
  for (let v = 1; v <= RC.high; v++) left[v] = 0;
  for (const c of unseen(s)) left[c.value] = (left[c.value] ?? 0) + 1;
  return left;
}
