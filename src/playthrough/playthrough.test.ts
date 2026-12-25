/**
 * The game plays itself (91-final-clean-up.md, section 7): three hikes of
 * every kind, from the first morning to the summit or the end of the party.
 * `npm run playthrough -- --hikes 2000` plays as many as you like, and
 * `npm run playthrough -- --seed 42` plays one again.
 */
import { describe, expect, it } from 'vitest';
import { lineOf, playHike } from './hike';
import { KINDS } from './plan';

const EACH = 3;

describe('the game plays itself', () => {
  for (const [i, kind] of KINDS.entries()) {
    it(`${kind}: ${EACH} hikes`, () => {
      for (let n = 0; n < EACH; n++) {
        const r = playHike(i + n * KINDS.length);
        expect(r.problem && `${lineOf(r)}\n${r.problem}\n${r.last?.join('\n')}`).toBeUndefined();
      }
    });
  }

  it('the same seed plays the same hike', () => {
    const [a, b] = [playHike(5), playHike(5)];
    expect(a).toEqual(b);
  });
});
