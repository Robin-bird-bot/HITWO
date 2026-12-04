import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { citroTubBot } from './bot';
import { newCitroTub, press, release, result, tick, type CitroTubState } from './logic';

const CT = BALANCE.minigames.citroTub;
const cast = (s: CitroTubState) => release(tick(press(s), 0.4));
const toBite = (s: CitroTubState) => tick(s, s.biteAt - s.stageTime + 0.01);

describe('Citro Tub', () => {
  it('a cast waits, then the bobber dips; pressing then hooks it', () => {
    let s = cast(newCitroTub({ tier: 1 }, ['a'], 1));
    expect(s.stage).toBe('wait');
    s = toBite(s);
    expect(s.stage).toBe('bite');
    expect(press(s).stage).toBe('reel');
  });

  it('pressing before the bite scares it off; missing the bite wastes the cast', () => {
    const s = cast(newCitroTub({ tier: 1 }, ['a'], 2));
    const scared = press(s);
    expect(scared.ending).toBe('scared');
    expect(scared.castsLeft).toBe(CT.tiers[1].casts - 1);
    const missed = tick(toBite(s), CT.biteSec + 0.01);
    expect(missed.ending).toBe('missed');
  });

  it('holding too long snaps the line; letting go too long slips it off', () => {
    let s = press(toBite(cast(newCitroTub({ tier: 1 }, ['a'], 3))));
    for (let k = 0; k < 300 && s.stage === 'reel'; k++) s = tick(s, 0.02);
    expect(s.ending).toBe('snapped');
    s = release(press(toBite(cast(newCitroTub({ tier: 1 }, ['a'], 4)))));
    for (let k = 0; k < 300 && s.stage === 'reel'; k++) s = tick(s, 0.02);
    expect(s.ending).toBe('slipped');
  });

  it('the bot catches drinks at Tier I and everyone keeps theirs', () => {
    let s = newCitroTub({ tier: 1 }, ['a', 'b'], 5);
    const mem = {};
    const rng = seedRng(3);
    for (let t = 0; t < 200 && !s.over; t += 1 / 60) {
      const a = citroTubBot(s, mem, rng, t);
      if (a === 'press') s = press(s);
      if (a === 'release') s = release(s);
      s = tick(s, 1 / 60);
    }
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b']);
    const any = Object.values(r.wins!).some(
      (w) => w.energy || w.items?.length || w.conditions?.length,
    );
    expect(any).toBe(true);
  });
});
