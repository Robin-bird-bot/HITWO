/**
 * Cocoa Counter, rebuilt (50-gallery-mode-fixes-and-new-looks.md, section
 * 6.6): pots fill on their own and faster when held; taking a mug; the
 * tray's order; the first matching patron takes a mug; a mug no one wants is
 * a miss; several-mug wishes; kinds and counters by tier; 3 misses end it.
 * And walking the aisle, the wishes by tier, the clock, winnings and the bot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { Tier } from '../types';
import { cocoaCounterBot } from './bot';
import {
  counterY,
  END,
  ENTER,
  hikerSpot,
  newCocoaCounter,
  press,
  release,
  result,
  sideways,
  stopAt,
  stopIndexAt,
  stopNear,
  tick,
  walk,
  walkTo,
  wants,
  winFor,
  type CocoaCounterState,
  type Patron,
  type Wish,
} from './logic';

const CC = BALANCE.minigames.cocoaCounter;
const DT = 1 / 120;

/** Runs the clock for `sec` seconds. */
const run = (s: CocoaCounterState, sec: number) => {
  for (let i = 0; i < Math.round(sec / DT) && !s.over; i++) s = tick(s, DT);
  return s;
};

/** A shift with nobody coming in, so a test can place its own patrons. */
const quiet = (tier: Tier = 1, order = ['a']) => ({
  ...newCocoaCounter({ tier }, order, 1),
  nextIn: 999,
});

const stopOf = (s: CocoaCounterState, what: 'pot' | 'counter', index: number) =>
  s.stops.findIndex((p) => p.what === what && p.index === index);

/** Walks to a stop and waits until the hiker is there. */
const goTo = (s: CocoaCounterState, what: 'pot' | 'counter', index: number) => {
  s = walkTo(s, stopOf(s, what, index));
  for (let i = 0; i < 600 && s.goal !== null; i++) s = tick(s, DT);
  return s;
};

/** A tap of the button. */
const tap = (s: CocoaCounterState) => release(press(s));

const patron = (id: number, counter: number, x: number, wish: Wish): Patron => ({
  id,
  counter,
  x,
  look: 0,
  wish,
  got: [],
  state: 'walk',
  t: 0,
});
const one = (k: number): Wish => ({ mode: 'one', kinds: [k] });

describe('Cocoa Counter: the pots', () => {
  it('fill on their own, a mug every [3] s, up to [6]', () => {
    let s = quiet();
    expect(s.pots.map((p) => p.fill)).toEqual([CC.potStart, CC.potStart]);
    s = run(s, CC.brewSec + 0.05);
    expect(s.pots.map((p) => p.fill)).toEqual([CC.potStart + 1, CC.potStart + 1]);
    s = run(s, CC.brewSec * (CC.potMax + 2));
    expect(s.pots.map((p) => p.fill)).toEqual([CC.potMax, CC.potMax]);
    expect(s.pots.every((p) => p.brew === 0)).toBe(true);
  });

  it('brew faster while the button is held there (only that pot)', () => {
    // The hiker starts at the Classic pot (kind 1, top left).
    let s = quiet();
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 0 });
    s = { ...s, pots: s.pots.map((p) => ({ ...p, fill: 0 })) };
    s = press(s);
    expect(s.holding).toBe(true);
    s = run(s, CC.brewHeldSec * 2 + 0.05);
    expect(s.pots[0]!.fill).toBe(2);
    expect(s.pots[1]!.fill).toBe(0);
    // Let go: back to the slow brew.
    s = run(release(s), CC.brewHeldSec + 0.05);
    expect(s.pots[0]!.fill).toBe(2);
  });
});

