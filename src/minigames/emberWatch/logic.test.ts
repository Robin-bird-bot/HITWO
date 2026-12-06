import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { emberWatchBot } from './bot';
import { EMBER_WATCH_POPUP } from '../popups/dec5';
import { newEmberWatch, result, splashRadius, throwAt, tick, type EmberWatchState } from './logic';

const EW = BALANCE.minigames.emberWatch;
const run = (s: EmberWatchState, sec: number) => {
  for (let i = 0; i < sec * 60 && !s.over; i++) s = tick(s, 1 / 60);
  return s;
};

describe('Ember Watch', () => {
  it('a wave with nobody throwing burns the tents, and the hiker fails', () => {
    const s = run(newEmberWatch({ tier: 1 }, ['a'], 1), 40);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
  });

  it('a splash where an ember is puts it out', () => {
    let s = newEmberWatch({ tier: 1 }, ['a'], 1);
    s = { ...s, queue: [], embers: [{ id: 1, x: 160, y: 100, vx: 0, vy: 10, kind: 'normal' }] };
    s = throwAt(s, 160, 104);
    s = run(s, 0.5);
    expect(s.embers.length).toBe(0);
    expect(s.puffs.some((p) => p.out)).toBe(true);
  });

  it('throws need a moment between them', () => {
    let s = newEmberWatch({ tier: 1 }, ['a'], 1);
    s = throwAt(s, 100, 100);
    expect(throwAt(s, 120, 100)).toBe(s);
  });

  it('splitting and fast embers only from their tiers', () => {
    expect(EW.tiers[2].split).toBe(0);
    expect(EW.tiers[3].split).toBeGreaterThan(0);
    expect(EW.tiers[4].fast).toBeGreaterThan(0);
  });

  it('Dec 6 (50, section 4): faster embers, a smaller splash, and BIGGER SPLASH up to 16', () => {
    const EW = BALANCE.minigames.emberWatch;
    expect([1, 2, 3, 4, 5].map((t) => EW.tiers[t as 1].fall)).toEqual([36, 40, 44, 48, 54]);
    expect(newEmberWatch({ tier: 1 }, ['finn'], 1).splash).toBe(8);
    // Each Grass, Oil or Flint adds 3, up to 16.
    expect(newEmberWatch({ tier: 1, splashExtra: 3 }, ['finn'], 1).splash).toBe(11);
    expect(splashRadius(6)).toBe(14);
    expect(splashRadius(9)).toBe(16);
    const [card] = EMBER_WATCH_POPUP.options({ tier: 1 });
    expect(card).toMatchObject({ title: 'BIGGER SPLASH', step: 3, param: 'prep.splash', max: 3 });
    expect(card!.accepts.map((a) => a.id)).toEqual(['grass', 'oil', 'flint']);
    const bars = EMBER_WATCH_POPUP.bars({ tier: 1, 'prep.splash': 6 });
    expect(bars.find((b) => b.id === 'splash')).toMatchObject({
      label: 'SPLASH SIZE',
      base: 8,
      value: 14,
      max: 16,
    });
  });

  it('the demo bot defends Tier I most of the time', () => {
    let passed = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = newEmberWatch({ tier: 1 }, ['a'], seed);
      const rng = seedRng(seed);
      for (let i = 0; i < 60 * 40 && !s.over; i++) {
        const p = emberWatchBot(s, {}, rng);
        if (p) s = throwAt(s, p.x, p.y);
        s = tick(s, 1 / 60);
      }
      if (result(s).safe.includes('a')) passed++;
    }
    expect(passed).toBeGreaterThanOrEqual(7);
  });
});
