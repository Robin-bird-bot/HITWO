import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { raccoonCardsBot } from './bot';
import {
  cardsLeft,
  deckLeft,
  guess,
  newRaccoonCards,
  result,
  takeIt,
  tick,
  type RaccoonCardsState,
} from './logic';

const RC = BALANCE.minigames.raccoonCards;

const POOL = ['wood'];
const settle = (s: RaccoonCardsState) => {
  for (let i = 0; i < 40 && s.phase === 'flip'; i++) s = tick(s, 0.05);
  return s;
};
/** Rig the next card. */
const rig = (s: RaccoonCardsState, value: number): RaccoonCardsState => ({
  ...s,
  deck: [{ value, suit: 'acorn' }, ...s.deck],
});

describe('Raccoon Cards', () => {
  it('a right guess fills the pot, and taking it banks it', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    s = { ...s, card: { value: 3, suit: 'leaf' } };
    s = settle(guess(rig(s, 8), 'higher'));
    expect(s.step).toBe(1);
    expect(s.pot).not.toBeNull();
    s = takeIt(s);
    expect(result(s).wins?.a).not.toEqual({});
  });

  it('a wrong guess loses the pot', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    s = { ...s, card: { value: 3, suit: 'leaf' } };
    s = settle(guess(rig(s, 8), 'higher'));
    s = settle(guess(rig(s, 9), 'lower'));
    expect(s.phase).toBe('lost');
    expect(s.pot).toBeNull();
  });

  it('a tie draws again below Tier III and loses from Tier III', () => {
    let low = newRaccoonCards({ tier: 2 }, ['a'], POOL, 2);
    low = settle(guess(rig({ ...low, card: { value: 5, suit: 'leaf' } }, 5), 'higher'));
    expect(low.phase).toBe('guess');
    expect(low.tie).toBe(true);
    let high = newRaccoonCards({ tier: 3 }, ['a'], POOL, 2);
    high = settle(guess(rig({ ...high, card: { value: 5, suit: 'leaf' } }, 5), 'higher'));
    expect(high.phase).toBe('lost');
  });

  it('four right guesses double the big prize and end the run', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 4);
    for (const v of [2, 9, 1, 10, 3]) {
      if (s.step === 0 && s.phase === 'guess' && v === 2) {
        s = { ...s, card: { value: 2, suit: 'leaf' } };
        continue;
      }
      const g = v > s.card.value ? 'higher' : 'lower';
      s = settle(guess(rig(s, v), g));
    }
    expect(s.phase).toBe('won');
  });

  it('the demo bot plays every hiker through', () => {
    let s = newRaccoonCards({ tier: 3 }, ['a', 'b', 'c'], POOL, 9);
    for (let i = 0; i < 20000 && !s.over; i++) {
      const a = raccoonCardsBot(s);
      if (a === 'take') s = takeIt(s);
      else if (a) s = guess(s, a);
      s = tick(s, 1 / 30);
    }
    expect(s.over).toBe(true);
  });
});

describe('Raccoon Cards: THIS TURN', () => {
  it('starts with the card Rocco turned up', () => {
    const s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    expect(s.history).toEqual([{ card: s.card, guess: null, went: null }]);
  });

  it('adds each card a guess turns up, with the guess and how it went', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    s = {
      ...s,
      card: { value: 4, suit: 'leaf' },
      history: [{ card: { value: 4, suit: 'leaf' }, guess: null, went: null }],
    };
    s = settle(guess(rig(s, 9), 'higher'));
    s = settle(guess(rig(s, 7), 'lower'));
    expect(s.history.map((t) => [t.card.value, t.guess, t.went])).toEqual([
      [4, null, null],
      [9, 'higher', 'right'],
      [7, 'lower', 'right'],
    ]);
    // A wrong guess: the card that lost, marked wrong.
    s = settle(guess(rig(s, 9), 'lower'));
    expect(s.phase).toBe('lost');
    expect(s.history.map((t) => [t.card.value, t.guess, t.went]).at(-1)).toEqual([
      9,
      'lower',
      'wrong',
    ]);
  });

  it('a tie that draws again is neither right nor wrong; from Tier III it loses', () => {
    let low = newRaccoonCards({ tier: 2 }, ['a'], POOL, 2);
    low = settle(guess(rig({ ...low, card: { value: 5, suit: 'leaf' } }, 5), 'higher'));
    expect(low.history.at(-1)).toMatchObject({ guess: 'higher', went: 'tie' });
    let high = newRaccoonCards({ tier: RC.tieLosesFrom as 3 }, ['a'], POOL, 2);
    high = settle(guess(rig({ ...high, card: { value: 5, suit: 'leaf' } }, 5), 'higher'));
    expect(high.history.at(-1)).toMatchObject({ guess: 'higher', went: 'wrong' });
  });

  it('starts again for the next hiker', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a', 'b'], POOL, 2);
    s = { ...s, card: { value: 3, suit: 'leaf' } };
    s = takeIt(settle(guess(rig(s, 8), 'higher')));
    for (let i = 0; i < 400 && !(playing(s.turns) && s.phase === 'guess'); i++) s = tick(s, 0.05);
    expect(s.turns.at).toBe(1);
    expect(s.history).toEqual([{ card: s.card, guess: null, went: null }]);
  });
});

describe('Raccoon Cards: IN THE DECK', () => {
  it('counts each number still in the deck: three of each, less the card turned up', () => {
    const s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    const left = deckLeft(s);
    expect(Object.keys(left).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (let v = 1; v <= RC.high; v++) expect(left[v]).toBe(v === s.card.value ? 2 : 3);
    expect(cardsLeft(s)).toBe(3 * RC.high - 1);
  });

  it('a drawn card leaves the count once it’s shown, not while it flips', () => {
    let s = newRaccoonCards({ tier: 1 }, ['a'], POOL, 2);
    const before = deckLeft(s);
    const v = s.deck[0]!.value;
    s = guess(s, 'higher');
    expect(s.phase).toBe('flip');
    expect(deckLeft(s)).toEqual(before);
    expect(cardsLeft(s)).toBe(3 * RC.high - 1);
    s = settle(s);
    expect(deckLeft(s)[v]).toBe(before[v]! - 1);
    expect(cardsLeft(s)).toBe(3 * RC.high - 2);
  });
});
