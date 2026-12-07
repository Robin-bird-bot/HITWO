/**
 * Cocoa Counter, rebuilt (50-gallery-mode-fixes-and-new-looks.md, section
 * 6.6; 52-gallery-dodge-biome-games-and-muffin.md, sections 7 and 12): free
 * movement in the kitchen; E's three uses by where the hiker stands; a dry
 * brewer brews a batch, faster while E is held; what a brewer holds by tier;
 * the tray's order; the first matching patron takes a mug; a mug no one
 * wants is a miss; several-mug wishes; kinds and counters by tier; 3 misses
 * end it. And the wishes by tier, the clock, winnings and the bot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { Tier } from '../types';
import { cocoaCounterBot } from './bot';
import {
  boostedBrewer,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  counterY,
  END,
  ENTER,
  FEET,
  HIKER_HALF,
  holdsAt,
  inBrewer,
  move,
  newCocoaCounter,
  PATRON_W,
  press,
  release,
  result,
  spotAt,
  spotIndexAt,
  tick,
  eDoes,
  walkTo,
  walkToSpot,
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

const spotOf = (s: CocoaCounterState, what: 'brewer' | 'counter', index: number) =>
  s.spots.findIndex((p) => p.what === what && p.index === index);

/** Walks to a brewer's front or a counter's end and waits until the hiker is there. */
const goTo = (s: CocoaCounterState, what: 'brewer' | 'counter', index: number) => {
  s = walkToSpot(s, spotOf(s, what, index));
  for (let i = 0; i < 1200 && s.goal !== null; i++) s = tick(s, DT);
  return s;
};

/** A tap of E. */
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

describe('Cocoa Counter: walking the kitchen', () => {
  it('WASD walks anywhere at [70] units a second, diagonals no faster', () => {
    expect(CC.walkSpeed).toBe(70);
    let s = quiet(1);
    s = { ...s, x: 240, y: 120 };
    const right = run(move(s, 1, 0), 0.5);
    expect([right.x, right.y]).toEqual([expect.closeTo(240 + 35, 1), 120]);
    const up = run(move(s, 0, -1), 0.25);
    expect([up.x, up.y]).toEqual([240, expect.closeTo(120 - 17.5, 1)]);
    const slant = run(move(s, -1, 1), 0.5);
    expect(Math.hypot(slant.x - 240, slant.y - 120)).toBeCloseTo(35, 0);
    expect(slant.x).toBeLessThan(240);
    expect(slant.y).toBeGreaterThan(120);
    expect(slant.facing).toBe(-1);
    // Let go and they stop where they are (free movement, not stop to stop).
    const stopped = run(move(right, 0, 0), 1);
    expect([stopped.x, stopped.y]).toEqual([right.x, right.y]);
  });

  it('stays in the kitchen: the rail on the left, the walls, the scene’s bottom', () => {
    let s = { ...quiet(1), x: 240, y: 120 };
    expect(run(move(s, -1, 0), 3).x).toBe(FEET.left);
    expect(FEET.left).toBeGreaterThan(END);
    expect(run(move(s, 1, 0), 3).x).toBe(FEET.right);
    s = { ...s, x: FEET.left };
    expect(run(move(s, 0, -1), 3).y).toBe(FEET.top);
    expect(run(move(s, 0, 1), 3).y).toBe(FEET.bottom);
  });

  it('walks around the brewers, not through them', () => {
    // Below the top-left brewer, walking up: they stop at its front.
    let s = quiet(4);
    const b = BREWER_AT[0]!;
    s = { ...s, x: b.x + 10, y: 120 };
    s = run(move(s, 0, -1), 2);
    expect(s.y).toBeGreaterThanOrEqual(b.y + BREWER_H);
    expect(inBrewer(s.x, s.y, 4)).toBe(false);
    // Up against it, walking up and left slides them along it, past its side.
    s = run(move(s, -1, -1), 2);
    expect(s.x).toBeLessThanOrEqual(b.x - HIKER_HALF);
    expect(s.y).toBe(FEET.top);
    // Tier I has no bottom brewers: the bottom of the kitchen is open floor.
    expect(inBrewer(BREWER_AT[2]!.x + 5, BREWER_AT[2]!.y + 5, 2)).toBe(false);
    expect(inBrewer(BREWER_AT[2]!.x + 5, BREWER_AT[2]!.y + 5, 3)).toBe(true);
  });

  it('a finger (or the bot) walks them to a point and they stop there', () => {
    let s = quiet(4);
    s = run(walkTo(s, 270, 140), 3);
    expect([s.x, s.y, s.goal]).toEqual([270, 140, null]);
    // A point out of the kitchen sends them to its edge.
    s = run(walkTo(s, 100, 300), 5);
    expect([s.x, s.y]).toEqual([FEET.left, FEET.bottom]);
    // The keys take over from a finger.
    s = move(walkTo(s, 300, 100), 0, -1);
    expect(s.goal).toBeNull();
  });

  it('a shift starts in front of the Classic brewer', () => {
    const s = quiet(1);
    expect(spotAt(s)).toMatchObject({ what: 'brewer', index: 0 });
    const b = BREWER_AT[0]!;
    expect(s.x).toBe(b.x + Math.floor(BREWER_W / 2));
    expect(s.y).toBeGreaterThan(b.y + BREWER_H);
  });
});

