import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { SLOW_TESTS } from '../../test/slow';
import { playOut } from '../coopGames/playOut.testing';
import { TIERS, type Tier } from '../types';
import { nextFor, tlcBot } from './bot';
import {
  act,
  answerText,
  baysOf,
  blinksOf,
  fixedCount,
  isRight,
  newTlc,
  pageCount,
  pageNumber,
  passed,
  roleOf,
  step,
  tabsOf,
  TLC_RULES,
  tlcJobs,
  viewOf,
  type TlcAct,
  type TlcState,
} from './logic';
import { CODE, headingOf, keysToPress, tabsFor, wireToCut } from './manual';
import type { Part, PartId } from './parts';

const TN = BALANCE.minigames.tlcNeeded;
const bots = (n: number) => Array.from({ length: n }, () => tlcBot);
/** Time goes by, in the game's own steps. */
const wait = (s: TlcState, sec: number) => {
  let now = s;
  for (let t = 0; t < sec - 1e-9; t += TLC_RULES.sec) now = step(now, TLC_RULES.sec);
  return now;
};
/** Does an action, as this place. */
const does = (s: TlcState, a: TlcAct, place = 0) => act(s, a, place);
/** Where a part is. */
const bayOf = (s: TlcState, id: PartId) => s.bays.findIndex((p) => p?.id === id);
const partAt = <T extends Part>(s: TlcState, id: T['id']) => s.bays[bayOf(s, id)] as T;
/** A TrailMate that has this part. */
const withPart = (id: PartId, tier: Tier, players = 1): TlcState => {
  for (let seed = 0; ; seed++) {
    const s = newTlc(tier, players, seed);
    if (bayOf(s, id) >= 0) return s;
  }
};

describe('a new TrailMate', () => {
  it('is the same from the same seed, and nothing’s right yet', () => {
    for (const tier of TIERS)
      for (let seed = 0; seed < 200; seed++) {
        const s = newTlc(tier, 1, seed);
        expect(newTlc(tier, 1, seed)).toEqual(s);
        for (const p of s.bays) if (p) expect(isRight(p, s, tier), `${p.id} ${seed}`).toBe(false);
      }
  });

  it('has the tier’s battery and mistakes, and Prepare adds to them', () => {
    expect(TIERS.map((t) => newTlc(t, 2, 1).left)).toEqual([120, 150, 180, 210, 240]);
    expect(TIERS.map((t) => newTlc(t, 1, 1).left)).toEqual([150, 190, 230, 260, 300]);
    expect(TIERS.map((t) => newTlc(t, 1, 1).most)).toEqual([4, 4, 3, 3, 3]);
    const more = newTlc(3, 1, 1, { 'prep.extraSec': 30, 'prep.fuse': 1 });
    expect([more.left, more.most]).toEqual([260, 4]);
    expect(newTlc(3, 1, 1, { parts: 3 }).bays.filter(Boolean)).toHaveLength(3);
    expect(newTlc(1, 1, 1, { parts: 6 }).bays.filter(Boolean)).toHaveLength(3);
  });

  it('survives JSON', () => {
    for (const tier of TIERS) {
      const s = playOut(newTlc(tier, 1, 5), TLC_RULES, bots(1), { most: 40 });
      expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    }
  });
});

