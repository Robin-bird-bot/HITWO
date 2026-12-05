import { describe, expect, it } from 'vitest';
import { raccoonCardsBot } from './bot';
import { guess, newRaccoonCards, result, takeIt, tick, type RaccoonCardsState } from './logic';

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
