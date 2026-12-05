import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { goneFishinBot } from './bot';
import { newGoneFishin, press, release, result, tick, type GoneFishinState } from './logic';

const CT = BALANCE.minigames.goneFishin;
const cast = (s: GoneFishinState) => release(tick(press(s), 0.4));
const toBite = (s: GoneFishinState) => tick(s, s.biteAt - s.stageTime + 0.01);

describe('Gone Fishin’', () => {
  it('a cast waits, then the bobber dips; pressing then hooks it', () => {
    let s = cast(newGoneFishin({ tier: 1 }, ['a'], 1));
    expect(s.stage).toBe('wait');
    s = toBite(s);
    expect(s.stage).toBe('bite');
    expect(press(s).stage).toBe('reel');
  });

  it('pressing before the bite scares it off; missing the bite wastes the cast', () => {
    const s = cast(newGoneFishin({ tier: 1 }, ['a'], 2));
    const scared = press(s);
    expect(scared.ending).toBe('scared');
    expect(scared.castsLeft).toBe(CT.tiers[1].casts - 1);
    const missed = tick(toBite(s), CT.biteSec + 0.01);
    expect(missed.ending).toBe('missed');
  });

  it('holding too long snaps the line; letting go too long slips it off', () => {
    let s = press(toBite(cast(newGoneFishin({ tier: 1 }, ['a'], 3))));
    for (let k = 0; k < 300 && s.stage === 'reel'; k++) s = tick(s, 0.02);
    expect(s.ending).toBe('snapped');
    s = release(press(toBite(cast(newGoneFishin({ tier: 1 }, ['a'], 4)))));
    for (let k = 0; k < 300 && s.stage === 'reel'; k++) s = tick(s, 0.02);
    expect(s.ending).toBe('slipped');
  });

  it('the bot catches drinks at Tier I and everyone keeps theirs', () => {
    let s = newGoneFishin({ tier: 1 }, ['a', 'b'], 5);
    const mem = {};
    const rng = seedRng(3);
    for (let t = 0; t < 200 && !s.over; t += 1 / 60) {
      const a = goneFishinBot(s, mem, rng, t);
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