describe('fixing', () => {
  it('cuts wires: a wrong one is a mistake, and the right one is still to be cut', () => {
    const s = withPart('wires', 1);
    const bay = bayOf(s, 'wires');
    const part = partAt<Extract<Part, { id: 'wires' }>>(s, 'wires');
    const right = wireToCut(part, s, 1);
    const wrong = part.wires.findIndex((_, i) => i !== right);
    const one = does(s, { k: 'cut', bay, wire: wrong });
    expect(one).toMatchObject({ mistakes: 1, wrong: { bay, n: 1 }, end: null });
    expect(one.bays[bay]).toMatchObject({ cut: [wrong], fixed: false });
    // It's gone: it can't be cut again.
    expect(does(one, { k: 'cut', bay, wire: wrong })).toBe(one);
    const two = does(one, { k: 'cut', bay, wire: right });
    expect(two.mistakes).toBe(1);
    expect(two.bays[bay]).toMatchObject({ fixed: true });
    expect(does(two, { k: 'cut', bay, wire: 2 })).toBe(two);
  });

  it('starts the keypad again after a wrong key', () => {
    const s = withPart('keys', 1);
    const bay = bayOf(s, 'keys');
    const order = keysToPress(partAt<Extract<Part, { id: 'keys' }>>(s, 'keys'), s, 1);
    let now = does(s, { k: 'press', bay, key: order[0]! });
    expect(now.bays[bay]).toMatchObject({ pressed: [order[0]] });
    // One that's in already does nothing.
    expect(does(now, { k: 'press', bay, key: order[0]! })).toBe(now);
    now = does(now, { k: 'press', bay, key: order[2]! });
    expect(now).toMatchObject({ mistakes: 1 });
    expect(now.bays[bay]).toMatchObject({ pressed: [], fixed: false });
    for (const key of order) now = does(now, { k: 'press', bay, key });
    expect(now.bays[bay]).toMatchObject({ fixed: true });
    expect(now.mistakes).toBe(1);
  });

  it.each(['power', 'north', 'dial', 'light'] as const)(
    'leaves %s as it is after a wrong press, to fix',
    (id) => {
      const s = withPart(id, 3);
      const bay = bayOf(s, id);
      const one = does(s, { k: 'check', bay });
      expect(one.mistakes).toBe(1);
      expect(one.bays[bay]).toEqual(s.bays[bay]);
      let now = one;
      for (let i = 0; i < 100 && !now.bays[bay]!.fixed; i++) now = does(now, nextFor(now, bay)!);
      expect(now.bays[bay]!.fixed).toBe(true);
      expect(now.mistakes).toBe(1);
    },
  );

  it('only turns things where they go', () => {
    const s = withPart('light', 5);
    const go = (id: PartId, to: number) => does(s, { k: 'turn', bay: bayOf(s, id), to });
    expect(go('light', 0)).toBe(s);
    expect(go('light', 17)).toBe(s);
    expect(go('dial', 20)).toBe(s);
    expect(go('dial', 1.5)).toBe(s);
    expect(go('north', 3)).toBe(s);
    expect(go('north', -5).bays[bayOf(s, 'north')]).toMatchObject({ at: 355 });
    // A cell can't be cut, and a blank cover has nothing to do.
    expect(does(s, { k: 'cut', bay: bayOf(s, 'power'), wire: 0 })).toBe(s);
  });

  it('ends at the last mistake', () => {
    let s = withPart('north', 3);
    const bay = bayOf(s, 'north');
    for (let i = 0; i < 3; i++) s = does(s, { k: 'check', bay });
    expect(s).toMatchObject({ mistakes: 3, end: { why: 'mistakes' }, over: false });
    expect(passed(s)).toBe(false);
    s = wait(s, TN.lostSec + 0.1);
    expect(s.over).toBe(true);
  });
});

describe('the battery and the crank', () => {
  it('ends when the battery runs out', () => {
    const s = wait(newTlc(1, 2, 3), 121);
    expect(s).toMatchObject({ left: 0, end: { why: 'battery' } });
    expect(passed(s)).toBe(false);
  });

  it('loses its signal in 30 s, and then the battery goes twice as fast', () => {
    const s = wait(newTlc(5, 2, 3), 30);
    expect(s.crank!.signal).toBeCloseTo(0, 1);
    expect(s.left).toBeCloseTo(210, 0);
    expect(wait(s, 10).left).toBeCloseTo(190, 0);
    // Held, it's full again in 3 s.
    const held = wait(does(wait(s, 1), { k: 'crank', on: true }), 3);
    expect(held.crank!.signal).toBeCloseTo(1, 1);
    expect(newTlc(4, 2, 3).crank).toBeNull();
  });
});