describe('Cocoa Counter: E does all three, by where the hiker stands', () => {
  it('near a brewer with cocoa: takes 1 mug of its kind onto the tray', () => {
    let s = quiet();
    expect(eDoes(s)).toBe('take');
    s = tap(s);
    expect(s.tray).toEqual([0]);
    expect(s.brewers[0]!.fill).toBe(holdsAt(1) - 1);
    s = goTo(s, 'brewer', 1);
    s = tap(tap(s));
    expect(s.tray).toEqual([0, 1, 1]);
  });

  it('near a dry brewer: nothing to take, E held brews', () => {
    let s = quiet();
    s = { ...s, brewers: s.brewers.map((b) => ({ ...b, fill: 0 })) };
    expect(eDoes(s)).toBe('brew');
    const held = press(s);
    expect(held.tray).toEqual([]);
    expect(held.holding).toBe(true);
    expect(boostedBrewer(held)).toBe(0);
    expect(boostedBrewer(release(held))).toBe(-1);
  });

  it('at a counter’s end: slides the tray’s first mug down that counter', () => {
    let s = quiet();
    s = { ...s, tray: [1, 0] };
    s = goTo(s, 'counter', 2);
    expect(eDoes(s)).toBe('slide');
    s = tap(s);
    expect(s.tray).toEqual([0]);
    expect(s.mugs.map((m) => [m.counter, m.kind])).toEqual([[2, 1]]);
    expect(s.mugs[0]!.x).toBeLessThan(END);
    // An empty tray: nothing to slide.
    expect(eDoes({ ...s, tray: [] })).toBeNull();
  });

  it('a full tray takes no more; away from everything, E does nothing but go down', () => {
    let s = quiet();
    for (let i = 0; i < 10; i++) s = tap(s);
    expect(s.tray).toHaveLength(Math.min(s.trayMax, holdsAt(1)));
    s = { ...s, brewers: s.brewers.map((b) => ({ ...b, fill: holdsAt(1) })), tray: [0, 0, 0, 0] };
    expect(eDoes(s)).toBeNull();
    expect(tap(s).tray).toHaveLength(4);
    s = { ...s, x: 290, y: 120 };
    expect(spotIndexAt(s)).toBe(-1);
    expect(eDoes(s)).toBeNull();
    const after = press(s);
    expect(after.tray).toEqual(s.tray);
    expect(after.holding).toBe(true);
  });

  it('the nearest wins: each counter’s end is its own, even five counters close together', () => {
    let s = quiet(5);
    for (let c = 0; c < 5; c++) {
      s = { ...s, x: FEET.left, y: counterY(c, 5) + 4 };
      expect(spotAt(s)).toMatchObject({ what: 'counter', index: c });
    }
  });

  it('a counter’s end reaches as far as a brewer does, from where the feet can stand by the rail', () => {
    let s = quiet(3);
    const y = counterY(1, s.counters);
    // Stopped a few steps off the rail, or a little above or below the counter: still its end.
    for (const [dx, dy] of [
      [10, 0],
      [0, 10],
      [6, -8],
    ] as const) {
      s = { ...s, x: FEET.left + dx, y: y + dy };
      expect(spotAt(s), `${dx}, ${dy}`).toMatchObject({ what: 'counter', index: 1 });
    }
    s = { ...s, x: FEET.left + CC.reach + 2, y };
    expect(spotAt(s)?.what === 'counter').toBe(false);
  });
});

