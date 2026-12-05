import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { singAlongBot } from './bot';
import {
  chart,
  moraleFor,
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
