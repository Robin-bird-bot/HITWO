import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { blipRate, typeLine } from './typewriter';

const S = BALANCE.ui.overhaul.station;

describe('rangers talk like Undertale (36-phase-12b.md, section 15)', () => {
  it('types a letter every letterMs, pausing after . ! ? … and a comma', () => {
    const { letters, ms } = typeLine('Hi, you. Ok!', 32);
    expect(letters.map((l) => l.at)).toEqual([
      0, // H
      32, // i
      64, // ,
      64 + 32 + S.commaMs, // space
      ...[1, 2, 3, 4].map((k) => 64 + 32 + S.commaMs + 32 * k), // y o u .
      64 + 32 + S.commaMs + 32 * 5 + S.stopMs, // space
      64 + 32 + S.commaMs + 32 * 6 + S.stopMs, // O
      64 + 32 + S.commaMs + 32 * 7 + S.stopMs, // k
      64 + 32 + S.commaMs + 32 * 8 + S.stopMs, // !
    ]);
    // Done after the last letter's pause.
    expect(ms).toBe(32 * 12 + S.commaMs + 2 * S.stopMs);
    expect([S.stopMs, S.commaMs]).toEqual([170, 90]);
    expect(typeLine('Oh…', 62).ms).toBe(62 * 3 + S.stopMs);
  });

  it('blips every 2 letters, never on spaces or punctuation', () => {
    const text = 'Ab cd, e!';
    const { letters } = typeLine(text, 30);
    const blips = Array.from(text).filter((_, i) => letters[i]!.blip);
    // Letters A b c d e: the 1st, 3rd and 5th blip.
    expect(blips).toEqual(['A', 'c', 'e']);
    expect(S.blipEvery).toBe(2);
    expect(typeLine('  ... !!', 30).letters.some((l) => l.blip)).toBe(false);
  });

  it('jitters each blip’s pitch by up to ±4%, around the ranger’s own rate', () => {
    expect(blipRate(1, 0)).toBeCloseTo(0.96);
    expect(blipRate(1, 1)).toBeCloseTo(1.04);
    expect(blipRate(0.9, 0.5)).toBeCloseTo(0.9);
    for (const r of [0.1, 0.3, 0.7, 0.99]) {
      expect(Math.abs(blipRate(0.9, r) / 0.9 - 1)).toBeLessThanOrEqual(S.blipJitter + 1e-9);
    }
  });
});
