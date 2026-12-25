/** Cocoa Counter with everyone in one kitchen (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { cocoaSeatBot } from './bot';
import {
  COCOA_COUNTER_RULES as RULES,
  inChef,
  newCocoaCounter,
  result,
  servedAll,
  shiftSecFor,
  spotAt,
  stepOf,
  teamServed,
  viewOf,
  viewsOf,
  type CocoaCounterState,
  type Server,
} from './logic';

const CC = BALANCE.minigames.cocoaCounter;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 2, di: 1 };
const game = (tier: Tier = 2, more: { time?: number; seed?: number } = {}) =>
  newCocoaCounter(
    { tier, seats: SEATS, ...(more.time ? { time: more.time } : {}) },
    ORDER,
    more.seed ?? 8,
  );
const run = (s0: CocoaCounterState, sec: number) => {
  let s = s0;
  for (let k = 0; k < Math.ceil(sec / RULES.sec); k++) s = RULES.step(s, RULES.sec);
  return s;
};
const put = (s: CocoaCounterState, seat: number, more: Partial<Server>): CocoaCounterState => ({
  ...s,
  servers: { ...s.servers, [seat]: { ...s.servers![seat]!, ...more } },
});
const spotOf = (s: CocoaCounterState, what: 'brewer' | 'counter', index: number) =>
  s.spots.findIndex((p) => p.what === what && p.index === index);

describe('Cocoa Counter together', () => {
  it('each player’s first hiker works the whole shift, side by side', () => {
    const s = game();
    expect(viewsOf(s).map((v) => v.server)).toEqual(['ana', 'bo', 'cy']);
    expect(new Set(viewsOf(s).map((v) => v.x)).size).toBe(3);
    expect(s.shiftSec).toBe(shiftSecFor(4));
    expect(s.coop).toBeUndefined();
    expect(newCocoaCounter({ tier: 2 }, ORDER, 8).servers).toBeUndefined();
  });

  it('each has their own walk, tray and E; the brewers are shared', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    // Bo starts by the Marshmallow brewer, Ana at the Classic one.
    t.act(0, 'press');
    t.act(1, { walk: [0, 1] });
    expect(viewOf(t.sims[0]!.now(), 0).tray).toEqual([0]);
    expect(viewOf(t.sims[1]!.now(), 1).dir).toEqual({ x: 0, y: 1 });
    t.run(20);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(s.brewers[0]!.fill).toBe(s.holds - 1);
      expect(viewsOf(s).map((v) => v.tray)).toEqual([[0], [], []]);
      expect(viewsOf(s).map((v) => v.holding)).toEqual([true, false, false]);
      expect(viewOf(s, 1).y).toBeGreaterThan(viewOf(s, 0).y);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
    // Someone with no hiker in it only looks on.
    const s = game();
    expect(RULES.act(s, 'press', 3)).toBe(s);
  });

  it('the last mug goes to whoever takes it first', () => {
    const s0 = game();
    const at = s0.spots[spotOf(s0, 'brewer', 0)]!;
    let s = put(put(s0, 0, { x: at.x, y: at.y }), 1, { x: at.x, y: at.y });
    s = { ...s, brewers: s.brewers.map((b) => ({ ...b, fill: 1 })) };
    s = RULES.act(RULES.act(s, 'take', 1), 'take', 0);
    expect(viewsOf(s).map((v) => v.tray)).toEqual([[], [0], []]);
    expect(s.brewers[0]!.fill).toBe(0);
  });

  it('anyone’s E brews a dry brewer faster, and two brew no faster than one', () => {
    const s0 = game();
    const at = s0.spots[spotOf(s0, 'brewer', 0)]!;
    const dry = { ...s0, brewers: s0.brewers.map((b) => ({ ...b, fill: 0 })) };
    const by = (n: number) => {
      let s: CocoaCounterState = dry;
      for (let seat = 0; seat < n; seat++)
        s = RULES.act(put(s, seat, { x: at.x, y: at.y }), 'press', seat);
      return run(s, 0.5).brewers[0]!.brew;
    };
    expect(by(1)).toBeCloseTo(by(0) * CC.heldTimes);
    expect(by(2)).toBeCloseTo(by(1));
  });

  it('the chef waits for anyone in his way', () => {
    const s0 = game(4);
    const chef = { x: 268, y: 100, spot: 0, wait: 0, facing: 1 as const };
    // His first spot is right above; Cy stands on the way.
    const s = run(put({ ...s0, chef }, 2, { x: 268, y: 94 }), 0.5);
    expect(s.chef!.y).toBeGreaterThan(98);
    expect(viewsOf(s).some((v) => inChef(v.x, v.y, s.chef))).toBe(false);
    expect(run({ ...s0, chef }, 0.5).chef!.y).toBeLessThan(s.chef!.y);
  });

  it('a player’s hikers count together, and everyone wins by their own', () => {
    const s0 = game(2, { time: 1 });
    const s = run({ ...s0, served: { ana: 2, bo: 1, cy: 0, di: 3 } }, 1.1);
    expect(s.shiftOver).toBe(true);
    expect(teamServed(s, 'bo')).toBe(4);
    expect(ORDER.map((id) => stepOf(s, id))).toEqual([1, 1, 0, 1]);
    const { wins } = result(s);
    expect(Object.keys(wins ?? {}).filter((id) => wins![id]!.morale)).toEqual(['ana', 'bo', 'di']);
    for (const v of viewsOf(s)) expect(v.holding).toBe(false);
  });

  it('patrons come in more often with more players', () => {
    const came = (seats: Record<string, number>) => {
      const s = newCocoaCounter({ tier: 1, seats, extraLives: 99 }, ORDER, 5);
      return run(s, 60).ids;
    };
    const one = came({ ana: 0, bo: 0, cy: 0, di: 0 });
    expect(came({ ana: 0, bo: 1, cy: 2, di: 3 })).toBeGreaterThan(one);
  });

  it('bots play it out on three devices, the same everywhere, and it can be sent', () => {
    for (const tier of [2, 5] as const) {
      const start = game(tier, { time: 40 });
      expect(unpackGame(packGame(start))).toEqual(start);
      const ends = playShared(start, RULES, cocoaSeatBot, { seed: tier });
      expect(ends[0]!.over).toBe(true);
      expect(servedAll(ends[0]!)).toBeGreaterThan(8);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });

  it('hikers walk through each other', () => {
    const s0 = game();
    const [a, b] = [viewOf(s0, 0), viewOf(s0, 1)];
    let s = put(s0, 1, { y: a.y });
    s = run(RULES.act(s, { walk: [1, 0] }, 0), 0.5);
    expect(viewOf(s, 0).x).toBeGreaterThan(b.x);
    expect(spotAt(viewOf(s, 0))).toBeDefined();
  });
});
