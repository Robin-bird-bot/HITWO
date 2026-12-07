/**
 * Cocoa Counter, rebuilt (50-gallery-mode-fixes-and-new-looks.md, section
 * 6.6; 52-gallery-dodge-biome-games-and-muffin.md, sections 7 and 12): free
 * movement in the kitchen; E's three uses by where the hiker stands; a dry
 * brewer brews a batch, faster while E is held; what a brewer holds by tier;
 * the tray's order; the first matching patron takes a mug; a mug no one
 * wants is a miss; several-mug wishes; kinds and counters by tier. And the
 * wishes by tier and the bot.
 *
 * Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, sections 18 and 22): one
 * shift for the party, its time, patrons at once and misses by party size;
 * colors dealt evenly; serving counts for the patron's hiker; prizes per
 * hiker at each step, the top one out of reach for 4 hikers and in reach for
 * one; and the chef, who blocks the hiker and never seals a brewer.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { Tier } from '../types';
import { seedRng } from '../../engine/rng';
import { prizeLabel, winText } from '../prizes/prizes';
import { cocoaCounterBot, sharpCocoaBot, type CocoaBot } from './bot';
import {
  atOnceFor,
  perCounterFor,
  blocked,
  boostedBrewer,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  CHEF_DEPTH,
  CHEF_HALF,
  CHEF_SPOTS,
  chefSpots,
  colorMost,
  counterY,
  END,
  ENTER,
  FEET,
  HIKER_HALF,
  holdsAt,
  inBrewer,
  inChef,
  itemTierFor,
  missesFor,
  move,
  newCocoaCounter,
  PATRON_W,
  prizesFor,
  press,
  release,
  result,
  servedAll,
  shiftSecFor,
  spotAt,
  spotIndexAt,
  stepFor,
  tick,
  topAt,
  eDoes,
  walkTo,
  walkToSpot,
  wants,
  winFor,
  type Chef,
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

/** A shift with nobody coming in (and no chef), so a test can place its own patrons. */
const quiet = (tier: Tier = 1, order = ['a']): CocoaCounterState => ({
  ...newCocoaCounter({ tier }, order, 1),
  nextIn: 999,
  chef: null,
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

const patron = (id: number, counter: number, x: number, wish: Wish, owner = 'a'): Patron => ({
  id,
  counter,
  x,
  look: 0,
  owner,
  wish,
  got: [],
  state: 'walk',
  t: 0,
});

/** A whole shift played by a bot. */
const playBot = (bot: CocoaBot, tier: Tier, order: readonly string[], seed: number) => {
  let s = newCocoaCounter({ tier }, order, seed);
  const mem = {};
  for (let i = 0; i < 200 * 120 && !s.shiftOver; i++) {
    const a = bot(s, mem);
    if (a === 'press') s = press(s);
    else if (a === 'release') s = release(s);
    else if (a) s = walkToSpot(s, a.to);
    s = tick(s, DT);
  }
  return s;
};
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
    expect(s.served).toEqual({ a: 1 });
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
    expect(servedAll(s)).toBe(2);
    expect(s.patrons.every((p) => p.state !== 'walk')).toBe(true);
  });

  it('a mug nobody wants falls off the door end: a miss', () => {
    let s = quiet();
    s = { ...s, tray: [0], patrons: [patron(50, 2, 100, one(1))] };
    s = goTo(s, 'counter', 2);
    s = run(tap(s), 3);
    expect(servedAll(s)).toBe(0);
    expect(s.misses.map((m) => [m.why, m.counter])).toEqual([['mug', 2]]);
    expect(s.mugs).toEqual([]);
  });

  it('a "several" patron takes each kind once, waits for every mug, then leaves: served once warm', () => {
    let s = quiet(3);
    const several: Wish = { mode: 'several', kinds: [0, 2] };
    s = { ...s, tray: [0, 0, 2], patrons: [patron(50, 0, 110, several)] };
    expect(wants(s.patrons[0]!, 0)).toBe(true);
    expect(wants(s.patrons[0]!, 1)).toBe(false);
    s = goTo(s, 'counter', 0);
    s = run(tap(s), 1.5);
    let p = s.patrons[0]!;
    // One mug in: not served right yet.
    expect([s.served.a, p.state, p.got]).toEqual([0, 'walk', [0]]);
    // A second Classic slides past them (a miss); the Peppermint warms them up.
    s = run(tap(s), 2.5);
    expect(s.misses.map((m) => m.why)).toEqual(['mug']);
    s = run(tap(s), 1.5);
    p = s.patrons[0]!;
    expect(s.served.a).toBe(1);
    expect(p.state).not.toBe('walk');
  });

  it('serving a patron right counts for the hiker in their color', () => {
    let s = quiet(1, ['a', 'b', 'c']);
    s = {
      ...s,
      tray: [0, 1],
      patrons: [patron(50, 0, 120, one(0), 'b'), patron(51, 1, 120, one(1), 'c')],
    };
    s = goTo(s, 'counter', 0);
    s = tap(s);
    s = goTo(s, 'counter', 1);
    s = run(tap(s), 2.5);
    expect(s.served).toEqual({ a: 0, b: 1, c: 1 });
  });

  it('a patron who reaches the rail still cold is a miss', () => {
    let s = quiet();
    s = { ...s, patrons: [patron(50, 1, END - 30, one(0))] };
    s = run(s, 1.5);
    expect(s.misses.map((m) => [m.why, m.counter])).toEqual([['cold', 1]]);
    expect(s.patrons).toEqual([]);
  });

  it('[3] misses end a hiker’s shift alone, [1] more for each hiker after the first', () => {
    expect([CC.misses, CC.missesPerHiker]).toEqual([3, 1]);
    expect([1, 2, 3, 4].map(missesFor)).toEqual([3, 4, 5, 6]);
    const missAll = (order: string[], n: number) => {
      let s = quiet(1, order);
      s = { ...s, tray: Array<number>(n).fill(0), trayMax: n };
      s = goTo(s, 'counter', 0);
      for (let k = 0; k < n; k++) s = run(tap(s), 0.3);
      return run(s, 3);
    };
    expect(missAll(['a'], 2).shiftOver).toBe(false);
    expect(missAll(['a'], 3).shiftOver).toBe(true);
    expect(missAll(['a', 'b', 'c'], 4).shiftOver).toBe(false);
    expect(missAll(['a', 'b', 'c'], 5).shiftOver).toBe(true);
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
  });
});

