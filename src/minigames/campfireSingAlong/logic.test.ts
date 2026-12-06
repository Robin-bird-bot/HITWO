import { describe, expect, it } from 'vitest';
import { TEST_MANIFEST } from '../../audio/testManifest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { singAlongBot } from './bot';
import {
  chart,
  dealInstruments,
  INSTRUMENT_WORDS,
  moraleFor,
  noteSound,
  newSingAlong,
  result,
  strum,
  tick,
  verseAccuracy,
  type SingAlongState,
} from './logic';

const CF = BALANCE.minigames.campfireSingAlong;
const play = (s: SingAlongState, perfect: boolean) => {
  for (let i = 0; i < 120 * 120 && !s.over; i++) {
    if (perfect && !s.done) {
      const n = s.notes.find((x) => !x.judged && Math.abs(x.t - s.verse) < 0.01);
      if (n) s = strum(s, n.lane);
    }
    s = tick(s, 1 / 120);
  }
  return s;
};

describe('Campfire Sing-Along', () => {
  it('charts get busier at higher tiers', () => {
    expect(chart(seedRng(1), 5).length).toBeGreaterThan(chart(seedRng(1), 1).length);
  });

  it('a press on the beat is a Perfect; a late one a Good; none a miss', () => {
    let s = newSingAlong({ tier: 1 }, ['a'], 3);
    s = {
      ...s,
      notes: [
        { t: 1, lane: 0 },
        { t: 2, lane: 1 },
        { t: 3, lane: 2 },
      ],
    };
    while (s.verse < 1) s = tick(s, 0.01);
    s = strum(s, 0);
    while (s.verse < 2.1) s = tick(s, 0.01);
    s = strum(s, 1);
    while (s.verse < 3.5) s = tick(s, 0.01);
    expect(s.notes.map((n) => n.judged)).toEqual(['perfect', 'good', 'miss']);
    expect(verseAccuracy(s.notes)).toBeCloseTo(0.5);
  });

  it('Morale by accuracy, and a great party is Happy', () => {
    expect(moraleFor(0.4)).toBe(0);
    expect(moraleFor(0.95)).toBe(3);
    const s = play(newSingAlong({ tier: 2 }, ['a', 'b'], 4), true);
    const w = result(s).wins!;
    expect(w.a?.morale).toBe(3);
    expect(w.b?.conditions?.[0]?.id).toBe('happy');
  });

  it('a silent verse wins nothing', () => {
    const s = play(newSingAlong({ tier: 1 }, ['a'], 4), false);
    expect(result(s).wins?.a).toEqual({});
  });

  it('the demo bot sings well at Tier I', () => {
    let s = newSingAlong({ tier: 1 }, ['a'], 7);
    const mem = {};
    const rng = seedRng(2);
    for (let i = 0; i < 60 * 60 && !s.over; i++) {
      const lane = singAlongBot(s, mem, rng);
      if (lane !== null) s = strum(s, lane);
      s = tick(s, 1 / 60);
    }
    expect(s.accuracy.a).toBeGreaterThan(CF.morale[0]!);
  });
});

describe('Campfire Sing-Along: an instrument for each hiker (50, section 7)', () => {
  const FOUR = ['finn', 'mom', 'ellie', 'wyatt'];

  it('each hiker plays a different instrument, from the five', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = newSingAlong({ tier: 3 }, FOUR, seed);
      const picks = FOUR.map((id) => s.instruments[id]!);
      expect(new Set(picks).size).toBe(4);
      for (const p of picks) expect(CF.instruments).toContain(p);
    }
  });

  it('picked at random for each game, and all five get used', () => {
    const firsts = new Set<string>();
    const all = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const d = dealInstruments(FOUR, seed);
      firsts.add(d.finn!);
      Object.values(d).forEach((i) => all.add(i));
    }
    expect(firsts.size).toBe(5);
    expect(all.size).toBe(5);
    expect(dealInstruments(FOUR, 9)).toEqual(dealInstruments(FOUR, 9));
  });

  it('the charts don’t change: the instruments draw on their own rng', () => {
    for (const seed of [1, 4, 17]) {
      const s = newSingAlong({ tier: 4 }, FOUR, seed);
      expect(s.notes).toEqual(chart(seedRng(seed), 4));
    }
  });

  it('more hikers than instruments go round again', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'];
    const d = dealInstruments(six, 3);
    expect(new Set(Object.values(d)).size).toBe(5);
    expect(d.f).toBe(d.a);
  });

  it('a hit plays lane × 2 + (hits mod 2) + 1 on the hiker’s instrument; the beeps keep mg.note', () => {
    expect(noteSound('guitar', 0, 1)).toBe('mg.sing.guitar2');
    expect(noteSound('sansula', 1, 2)).toBe('mg.sing.sansula3');
    expect(noteSound('keys', 2, 1)).toBe('mg.sing.keys6');
    expect(noteSound('electric', 2, 4)).toBe('mg.sing.electric5');
    expect(noteSound('beeps', 1, 1)).toBe('mg.note4');
  });

  it('every note of every instrument is in the sound manifest; Wyatt’s four on the minigame bus', () => {
    const manifest = TEST_MANIFEST.sounds;
    const ids = new Set<string>();
    for (const inst of CF.instruments) {
      for (let lane = 0; lane < 3; lane++) {
        for (let hits = 0; hits < 2; hits++) ids.add(noteSound(inst, lane, hits));
      }
    }
    expect(ids.size).toBe(30);
    for (const id of ids) {
      expect(manifest[id]?.status, id).toBe('made');
      if (id.startsWith('mg.sing.')) expect(manifest[id]!.bus, id).toBe('minigame');
    }
    expect([...ids].filter((id) => id.startsWith('mg.sing.'))).toHaveLength(24);
  });

  it('the strip’s words', () => {
    expect(CF.instruments.map((i) => INSTRUMENT_WORDS[i])).toEqual([
      'ON BEEPS',
      'ON GUITAR',
      'ON SANSULA',
      'ON KEYS',
      'ON ELECTRIC',
    ]);
  });
});