describe('Cocoa Counter: the tray', () => {
  it('a press at a pot with cocoa takes a mug of its kind; an empty pot or a full tray takes none', () => {
    let s = quiet();
    s = tap(s);
    expect(s.tray).toEqual([0]);
    expect(s.pots[0]!.fill).toBe(CC.potStart - 1);
    const empty = tap(s);
    expect(empty.tray).toEqual([0]);
    s = { ...s, pots: s.pots.map((p) => ({ ...p, fill: 6 })) };
    for (let i = 0; i < 10; i++) s = tap(s);
    expect(s.tray).toHaveLength(s.trayMax);
    expect(s.pots[0]!.fill).toBe(6 - (s.trayMax - 1));
  });

  it('slides the mugs in the order they were taken, the first first', () => {
    let s = quiet();
    s = { ...s, pots: s.pots.map((p) => ({ ...p, fill: 3 })) };
    s = tap(s); // Classic
    s = goTo(s, 'pot', 1);
    s = tap(tap(s)); // Marshmallow, twice
    expect(s.tray).toEqual([0, 1, 1]);
    s = goTo(s, 'counter', 1);
    s = tap(s);
    expect(s.tray).toEqual([1, 1]);
    expect(s.mugs.map((m) => [m.counter, m.kind])).toEqual([[1, 0]]);
    s = tap(s);
    expect(s.mugs.map((m) => m.kind)).toEqual([0, 1]);
  });

  it('a press away from a pot or a counter does nothing but hold the button', () => {
    let s = quiet();
    s = walk(s, 1);
    s = run(s, 0.12);
    expect(stopIndexAt(s)).toBe(-1);
    const after = press(s);
    expect(after.tray).toEqual(s.tray);
    expect(after.holding).toBe(true);
  });
});

describe('Cocoa Counter: serving', () => {
  it('the first patron a mug reaches who wants its kind takes it; others let it pass', () => {
    let s = quiet();
    s = {
      ...s,
      tray: [0],
      patrons: [patron(50, 0, 160, one(1)), patron(51, 0, 60, one(0))],
    };
    s = goTo(s, 'counter', 0);
    s = run(tap(s), 2.5);
    expect(s.served).toBe(1);
    expect(s.misses).toEqual([]);
    const [near, far] = [s.patrons.find((p) => p.id === 50)!, s.patrons.find((p) => p.id === 51)!];
    expect(near.state).toBe('walk');
    expect(far.state).not.toBe('walk');
    expect(far.got).toEqual([0]);
  });

  it('either of two takes either; any takes anything', () => {
    let s = quiet();
    s = {
      ...s,
      tray: [1, 0],
      patrons: [
        patron(50, 0, 120, { mode: 'either', kinds: [0, 1] }),
        patron(51, 1, 120, { mode: 'any', kinds: [] }),
      ],
    };
    s = goTo(s, 'counter', 0);
    s = tap(s);
    s = goTo(s, 'counter', 1);
    s = run(tap(s), 2.5);
    expect(s.served).toBe(2);
    expect(s.patrons.every((p) => p.state !== 'walk')).toBe(true);
  });

  it('a mug nobody wants falls off the door end: a miss', () => {
    let s = quiet();
    s = { ...s, tray: [0], patrons: [patron(50, 2, 100, one(1))] };
    s = goTo(s, 'counter', 2);
    s = run(tap(s), 3);
    expect(s.served).toBe(0);
    expect(s.misses.map((m) => [m.why, m.counter])).toEqual([['mug', 2]]);
    expect(s.mugs).toEqual([]);
  });

  it('a "several" patron takes each kind once, waits for every mug, then leaves', () => {
    let s = quiet(3);
    const several: Wish = { mode: 'several', kinds: [0, 2] };
    s = { ...s, tray: [0, 0, 2], patrons: [patron(50, 0, 150, several)] };
    expect(wants(s.patrons[0]!, 0)).toBe(true);
    expect(wants(s.patrons[0]!, 1)).toBe(false);
    s = goTo(s, 'counter', 0);
    s = run(tap(s), 1.5);
    let p = s.patrons[0]!;
    expect([s.served, p.state, p.got]).toEqual([1, 'walk', [0]]);
    // A second Classic slides past them (a miss); the Mint warms them up.
    s = run(tap(s), 2.5);
    expect(s.misses.map((m) => m.why)).toEqual(['mug']);
    s = run(tap(s), 1.5);
    p = s.patrons[0]!;
    expect(s.served).toBe(2);
    expect(p.state).not.toBe('walk');
  });

  it('a patron who reaches the aisle still cold is a miss', () => {
    let s = quiet();
    s = { ...s, patrons: [patron(50, 1, END - 30, one(0))] };
    s = run(s, 1.5);
    expect(s.misses.map((m) => [m.why, m.counter])).toEqual([['cold', 1]]);
    expect(s.patrons).toEqual([]);
  });

  it('3 misses end the shift; the next hiker starts fresh', () => {
    let s = quiet(1, ['a', 'b']);
    s = { ...s, tray: [0, 0, 0] };
    s = goTo(s, 'counter', 0);
    s = tap(s);
    s = run(s, 0.3);
    s = tap(s);
    s = run(s, 0.3);
    s = tap(s);
    s = run(s, 3);
    expect(s.shiftOver || s.turns.at === 1).toBe(true);
    s = run(s, CC.endSec + 3);
    expect(s.turns.at).toBe(1);
    expect([s.misses, s.tray, s.served]).toEqual([[], [], 0]);
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 0 });
  });

  it('so does the shift’s clock', () => {
    let s = quiet();
    s = run(s, CC.tiers[1].clockSec + 0.1);
    expect(s.shiftOver || s.over).toBe(true);
    expect(result(run(s, 5)).wins).toEqual({ a: {} });
  });
});