describe('one device', () => {
  it.each(TIERS)('switches in the tier’s time, with the battery going: tier %i', (tier) => {
    const { switchSec } = TN.tiers[tier];
    expect(switchSec).toBe([3, 3.5, 4, 4.5, 5][tier - 1]);
    const s = does(newTlc(tier, 1, 7), { k: 'switch' });
    expect(viewOf(s, 0)).toBeNull();
    const almost = wait(s, switchSec - 0.1);
    expect(viewOf(almost, 0)).toBeNull();
    const there = wait(s, switchSec);
    expect(viewOf(there, 0)).toBe('manual');
    expect(there.left).toBeCloseTo(s.left - switchSec, 1);
  });

  it('can’t do anything on the way', () => {
    const s = newTlc(5, 1, 7);
    const held = does(s, { k: 'crank', on: true });
    const going = does(held, { k: 'switch' });
    // The hand's off the crank, and its signal keeps draining.
    expect(going.crank!.by).toEqual([]);
    expect(wait(going, 2).crank!.signal).toBeLessThan(1);
    const tries: TlcAct[] = [
      { k: 'switch' },
      { k: 'crank', on: true },
      { k: 'page', to: 'keys' },
      { k: 'count', to: 4 },
      ...s.bays.flatMap((_, bay) => (nextFor(s, bay) ? [nextFor(s, bay)!] : [])),
    ];
    expect(tries.length).toBeGreaterThan(8);
    for (const a of tries) expect(does(going, a), a.k).toBe(going);
  });

  it('keeps the page, and the TrailMate just as it was', () => {
    let s = newTlc(3, 1, 7);
    const bays = s.bays;
    s = wait(does(s, { k: 'switch' }), 4);
    // Nothing on the TrailMate can be touched from the manual.
    for (let bay = 0; bay < 6; bay++) {
      const a = nextFor(s, bay);
      if (a) expect(does(s, a)).toBe(s);
    }
    s = does(does(s, { k: 'page', to: 'wires' }), { k: 'count', to: 5 });
    s = wait(does(s, { k: 'switch' }), 4);
    expect(viewOf(s, 0)).toBe('trailmate');
    expect(s.bays).toEqual(bays);
    expect(does(s, { k: 'page', to: 'keys' })).toBe(s);
    s = wait(does(s, { k: 'switch' }), 4);
    expect([s.pages, s.counts]).toEqual([['wires'], [5]]);
  });

  it('has no page of a higher tier', () => {
    const s = wait(does(newTlc(1, 1, 7), { k: 'switch' }), 3);
    expect(does(s, { k: 'page', to: 'dial' })).toBe(s);
    expect(does(s, { k: 'page', to: 'crank' })).toBe(s);
    expect(does(s, { k: 'count', to: 5 })).toBe(s);
  });
});

