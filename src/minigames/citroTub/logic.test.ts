/**
 * Citro Tub (docs/design/48-hikers-games-and-gallery.md, section 6.12): one
 * pick each, more for 2 caps each, at most 5 extra across the party; each
 * label shows 0–3 Energy, or Morale or Appetite.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { winText } from '../prizes/prizes';
import { citroTubBot } from './bot';
import {
  another,
  canBuy,
  done,
  moveCursor,
  newCitroTub,
  pick,
  result,
  rollDrink,
  tick,
  type CitroTubState,
} from './logic';

const CT = BALANCE.minigames.citroTub;
const PZ = BALANCE.minigames.prizes;

/** Past the reveal, to the choice (or the turn's end when nothing more can be bought). */
const settle = (s: CitroTubState) => tick(tick(s, CT.revealSec + 0.01), CT.afterSec + 0.01);
/** Past a hand-off. */
const handOff = (s: CitroTubState) => tick(s, BALANCE.minigames.quick.handoffSec + 0.01);

describe('Citro Tub', () => {
  it('a full tub for each hiker; a pick shows its label and gives it', () => {
    let s = newCitroTub({ tier: 1, caps: 0 }, ['a', 'b'], 1);
    expect(s.bottles).toHaveLength(CT.bottles);
    const d = s.bottles[0]!.drink;
    s = pick(s, 0);
    expect(s.stage).toBe('reveal');
    expect(s.bottles[0]!.picked).toBe(true);
    expect(s.wins.a?.[d.kind]).toBe(d.n);
    // A picked bottle can't be picked again.
    expect(pick({ ...s, stage: 'pick' }, 0).wins).toEqual(s.wins);
    // No caps: the turn ends on its own, and the next hiker gets a full tub.
    s = settle(s);
    expect(s.turns.at).toBe(1);
    s = handOff(s);
    expect(s.bottles.every((b) => !b.picked)).toBe(true);
  });

  it('labels show 0–3 Energy, or Morale or Appetite by the prize ladder', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const d = rollDrink(seedRng(seed), 3);
      seen.add(`${d.kind}${d.kind === 'energy' ? d.n : ''}`);
      if (d.kind === 'energy') expect(d.n).toBeGreaterThanOrEqual(0);
      if (d.kind === 'energy') expect(d.n).toBeLessThanOrEqual(3);
      if (d.kind === 'morale') expect(d.n).toBe(PZ.morale[3]);
      if (d.kind === 'appetite') expect(d.n).toBe(PZ.stat.medium[3]);
    }
    expect([...seen].sort()).toEqual(
      ['appetite', 'energy0', 'energy1', 'energy2', 'energy3', 'morale'].sort(),
    );
  });

  it('another pick costs 2 caps from the party purse', () => {
    let s = settle(pick(newCitroTub({ tier: 1, caps: 5 }, ['a'], 2), 0));
    expect(s.stage).toBe('decide');
    expect(canBuy(s)).toBe(true);
    s = another(s);
    expect(s.stage).toBe('pick');
    expect(s.caps).toBe(5 - CT.extraCost);
    expect(s.wins.a?.capsPaid).toBe(CT.extraCost);
    s = settle(pick(s, 1));
    s = another(s);
    s = settle(pick(s, 2));
    // 1 cap left: no more, so the turn ends on its own.
    expect(s.caps).toBe(1);
    expect(s.wins.a?.capsPaid).toBe(2 * CT.extraCost);
    expect(s.over).toBe(true);
    expect(winText(result(s).wins?.a)).toContain(`−${2 * CT.extraCost} CAPS`);
  });

  it('at most 5 extra picks across the whole party', () => {
    let s = newCitroTub({ tier: 1, caps: 99 }, ['a', 'b'], 3);
    for (let k = 0; k < 4; k++) s = another(settle(pick(s, k)));
    s = done(settle(pick(s, 4)));
    expect(s.extras).toBe(4);
    s = handOff(s);
    s = another(settle(pick(s, 0)));
    expect(s.extras).toBe(CT.extraMax);
    s = settle(pick(s, 1));
    expect(canBuy(s)).toBe(false);
    expect(s.over).toBe(true);
    expect(s.wins.b?.capsPaid).toBe(CT.extraCost);
    expect((s.wins.a?.capsPaid ?? 0) + (s.wins.b?.capsPaid ?? 0)).toBe(CT.extraMax * CT.extraCost);
  });

  it('DONE ends the turn even with caps to spend', () => {
    let s = settle(pick(newCitroTub({ tier: 1, caps: 10 }, ['a', 'b'], 4), 3));
    s = done(s);
    expect(s.turns.at).toBe(1);
    expect(s.caps).toBe(10);
  });

  it('the keyboard highlight skips picked bottles', () => {
    let s = newCitroTub({ tier: 1, caps: 10 }, ['a'], 5);
    s = { ...s, cursor: 0 };
    s = another(settle(pick(s, 1)));
    expect(moveCursor({ ...s, cursor: 0 }, 1).cursor).toBe(2);
    expect(moveCursor({ ...s, cursor: 2 }, -1).cursor).toBe(0);
  });

  it('every hiker passes and keeps what they picked; the bot plays it through', () => {
    let s = newCitroTub({ tier: 2, caps: 6 }, ['a', 'b', 'c'], 6);
    const mem = {};
    const rng = seedRng(9);
    let t = 0;
    for (let k = 0; k < 120 * 60 && !s.over; k++) {
      t += 1 / 120;
      const a = citroTubBot(s, mem, rng, t);
      if (a === 'another') s = another(s);
      else if (a === 'done') s = done(s);
      else if (a) s = pick(s, a.pick);
      s = tick(s, 1 / 120);
    }
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b', 'c']);
    const paid = Object.values(r.wins ?? {}).reduce((n, w) => n + (w.capsPaid ?? 0), 0);
    expect(paid).toBeLessThanOrEqual(6);
  });
});