describe('Cocoa Counter: walking the aisle', () => {
  it('walks while a key is held, and on to the next stop when let go', () => {
    let s = quiet(1);
    const start = hikerSpot(s);
    expect(start).toEqual({ x: 264, feet: 52 });
    s = walk(s, 1);
    s = run(s, 0.1);
    expect(hikerSpot(s).feet).toBeCloseTo(52 + CC.walkSpeed * 0.1, 0);
    s = run(walk(s, 0), 1);
    expect(stopAt(s)).toMatchObject({ what: 'counter', index: 0 });
    expect(hikerSpot(s).feet).toBe(counterY(0, 3));
    // Held all the way down, they stop at the bottom pot.
    s = run(walk(s, 1), 5);
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 1 });
  });

  it('a quick tap, let go before a step is taken, still walks one stop', () => {
    let s = quiet(1);
    s = run(walk(walk(s, 1), 0), 1);
    expect(stopAt(s)).toMatchObject({ what: 'counter', index: 0 });
    s = run(walk(walk(s, 1), 0), 1);
    expect(stopAt(s)).toMatchObject({ what: 'counter', index: 1 });
    s = run(walk(walk(s, -1), 0), 1);
    expect(stopAt(s)).toMatchObject({ what: 'counter', index: 0 });
    // At the end of the aisle there's nowhere further to go.
    s = run(walk(s, 1), 5);
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 1 });
    expect(run(walk(walk(s, 1), 0), 1).pos).toBe(s.pos);
  });

  it('past the top-left pot, ↑ walks on to the top-right one (← → too)', () => {
    let s = quiet(4);
    expect(s.stops.map((p) => `${p.what}${p.index}`)).toEqual([
      'pot2',
      'pot0',
      'counter0',
      'counter1',
      'counter2',
      'counter3',
      'pot1',
      'pot3',
    ]);
    expect(sideways(s, 1)).toBe(-1);
    expect(sideways(s, -1)).toBe(0);
    s = run(walk(s, -1), 0.05);
    s = run(walk(s, 0), 1);
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 2 });
    expect(hikerSpot(s)).toEqual({ x: 295, feet: 52 });
    expect(sideways(s, -1)).toBe(1);
    // A finger near the bottom-right pot sends them there.
    s = run(walkTo(s, stopNear(s, 300, 160)), 5);
    expect(stopAt(s)).toMatchObject({ what: 'pot', index: 3 });
  });
});