describe('two devices and more', () => {
  it('gives each place in line its job', () => {
    const roles = (n: number) => Array.from({ length: n }, (_, i) => roleOf(n, i));
    expect(roles(1)).toEqual(['both']);
    expect(roles(2)).toEqual(['fixer', 'reader']);
    expect(roles(3)).toEqual(['fixer', 'reader', 'reader']);
    expect(roles(4)).toEqual(['fixer', 'fixer', 'reader', 'reader']);
    expect(tlcJobs(3)).toEqual(['THE TRAILMATE', 'THE MANUAL', 'THE MANUAL']);
  });

  it('shows each only their own', () => {
    for (const tier of TIERS) {
      const s = newTlc(tier, 4, 9);
      expect([0, 1, 2, 3].map((p) => viewOf(s, p))).toEqual([
        'trailmate',
        'trailmate',
        'manual',
        'manual',
      ]);
      expect([...baysOf(4, 0), ...baysOf(4, 1)].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      expect([...tabsOf(tier, 4, 2), ...tabsOf(tier, 4, 3)]).toEqual(tabsFor(tier));
      expect(tabsOf(tier, 4, 0)).toEqual([]);
      expect(tabsOf(tier, 2, 1)).toEqual(tabsFor(tier));
      // Both fixers have something to fix.
      const mine = (place: number) => baysOf(4, place).filter((b) => s.bays[b]).length;
      expect(Math.abs(mine(0) - mine(1))).toBeLessThanOrEqual(1);
      expect(mine(0) * mine(1)).toBeGreaterThan(0);
    }
    expect([pageNumber(3, 'front'), pageNumber(3, 'wires'), pageCount(3)]).toEqual([1, 2, 7]);
  });

  it('lets a reader read and a fixer fix, and nothing else', () => {
    const s = newTlc(3, 4, 9);
    const mine = baysOf(4, 0).find((b) => s.bays[b])!;
    const a = nextFor(s, mine)!;
    expect(does(s, a, 0)).not.toBe(s);
    for (const place of [1, 2, 3]) expect(does(s, a, place)).toBe(s);
    const [first] = tabsOf(3, 4, 2);
    expect(does(s, { k: 'page', to: first! }, 2).pages[2]).toBe(first);
    expect(does(s, { k: 'page', to: first! }, 3)).toBe(s);
    expect(does(s, { k: 'page', to: first! }, 0)).toBe(s);
    for (const place of [0, 1, 2, 3]) expect(does(s, { k: 'switch' }, place)).toBe(s);
  });

  it('ends on the TrailMate for everyone', () => {
    const s = wait(newTlc(1, 2, 3), 121);
    expect([viewOf(s, 0), viewOf(s, 1)]).toEqual(['trailmate', 'trailmate']);
  });
});

describe('the bots', () => {
  const SEEDS = SLOW_TESTS ? 200 : 12;
  it.each(TIERS.flatMap((tier) => [1, 2, 3, 4].map((n) => [tier, n] as const)))(
    'fix it at tier %i with %i playing',
    (tier, players) => {
      let least = 1;
      for (let seed = 0; seed < SEEDS; seed++) {
        const s = playOut(newTlc(tier, players, seed), TLC_RULES, bots(players), { seed });
        expect(s, `seed ${seed}`).toMatchObject({ mistakes: 0, end: { why: 'fixed' } });
        least = Math.min(least, s.left / s.total);
      }
      expect(least).toBeGreaterThan(0.2);
    },
  );

  it('fixes it with a person who does nothing beside it', () => {
    const s = playOut(newTlc(3, 2, 4), TLC_RULES, [tlcBot, null]);
    expect(passed(s)).toBe(true);
    const alone = playOut(newTlc(3, 2, 4), TLC_RULES, [null, tlcBot]);
    expect(fixedCount(alone)).toBe(0);
    // It said the first one's answer, and only that.
    expect(alone.said[1]!.text).toMatch(/^(CUT|PRESS|FLIP|TURN|TUNE|SEND) /);
  });

  it('says what the manual does', () => {
    for (let seed = 0; seed < 100; seed++) {
      const s = newTlc(5, 2, seed);
      const said = s.bays.flatMap((p) => (p ? [answerText(p, s, 5)] : []));
      expect(said.map((t) => t.split(' ')[0]).sort()).toEqual([
        'CUT',
        'FLIP',
        'PRESS',
        'SEND',
        'TUNE',
        'TURN',
      ]);
      const north = partAt<Extract<Part, { id: 'north' }>>(s, 'north');
      expect(said).toContain(`TURN IT TO ${headingOf(north, s, 5)}°`);
    }
  });
});

describe('the blinking light', () => {
  it('blinks a word, waits, and starts again', () => {
    // E is a short blink and T a long one.
    const { on, total } = blinksOf([CODE.E!, CODE.T!]);
    expect(on).toEqual([
      [0, 0.25],
      [1, 1.75],
    ]);
    expect(total).toBe(1.75 + 2.5);
  });
});