describe('Cocoa Counter: the bot', () => {
  it('the same seed and the same presses give the same shift (the chef too)', () => {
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
        for (let i = 0; i < 70 * 120 && !s.over; i++) {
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

// ── Dec 7 (53, sections 18 and 22) ─────────────────────────────────────────

const PARTY = ['a', 'b', 'c', 'd'];
const TIERS: Tier[] = [1, 2, 3, 4, 5];

/** Every patron who comes in during a shift, by owner, as fast as the door lets them (the counters cleared each tick). */
const dealt = (tier: Tier, order: readonly string[], seed: number) => {
  let s = newCocoaCounter({ tier }, order, seed);
  const owners: string[] = [];
  let seen = -1;
  while (!s.shiftOver) {
    s = tick({ ...s, patrons: [] }, DT);
    for (const p of s.patrons) {
      if (p.id > seen) {
        owners.push(p.owner);
        seen = p.id;
      }
    }
  }
  return owners;
};

describe('Cocoa Counter: one shift for the party', () => {
  it('[60] s, plus [20] s for each hiker after the first', () => {
    expect([CC.shiftSec, CC.shiftPerHikerSec]).toEqual([60, 20]);
    expect([1, 2, 3, 4].map(shiftSecFor)).toEqual([60, 80, 100, 120]);
    for (const n of [1, 2, 3, 4]) {
      const s = newCocoaCounter({ tier: 1 }, PARTY.slice(0, n), 1);
      expect([s.shiftSec, s.clock, s.missesMax]).toEqual([
        shiftSecFor(n),
        shiftSecFor(n),
        missesFor(n),
      ]);
    }
    // The Gallery's Time sets it instead.
    expect(newCocoaCounter({ tier: 1, time: 15 }, PARTY, 1).shiftSec).toBe(15);
  });

  it('the first hiker in line works the whole shift; it ends once, for everyone', () => {
    let s = quiet(2, ['b', 'a', 'c']);
    expect(s.server).toBe('b');
    s = run(s, shiftSecFor(3) - 0.5);
    expect([s.shiftOver, s.server]).toEqual([false, 'b']);
    s = run(s, 1);
    expect(s.shiftOver).toBe(true);
    expect(s.over).toBe(false);
    // The results stay up [4] s, then it's over.
    s = run(s, CC.endSec + 0.1);
    expect(s.over).toBe(true);
    expect(Object.keys(result(s).wins ?? {}).sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('Cocoa Counter: patrons at once', () => {
  it('[6] cold patrons at most, plus [3] for each hiker after the first', () => {
    expect([CC.atOnce, CC.atOncePerHiker]).toEqual([6, 3]);
    expect([1, 2, 3, 4].map(atOnceFor)).toEqual([6, 9, 12, 15]);
    expect(
      [1, 2, 3, 4].map((n) => newCocoaCounter({ tier: 1 }, PARTY.slice(0, n), 1).atOnce),
    ).toEqual([6, 9, 12, 15]);
  });

  it('the counters can hold the most at once for every party and tier (each holds more if need be)', () => {
    for (const t of [1, 2, 3, 4, 5] as const)
      for (const n of [1, 2, 3, 4]) {
        const counters = CC.tiers[t].counters;
        const each = perCounterFor(atOnceFor(n), counters);
        expect(each).toBeGreaterThanOrEqual(CC.perCounter);
        expect(each * counters).toBeGreaterThanOrEqual(atOnceFor(n));
      }
    // A party of 4 at Tier I's 3 counters: 5 a counter for its 15.
    expect(perCounterFor(15, 3)).toBe(5);
    expect(perCounterFor(6, 3)).toBe(CC.perCounter);
  });

  it('a party of 4 at Tier I can have 15 cold patrons in at once', () => {
    const party = PARTY.slice(0, 4);
    const most = atOnceFor(4);
    // 14 in, spread over Tier I's 3 counters (5, 5 and 4), clear of the door and short of the
    // counters' ends: one more may come in.
    const cold = Array.from({ length: most - 1 }, (_, k) =>
      patron(100 + k, k % 3, 40 + 20 * Math.floor(k / 3), one(0)),
    );
    const base = { ...quiet(1, party), nextIn: 0 };
    expect(tick({ ...base, patrons: cold }, DT).patrons).toHaveLength(most);
  });

  it('nobody comes in while the café has its most cold patrons', () => {
    for (const n of [1, 2]) {
      const most = atOnceFor(n);
      // Tier V's 5 counters, filled round from the first, clear of the door.
      const cold = Array.from({ length: most }, (_, k) =>
        patron(100 + k, k % 5, 60 + 30 * Math.floor(k / 5), one(0)),
      );
      const base = { ...quiet(5, PARTY.slice(0, n)), nextIn: 0 };
      expect(tick({ ...base, patrons: cold }, DT).patrons).toHaveLength(most);
      expect(tick({ ...base, patrons: cold.slice(1) }, DT).patrons).toHaveLength(most);
      // Served patrons don't count.
      const warm = cold.map((p, k) => (k === 0 ? { ...p, state: 'drink' as const } : p));
      expect(tick({ ...base, patrons: warm }, DT).patrons).toHaveLength(most + 1);
    }
  });

  it('all shift long, never more than that many cold', () => {
    for (const n of [1, 3]) {
      let s = { ...newCocoaCounter({ tier: 5 }, PARTY.slice(0, n), 3), missesMax: 999 };
      let most = 0;
      while (!s.shiftOver) {
        s = tick(s, DT);
        most = Math.max(most, s.patrons.filter((p) => p.state === 'walk').length);
      }
      expect(most).toBeLessThanOrEqual(atOnceFor(n));
      expect(most).toBeGreaterThan(atOnceFor(n) - 2);
    }
  });
});

describe('Cocoa Counter: hikers’ colors', () => {
  it('alone, every patron wears the hiker’s color', () => {
    expect(new Set(dealt(1, ['a'], 4))).toEqual(new Set(['a']));
  });

  it('dealt in shuffled rounds: each hiker as many as the others, within one, all shift', () => {
    for (const n of [2, 3, 4]) {
      const order = PARTY.slice(0, n);
      const owners = dealt(3, order, 5);
      const count: Record<string, number> = {};
      const rounds = new Set<string>();
      owners.forEach((o, k) => {
        count[o] = (count[o] ?? 0) + 1;
        const c = order.map((id) => count[id] ?? 0);
        expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(1);
        if ((k + 1) % n === 0) rounds.add(owners.slice(k + 1 - n, k + 1).join(''));
      });
      // Each round is every hiker once, not always in the same order.
      for (const r of rounds) expect([...r].sort().join('')).toBe(order.join(''));
      expect(rounds.size).toBeGreaterThan(1);
    }
  });
});

describe('Cocoa Counter: prizes per hiker', () => {
  it('steps at [2] and [4] served, and the top', () => {
    expect(CC.prizes.at).toEqual([2, 4]);
    for (const t of TIERS) {
      expect([0, 1, 2, 3, 4, topAt(t) - 1, topAt(t)].map((n) => stepFor(n, t))).toEqual([
        0, 0, 1, 1, 2, 2, 3,
      ]);
    }
  });

  it('each step adds to the last: a bundle and Morale; Energy and [5] caps; an item a tier up, more resources and party XP', () => {
    const PZ = BALANCE.minigames.prizes;
    const pool = ['wood', 'stone'];
    const kinds = (n: number, t: Tier) =>
      prizesFor(n, t, seedRng(1), pool).map((p) => (p.kind === 'stat' ? p.stat : p.kind));
    expect(kinds(1, 3)).toEqual([]);
    expect(kinds(2, 3)).toEqual(['resources', 'morale']);
    expect(kinds(4, 3)).toEqual(['resources', 'morale', 'energy', 'caps']);
    expect(kinds(topAt(3), 3)).toEqual([
      'resources',
      'morale',
      'energy',
      'caps',
      'item',
      'resources',
      'xp',
    ]);
    for (const t of TIERS) {
      const w = winFor(topAt(t), t, seedRng(2), pool);
      expect(w.resources).toHaveLength(
        PZ.resources[CC.prizes.bundle][t] + PZ.resources[CC.prizes.extra][t],
      );
      expect(w.resources!.every((id) => pool.includes(id))).toBe(true);
      expect(w.morale).toBe(PZ.morale[t]);
      expect(w.energy).toBe(PZ.stat.medium[t]);
      expect(w.caps).toBe(CC.prizes.caps);
      expect(w.items).toEqual(['tierUp']);
      expect(w.itemTier).toBe(itemTierFor(t));
      expect(w.xp).toBe(CC.prizes.xpPerTier * t);
    }
  });

  it('the top item is a tier above the challenge’s, Tier IV at most', () => {
    expect(TIERS.map(itemTierFor)).toEqual([2, 3, 4, 4, 4]);
    const w = winFor(topAt(3), 3, seedRng(3), ['wood']);
    expect(winText(w)).toContain('A TIER IV ITEM');
    expect(winText(w)).toContain(`+${CC.prizes.xpPerTier * 3} XP`);
    expect(prizeLabel({ kind: 'xp', n: 12 })).toBe('+12 XP');
    expect(prizeLabel({ kind: 'item', item: 'tierUp', tier: 2 })).toBe('A TIER II ITEM');
  });

  it('when the shift ends, each hiker wins by the patrons in their color', () => {
    let s: CocoaCounterState = {
      ...quiet(3, PARTY),
      served: { a: topAt(3), b: 4, c: 2, d: 1 },
      clock: DT / 2,
    };
    s = run(s, CC.endSec + 0.1);
    const wins = result(s).wins!;
    expect(wins.a).toMatchObject({ items: ['tierUp'], itemTier: 4, xp: 12, caps: CC.prizes.caps });
    expect(wins.b).toMatchObject({ caps: CC.prizes.caps });
    expect([wins.b?.xp, wins.b?.items]).toEqual([undefined, undefined]);
    expect(wins.c?.morale).toBeGreaterThan(0);
    expect(wins.c?.energy).toBeUndefined();
    expect(wins.d).toEqual({});
  });
});

describe('Cocoa Counter: the top prize’s reach', () => {
  it('out of reach for 4 hikers: more than the most patrons of one color that can come in', () => {
    for (const t of TIERS) {
      expect(topAt(t)).toBeGreaterThan(colorMost(t, 4));
      // The bound holds: with the counters cleared every tick, patrons come in as fast as they can.
      for (const seed of [1, 2]) {
        const owners = dealt(t, PARTY, seed);
        for (const id of PARTY) {
          expect(owners.filter((o) => o === id).length).toBeLessThanOrEqual(colorMost(t, 4));
        }
      }
    }
  });

  it('the sharp bot with 4 hikers: nobody reaches the top', () => {
    for (const t of [1, 4] as Tier[]) {
      const s = playBot(sharpCocoaBot, t, PARTY, 1);
      for (const id of PARTY) expect(stepFor(s.served[id] ?? 0, t)).toBeLessThan(3);
    }
  });

  it('alone, good play reaches the top at Tiers I–III', () => {
    for (const t of [1, 2, 3] as Tier[]) {
      for (const seed of [1, 2]) {
        const s = playBot(sharpCocoaBot, t, ['a'], seed);
        expect(s.served.a).toBeGreaterThanOrEqual(topAt(t));
      }
    }
  });

  it('the bot serves the party’s colors fairly', () => {
    for (const seed of [1, 2]) {
      const s = playBot(sharpCocoaBot, 2, ['a', 'b'], seed);
      const n = ['a', 'b'].map((id) => s.served[id] ?? 0);
      expect(Math.min(...n)).toBeGreaterThanOrEqual(CC.prizes.at[1]);
      expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(2);
    }
  });
});

describe('Cocoa Counter: the chef', () => {
  /** A Tier IV shift with nobody coming in, the chef where a test puts him. */
  const withChef = (chef: Partial<Chef>, at: { x: number; y: number }): CocoaCounterState => ({
    ...newCocoaCounter({ tier: 4 }, ['a'], 1),
    nextIn: 999,
    chef: { x: 268, y: 120, spot: 0, wait: 999, facing: -1, ...chef },
    ...at,
  });

  it('comes from Tier IV, at one of his [4] spots', () => {
    expect(CC.chef.fromTier).toBe(4);
    expect(CHEF_SPOTS).toHaveLength(CC.chef.spots);
    expect(new Set(CHEF_SPOTS.map((p) => `${p.x},${p.y}`)).size).toBe(CHEF_SPOTS.length);
    expect(chefSpots(4)).toEqual(CHEF_SPOTS);
    for (const t of TIERS) {
      const c = newCocoaCounter({ tier: t }, ['a'], 1).chef;
      if (t < 4) expect(c).toBeNull();
      else expect(CHEF_SPOTS).toContainEqual({ x: c!.x, y: c!.y });
    }
  });

  it('stands [2–3] s at a spot, then walks to another', () => {
    expect(CC.chef.standSec).toEqual([2, 3]);
    let s = { ...newCocoaCounter({ tier: 4 }, ['a'], 6), nextIn: 999 };
    const stands = [s.chef!.wait];
    const spots = [s.chef!.spot];
    let wait = s.chef!.wait;
    for (let i = 0; i < 40 / DT; i++) {
      s = tick(s, DT);
      const c = s.chef!;
      if (c.wait > wait) {
        stands.push(c.wait);
        spots.push(c.spot);
        expect(CHEF_SPOTS[c.spot]).toEqual({ x: c.x, y: c.y });
      }
      wait = c.wait;
    }
    expect(stands.length).toBeGreaterThan(5);
    for (const w of stands) {
      expect(w).toBeGreaterThanOrEqual(2);
      expect(w).toBeLessThanOrEqual(3);
    }
    spots.slice(1).forEach((p, k) => expect(p).not.toBe(spots[k]));
    expect(new Set(spots).size).toBeGreaterThanOrEqual(3);
  });

  it('the hiker can’t walk through him', () => {
    let s = move(withChef({}, { x: 240, y: 120 }), 1, 0);
    s = run(s, 2);
    expect(s.x).toBeLessThanOrEqual(268 - CHEF_HALF - HIKER_HALF);
    expect(s.x).toBeGreaterThan(268 - CHEF_HALF - HIKER_HALF - 1);
    expect(s.y).toBe(120);
    expect(inChef(s.x, s.y, s.chef)).toBe(false);
  });

  it('a finger (or the bot) sent past him walks round him', () => {
    let s = walkTo(withChef({}, { x: 240, y: 120 }), 296, 120);
    let touched = false;
    for (let i = 0; i < 5 / DT && s.goal; i++) {
      s = tick(s, DT);
      touched ||= inChef(s.x, s.y, s.chef);
    }
    expect([s.x, s.y, s.goal]).toEqual([296, 120, null]);
    expect(touched).toBe(false);
  });

  it('he waits rather than walk into the hiker, then goes on', () => {
    let s = withChef({ x: 268, y: 90, spot: 2, wait: 0 }, { x: 268, y: 110 });
    s = run(s, 1);
    expect(s.chef!.y).toBeGreaterThan(100);
    expect(s.chef!.y).toBeLessThanOrEqual(110 - CHEF_DEPTH);
    expect([s.x, s.y]).toEqual([268, 110]);
    s = walkTo(s, 230, 110);
    s = run(s, 2.5);
    expect(s.chef).toMatchObject({ ...CHEF_SPOTS[2], spot: 2 });
    expect(s.chef!.wait).toBeGreaterThan(0);
  });

  it('never seals a brewer or a counter’s end: wherever he walks, every spot is clear and joined', () => {
    const W = FEET.right - FEET.left + 1;
    const H = FEET.bottom - FEET.top + 1;
    const at = (x: number, y: number) => (y - FEET.top) * W + (x - FEET.left);
    // Where he stands, and every [12]th of the way along each walk between two spots.
    const places: { x: number; y: number }[] = [];
    CHEF_SPOTS.forEach((a, i) =>
      CHEF_SPOTS.slice(i + 1).forEach((b) => {
        for (let k = 0; k <= 12; k++) {
          places.push({ x: a.x + ((b.x - a.x) * k) / 12, y: a.y + ((b.y - a.y) * k) / 12 });
        }
      }),
    );
    for (const tier of [4, 5] as Tier[]) {
      const base = newCocoaCounter({ tier }, ['a'], 1);
      for (const c of places) {
        const s = { kinds: base.kinds, chef: { ...c, spot: 0, wait: 0, facing: -1 as const } };
        // The floor the feet can stand on (1-unit steps), flooded from the first spot.
        const free = new Uint8Array(W * H);
        for (let y = FEET.top; y <= FEET.bottom; y++)
          for (let x = FEET.left; x <= FEET.right; x++) free[at(x, y)] = blocked(s, x, y) ? 0 : 1;
        for (const p of base.spots) expect(free[at(p.x, p.y)]).toBe(1);
        const seen = new Uint8Array(W * H);
        const todo = new Int32Array(W * H);
        const first = base.spots[0]!;
        let n = 0;
        todo[n++] = at(first.x, first.y);
        seen[todo[0]!] = 1;
        while (n > 0) {
          const k = todo[--n]!;
          const x = k % W;
          const next = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W];
          for (const q of next) {
            if (q < 0 || q >= W * H || !free[q] || seen[q]) continue;
            seen[q] = 1;
            todo[n++] = q;
          }
        }
        for (const p of base.spots) expect(seen[at(p.x, p.y)]).toBe(1);
      }
    }
  });
});
