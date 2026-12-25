/** Sleeping Bear with everyone at once (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { sleepingBearBot } from './bot';
import { newSleepingBear, SLEEPING_BEAR_RULES as RULES, sneakers } from './logic';

const SB = BALANCE.minigames.sleepingBear;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 1, di: 2 };
const game = (seed = 4) => newSleepingBear({ tier: 2, seats: SEATS, fakeOuts: 'off' }, ORDER, seed);

describe('Sleeping Bear together', () => {
  it('starts every player’s first hiker, with a clock for the longest line', () => {
    const s = game();
    expect(sneakers(s).map((x) => x.id)).toEqual(['ana', 'bo', 'di']);
    expect(s.status.cy).toBe('waiting');
    expect(s.total).toBe(SB.tiers[2].secPerHiker * 2);
  });

  it('only a player’s own button moves their hiker', () => {
    const t = sharedTable(game(), RULES, [0, 5, 9]);
    t.act(1, { hold: true });
    t.run(40);
    const at = Object.fromEntries(sneakers(t.sims[0]!.now()).map((x) => [x.id, x.pos]));
    expect(at.bo).toBeGreaterThan(0);
    expect(at.ana).toBe(0);
    expect(at.di).toBe(0);
  });

  it('wakes for everyone: who moves is caught, and nobody else is', () => {
    const t = sharedTable(game(), RULES, [0, 5, 9]);
    while (t.sims[0]!.now().bear !== 'awake') t.run(1);
    t.act(0, { hold: true });
    t.run(Math.ceil((SB.graceSec + 0.2) / RULES.sec));
    for (const s of t.sims) {
      expect(s.now().status.ana).toBe('caught');
      expect(s.now().bear).toBe('roar');
      expect(s.now().status.bo).toBe('sneaking');
    }
    // Ana's line is done; the others go on.
    t.run(Math.ceil(SB.roarSec / RULES.sec) + 20);
    expect(sneakers(t.sims[1]!.now()).map((x) => x.id)).toEqual(['bo', 'di']);
    expect(t.sims[1]!.now().over).toBe(false);
  });

  it('plays to the end the same on every device', () => {
    const ends = playShared(game(9), RULES, (s, seat, mem, rng, time) => {
      const hold = sleepingBearBot(s, mem, rng, time);
      return hold === s.runs![seat]!.holding ? null : { hold };
    });
    expect(ends[0]!.over).toBe(true);
    expect(ends[0]!.order.every((id) => ends[0]!.status[id] !== 'sneaking')).toBe(true);
    for (const e of ends) expect(e).toEqual(ends[0]);
  });
});