describe('Cocoa Counter: the brewers', () => {
  it('hold [5, 5, 4, 4, 3] mugs by tier, full at the start', () => {
    expect(([1, 2, 3, 4, 5] as Tier[]).map(holdsAt)).toEqual([5, 5, 4, 4, 3]);
    for (const t of [1, 2, 3, 4, 5] as Tier[]) {
      const s = newCocoaCounter({ tier: t }, ['a'], 1);
      expect(s.holds).toBe(holdsAt(t));
      expect(s.brewers.every((b) => b.fill === holdsAt(t))).toBe(true);
    }
  });

  it('only brew once dry: a brewer with cocoa left stays as it is', () => {
    let s = quiet();
    s = tap(s);
    s = run(s, CC.batchSec * 2);
    expect(s.brewers[0]!.fill).toBe(holdsAt(1) - 1);
  });

  it('a dry brewer brews a full batch in [6] s, then it’s full again', () => {
    let s = quiet();
    for (let i = 0; i < holdsAt(1); i++) s = tap({ ...s, tray: [] });
    expect(s.brewers[0]!.fill).toBe(0);
    // Standing there without E held: the usual speed.
    s = run(s, CC.batchSec / 2);
    expect(s.brewers[0]!.brew).toBeCloseTo(0.5, 1);
    expect(s.brewers[0]!.fill).toBe(0);
    s = run(s, CC.batchSec / 2 + 0.05);
    expect(s.brewers[0]!.fill).toBe(holdsAt(1));
    expect(s.brewers[0]!.brew).toBe(0);
  });

  it('×[3] faster while E is held there (only that brewer)', () => {
    expect([CC.batchSec, CC.heldTimes]).toEqual([6, 3]);
    let s = quiet();
    s = { ...s, brewers: s.brewers.map((b) => ({ ...b, fill: 0 })) };
    s = press(s);
    s = run(s, CC.batchSec / CC.heldTimes + 0.05);
    expect(s.brewers[0]!.fill).toBe(holdsAt(1));
    // The other one brewed at the usual speed.
    expect(s.brewers[1]!.fill).toBe(0);
    expect(s.brewers[1]!.brew).toBeCloseTo(1 / CC.heldTimes, 1);
    // Let go halfway: back to the usual speed.
    const half = CC.batchSec / CC.heldTimes / 2;
    s = { ...s, brewers: s.brewers.map((b) => ({ ...b, fill: 0, brew: 0 })) };
    s = run(s, half);
    s = run(release(s), half);
    expect(s.brewers[0]!.fill).toBe(0);
    expect(s.brewers[0]!.brew).toBeCloseTo((half * CC.heldTimes + half) / CC.batchSec, 1);
  });

  it('the Gallery’s brewer and tray sizes', () => {
    const s = newCocoaCounter({ tier: 2, holds: 3, trayMax: 2 }, ['a'], 1);
    expect([s.holds, s.trayMax]).toEqual([3, 2]);
    expect(s.brewers.map((b) => b.fill)).toEqual([3, 3]);
  });

  it('stand in the kitchen’s corners: 2 up top, 2 below, only the first at fewer kinds', () => {
    const at = (t: Tier) =>
      newCocoaCounter({ tier: t }, ['a'], 1).spots.filter((p) => p.what === 'brewer');
    expect(at(1).map((p) => p.index)).toEqual([0, 1]);
    expect(at(3).map((p) => p.index)).toEqual([0, 1, 2]);
    expect(at(5).map((p) => p.index)).toEqual([0, 1, 2, 3]);
    const [tl, tr, bl, br] = BREWER_AT;
    expect(tl!.y).toBe(tr!.y);
    expect(bl!.y).toBe(br!.y);
    expect(tl!.x).toBe(bl!.x);
    expect(tr!.x).toBe(br!.x);
    expect(tl!.x).toBeGreaterThan(END);
    expect(tr!.x + BREWER_W).toBeLessThanOrEqual(320);
    expect(bl!.y).toBeGreaterThan(counterY(4, 5));
  });
});

