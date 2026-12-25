/** Traildle on every screen (docs/design/88-minigames-online.md, sections 6 and 9). */
import { describe, expect, it } from 'vitest';
import { sharedTable } from '../../test/sharedTable';
import {
  giveGuesses,
  guessesLeft,
  newTraildle,
  splitGuesses,
  submit,
  TRAILDLE_RULES as RULES,
} from './logic';

const shares = (guesses: number, seats: number[]) =>
  Object.values(splitGuesses(guesses, seats)).map((x) => x.of);
const game = (seats: number[], order = ['ana', 'bo']) =>
  newTraildle({ tier: 2, signs: 4, timer: 'on', seats }, order, 5);
const wrong = (code: readonly number[]) => code.map((d) => (d + 1) % 10);

describe('Traildle together', () => {
  it('splits the guesses evenly, with what’s left over to the first players', () => {
    expect(shares(6, [0, 1])).toEqual([3, 3]);
    expect(shares(6, [0, 1, 2])).toEqual([2, 2, 2]);
    expect(shares(7, [0, 1])).toEqual([4, 3]);
    expect(shares(7, [0, 1, 2, 3])).toEqual([2, 2, 2, 1]);
  });

  it('answers every guess on both boards, whoever made it', () => {
    const t = sharedTable(game([0, 1]), RULES, [0, 1]);
    const code = t.sims[0]!.now().boards[0]!.code;
    t.act(1, { k: 'guess', guess: [...code] });
    t.run(4);
    for (const s of t.sims) {
      expect(s.now().boards.map((b) => b.rows.length)).toEqual([1, 1]);
      expect(s.now().boards[0]!.solved).toBe(true);
      expect(s.now().shares![1]!.used).toBe(1);
      expect(s.now().shares![0]!.used).toBe(0);
    }
  });

  it('a player with none left can’t guess, and someone looking on never could', () => {
    let s = game([0, 1]);
    const bad = wrong(s.boards[0]!.code);
    const mine = guessesLeft(s, 0);
    for (let k = 0; k < mine; k++) s = submit(s, bad, 0);
    expect(guessesLeft(s, 0)).toBe(0);
    expect(submit(s, bad, 0)).toBe(s);
    expect(submit(s, bad, 3)).toBe(s);
    expect(s.phase).toBe('playing');
    const theirs = guessesLeft(s, 1);
    for (let k = 0; k < theirs; k++) s = submit(s, bad, 1);
    expect(s.phase).toBe('pairDone');
  });

  it('gives the guesses of someone who’s gone to the others', () => {
    const s = submit(game([0, 1, 2]), wrong(game([0, 1, 2]).boards[0]!.code), 1);
    const after = giveGuesses(s, 1);
    expect(guessesLeft(after, 1)).toBe(0);
    expect(guessesLeft(after, 0) + guessesLeft(after, 2)).toBe(s.guessesAllowed - 1);
    expect(giveGuesses(after, 1)).toBe(after);
  });

  it('splits each pair’s own guesses again, and ends the same everywhere', () => {
    const t = sharedTable(game([0, 1], ['ana', 'bo', 'cy']), RULES, [0, 1]);
    for (let k = 0; k < 40 && !RULES.over(t.sims[0]!.now()); k++) {
      const s = t.sims[k % 2]!.now();
      if (s.phase === 'pairDone') t.act(k % 2, { k: 'next' });
      else t.act(k % 2, { k: 'guess', guess: wrong(s.boards[0]!.code) });
      t.run(4);
    }
    expect(t.sims[0]!.now().phase).toBe('over');
    expect(t.sims[0]!.now().results).toEqual({ ana: 'failed', bo: 'failed', cy: 'failed' });
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
  });
});
