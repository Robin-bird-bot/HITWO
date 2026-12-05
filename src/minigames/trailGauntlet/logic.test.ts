import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { gauntletBot } from './bot';
import { hatTo, newGauntlet, press, result, tick, type GauntletState, type Kind } from './logic';

const TG = BALANCE.minigames.trailGauntlet;
/** Skip to the play stage of a given little game. */
function playing(kind: Kind, tier: 1 | 3 | 5 = 1): GauntletState {
  let s = newGauntlet({ tier }, ['a'], 2);
  s = { ...s, micro: { ...s.micro, kind } };
  while (s.stage !== 'play') s = tick(s, 0.05);
  return s;
}
const finish = (s: GauntletState) => {
  while (s.stage === 'play') s = tick(s, 0.02);
  return s;
};

describe('Trail Gauntlet', () => {
  it('swat: the right arrow wins, the wrong one loses', () => {
    let s = playing('swat');
    const key = (['up', 'right', 'down', 'left'] as const)[s.micro.spot]!;
    expect(finish(press(s, key)).won).toBe(true);
    s = playing('swat');
    const wrong = (['up', 'right', 'down', 'left'] as const)[(s.micro.spot + 1) % 4]!;
    expect(finish(press(s, wrong)).won).toBe(false);
  });

  it('catch: the hat under the acorn wins', () => {
    const s = playing('catch');
    expect(finish(hatTo(s, s.micro.x)).won).toBe(true);
  });

  it('mash: enough presses win', () => {
    let s = playing('mash');
    for (let i = 0; i < TG.mash[1]; i++) s = press(s, 'action');
    expect(finish(s).won).toBe(true);
  });

  it('doing nothing at a jump loses a life', () => {
    const s = finish(playing('jump'));
    expect(s.won).toBe(false);
    expect(s.lives).toBe(TG.tiers[1].lives - 1);
  });

  it('out of lives fails; the demo bot gets through Tier III most of the time', () => {
    let s = newGauntlet({ tier: 5 }, ['a'], 3);
    for (let i = 0; i < 60 * 60 && !s.over; i++) s = tick(s, 1 / 60);
    expect(result(s).safe).toEqual([]);
    let passed = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let g = newGauntlet({ tier: 3 }, ['a'], seed);
      const mem = {};
      const rng = seedRng(seed);
      for (let i = 0; i < 60 * 90 && !g.over; i++) {
        const a = gauntletBot(g, mem, rng);
        if (a && typeof a === 'object') g = hatTo(g, a.hat);
        else if (a) g = press(g, a);
        g = tick(g, 1 / 60);
      }
      if (result(g).safe.includes('a')) passed++;
    }
    expect(passed).toBeGreaterThanOrEqual(6);
  });
});
