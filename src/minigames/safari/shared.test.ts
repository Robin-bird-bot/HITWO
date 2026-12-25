/** Safari with the questions split between the players (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { safariBot } from './bot';
import {
  canGuess,
  guesser,
  newSafari,
  question,
  result,
  SAFARI_RULES as RULES,
  type SafariState,
} from './logic';

const SEATS = { ana: 0, abe: 0, bo: 1, cy: 2 };
const game = (seed = 4, tier: 1 | 3 = 3) =>
  newSafari({ tier, seats: SEATS }, ['ana', 'abe', 'bo', 'cy'], seed);
/** The question's up. */
const asked = (s: SafariState): SafariState => ({ ...s, phase: 'question' });
const signs = (s: SafariState) => {
  const q = question(s)!;
  const right = q.signs.findIndex((x) => x.label === q.answer);
  return { right, wrong: q.signs.findIndex((_, k) => k !== right && !s.crossed.includes(k)) };
};
const seatOf = (s: SafariState) => SEATS[guesser(s) as 'ana'];

describe('Safari together', () => {
  it('goes round the players, and only the guesser’s player can answer', () => {
    let s = asked(game());
    expect(s.order).toEqual(['ana', 'bo', 'cy', 'abe']);
    expect(guesser(s)).toBe('ana');
    for (const seat of [1, 2, 3]) {
      expect(canGuess(s, seat)).toBe(false);
      expect(RULES.act(s, { sign: signs(s).right }, seat)).toBe(s);
    }
    s = RULES.act(s, { sign: signs(s).wrong }, 0);
    expect(s.passed).toEqual({ ana: false });
    expect(guesser(s)).toBe('bo');
    expect(RULES.act(s, { sign: signs(s).right }, 0)).toBe(s);
  });

  it('question 2 is the next player’s', () => {
    let s = asked(game());
    expect(s.questions).toHaveLength(2);
    s = RULES.act(s, { sign: signs(s).right }, 0);
    expect(s.q).toBe(1);
    expect(seatOf(s)).toBe(1);
    // A right answer there passes everyone after them, as on one device.
    s = RULES.act(s, { sign: signs(s).right }, 1);
    expect(s.phase).toBe('done');
    expect(result(s).safe).toEqual(['ana', 'bo', 'cy', 'abe']);
  });

  it('nobody can answer while the animals are still coming', () => {
    const t = sharedTable(game(), RULES, [0, 5]);
    t.run(60);
    const before = t.sims[0]!.now();
    t.act(0, { sign: 0 });
    expect(t.sims[0]!.now()).toEqual(before);
    t.run(Math.ceil(before.run.watchSec / RULES.sec));
    for (const s of t.sims) expect(s.now().phase).toBe('question');
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const seed of [1, 2, 3]) {
      const ends = playShared(game(seed), RULES, safariBot, { sec: 90, seed });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(Object.keys(ends[0]!.passed).sort()).toEqual(['abe', 'ana', 'bo', 'cy']);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });

  it('one device: the line as it stands, and anyone taps', () => {
    const s = asked(newSafari({ tier: 3 }, ['ana', 'abe', 'bo'], 4));
    expect(s.seats).toBeUndefined();
    expect(s.order).toEqual(['ana', 'abe', 'bo']);
    expect(guesser(RULES.act(s, { sign: signs(s).wrong }, 0))).toBe('abe');
  });
});