describe('Cocoa Counter by tier', () => {
  it('kinds [2, 2, 3, 4, 4] and counters [3, 3, 4, 4, 5], a pot for each kind', () => {
    const rows = ([1, 2, 3, 4, 5] as Tier[]).map((t) => {
      const s = newCocoaCounter({ tier: t }, ['a'], 1);
      const pots = s.stops.filter((p) => p.what === 'pot').length;
      return [s.kinds, s.counters, s.pots.length, pots];
    });
    expect(rows).toEqual([
      [2, 3, 2, 2],
      [2, 3, 2, 2],
      [3, 4, 3, 3],
      [4, 4, 4, 4],
      [4, 5, 4, 4],
    ]);
  });

  it('the counters sit evenly from the first to the last', () => {
    expect([0, 1, 2].map((i) => counterY(i, 3))).toEqual([74, 114, 154]);
    expect([0, 1, 2, 3, 4].map((i) => counterY(i, 5))).toEqual([74, 94, 114, 134, 154]);
  });

  it('wishes by tier: one and any; then either of two; then several (2 mugs, up to 3 at Tier V)', () => {
    const seen = (t: Tier) => {
      let s = newCocoaCounter({ tier: t }, ['a'], 7);
      const modes = new Set<string>();
      const sizes = new Set<number>();
      for (let i = 0; i < 400; i++) {
        s = { ...tick({ ...s, nextIn: 0, patrons: [] }, DT), clock: 99 };
        for (const p of s.patrons) {
          modes.add(p.wish.mode);
          expect(p.x).toBeLessThan(ENTER + 1);
          expect(p.wish.kinds.every((k) => k < s.kinds)).toBe(true);
          expect(new Set(p.wish.kinds).size).toBe(p.wish.kinds.length);
          if (p.wish.mode === 'several') sizes.add(p.wish.kinds.length);
        }
      }
      return [[...modes].sort(), [...sizes].sort()];
    };
    expect(seen(1)).toEqual([['any', 'one'], []]);
    expect(seen(2)).toEqual([['any', 'either', 'one'], []]);
    expect(seen(3)).toEqual([['any', 'either', 'one', 'several'], [2]]);
    expect(seen(4)).toEqual([['any', 'either', 'one', 'several'], [2]]);
    expect(seen(5)).toEqual([
      ['any', 'either', 'one', 'several'],
      [2, 3],
    ]);
  });

  it('patrons walk faster by tier: [6, 7, 8, 9, 10] px/s', () => {
    expect(([1, 2, 3, 4, 5] as Tier[]).map((t) => CC.tiers[t].walk)).toEqual([6, 7, 8, 9, 10]);
  });

  it('the Gallery’s pot and tray sizes', () => {
    const s = newCocoaCounter({ tier: 2, potMax: 3, trayMax: 2 }, ['a'], 1);
    expect([s.potMax, s.trayMax]).toEqual([3, 2]);
    expect(run({ ...s, nextIn: 999 }, 20).pots.map((p) => p.fill)).toEqual([3, 3]);
  });
});

describe('Cocoa Counter: winnings and the bot', () => {
  it('winnings climb with the number served', () => {
    expect(winFor(CC.served.small - 1, 1)).toEqual({});
    expect(winFor(CC.served.small, 1).morale).toBeGreaterThan(0);
    expect(winFor(CC.served.medium, 3).energy).toBeGreaterThan(0);
    expect(winFor(CC.served.big, 5).morale).toBeGreaterThan(0);
  });

  it('the same seed and the same presses give the same shift', () => {
    const play = () => {
      let s = newCocoaCounter({ tier: 5 }, ['a'], 42);
      for (let i = 0; i < 1200; i++) {
        if (i % 90 === 0) s = tap(s);
        if (i % 200 === 0) s = walk(s, i % 400 === 0 ? 1 : 0);
        s = tick(s, DT);
      }
      return s;
    };
    expect(play()).toEqual(play());
  });

  it('the demo bot fetches the wanted kinds and serves enough for a prize', () => {
    for (const tier of [1, 4] as Tier[]) {
      let good = 0;
      for (let seed = 1; seed <= 6; seed++) {
        let s = newCocoaCounter({ tier }, ['a'], seed);
        const mem = {};
        for (let i = 0; i < 60 * 120 && !s.over; i++) {
          const a = cocoaCounterBot(s, mem);
          if (a === 'press') s = press(s);
          else if (a === 'release') s = release(s);
          else if (a) s = walkTo(s, a.to);
          s = tick(s, DT);
        }
        if (Object.keys(result(s).wins?.a ?? {}).length) good++;
      }
      expect(good).toBeGreaterThanOrEqual(5);
    }
  });
});