describe('Cocoa Counter: the tray', () => {
  it('slides the mugs in the order they were taken, the first first', () => {
    let s = quiet();
    s = tap(s); // Classic
    s = goTo(s, 'brewer', 1);
    s = tap(tap(s)); // Marshmallow, twice
    expect(s.tray).toEqual([0, 1, 1]);
    s = goTo(s, 'counter', 1);
    s = tap(s);
    expect(s.tray).toEqual([1, 1]);
    expect(s.mugs.map((m) => [m.counter, m.kind])).toEqual([[1, 0]]);
    s = tap(s);
    expect(s.mugs.map((m) => m.kind)).toEqual([0, 1]);
  });
});

describe('Cocoa Counter: serving', () => {
  it('the first patron a mug reaches who wants its kind takes it; others let it pass', () => {
    let s = quiet();
    s = {
      ...s,
      tray: [0],
      patrons: [patron(50, 0, 120, one(1)), patron(51, 0, 40, one(0))],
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
    s = { ...s, tray: [0, 0, 2], patrons: [patron(50, 0, 110, several)] };
    expect(wants(s.patrons[0]!, 0)).toBe(true);
    expect(wants(s.patrons[0]!, 1)).toBe(false);
    s = goTo(s, 'counter', 0);
    s = run(tap(s), 1.5);
    let p = s.patrons[0]!;
    expect([s.served, p.state, p.got]).toEqual([1, 'walk', [0]]);
    // A second Classic slides past them (a miss); the Peppermint warms them up.
    s = run(tap(s), 2.5);
    expect(s.misses.map((m) => m.why)).toEqual(['mug']);
    s = run(tap(s), 1.5);
    p = s.patrons[0]!;
    expect(s.served).toBe(2);
    expect(p.state).not.toBe('walk');
  });

  it('a patron who reaches the rail still cold is a miss', () => {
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
    expect(spotAt(s)).toMatchObject({ what: 'brewer', index: 0 });
    expect(s.brewers.every((b) => b.fill === s.holds)).toBe(true);
  });

  it('so does the shift’s clock', () => {
    let s = quiet();
    s = run(s, CC.tiers[1].clockSec + 0.1);
    expect(s.shiftOver || s.over).toBe(true);
    expect(result(run(s, 5)).wins).toEqual({ a: {} });
  });
});

describe('Cocoa Counter by tier', () => {
  it('kinds [2, 2, 3, 4, 4] and counters [3, 3, 4, 4, 5], a brewer for each kind', () => {
    const rows = ([1, 2, 3, 4, 5] as Tier[]).map((t) => {
      const s = newCocoaCounter({ tier: t }, ['a'], 1);
      const brewers = s.spots.filter((p) => p.what === 'brewer').length;
      return [s.kinds, s.counters, s.brewers.length, brewers];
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

  it('patrons walk faster by tier: [6, 7, 8, 9, 10] px/s over the old counters, the same time over the new', () => {
    const old = [6, 7, 8, 9, 10];
    const walks = ([1, 2, 3, 4, 5] as Tier[]).map((t) => CC.tiers[t].walk);
    // The rail moved from 250 to END (52, section 7): each walk takes as long as before.
    walks.forEach((w, k) => {
      const before = (250 - PATRON_W - ENTER) / old[k]!;
      const now = (END - PATRON_W - ENTER) / w;
      expect(now).toBeCloseTo(before, 0);
    });
    // Tier I: no one reaches the rail within a shift.
    expect((END - PATRON_W - ENTER) / walks[0]!).toBeGreaterThan(CC.tiers[1].clockSec);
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
        if (i % 200 === 0) s = i % 400 === 0 ? move(s, -1, 1) : move(s, 0, 0);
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
          else if (a) s = walkToSpot(s, a.to);
          s = tick(s, DT);
        }
        if (Object.keys(result(s).wins?.a ?? {}).length) good++;
      }
      expect(good).toBeGreaterThanOrEqual(5);
    }
  });
});
