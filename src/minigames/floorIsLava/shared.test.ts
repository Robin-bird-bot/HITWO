/** Floor Is Lava with a climber from each player (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { current, playing } from '../quick/turns';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { floorIsLavaSeatBot } from './bot';
import {
  FLOOR_IS_LAVA_RULES as RULES,
  foeVelocity,
  ledgeThere,
  newFloorIsLava,
  result,
  seatsClimbing,
  seatsUp,
  viewOf,
  type Climber,
  type FloorIsLavaState,
  type Foe,
} from './logic';

const FL = BALANCE.minigames.floorIsLava;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 2, di: 1 };
const game = (tier: Tier = 2, seed = 8) =>
  newFloorIsLava({ tier, height: 500, seats: SEATS }, ORDER, seed);
const run = (s0: FloorIsLavaState, sec: number) => {
  let s = s0;
  for (let k = 0; k < Math.ceil(sec / RULES.sec); k++) s = RULES.step(s, RULES.sec);
  return s;
};
/** The game with something of one player's climber changed. */
const put = (s: FloorIsLavaState, seat: number, more: Partial<Climber>): FloorIsLavaState => ({
  ...s,
  climbers: { ...s.climbers, [seat]: { ...s.climbers![seat]!, ...more } },
});
/** Standing in the lava. */
const drop = (s: FloorIsLavaState, seat: number) => put(s, seat, { y: s.lava + 5, on: -1 });
/** Coming down onto the rim. */
const atTop = (s: FloorIsLavaState, seat: number) => put(s, seat, { y: -0.1, on: -1, vy: 50 });

describe('Floor Is Lava together', () => {
  it('a hiker from each player starts at the bottom, side by side', () => {
    const s = game();
    expect(seatsUp(s)).toEqual([0, 1, 2]);
    expect([0, 1, 2].map((k) => current(viewOf(s, k).turns))).toEqual(['ana', 'bo', 'cy']);
    expect(new Set([0, 1, 2].map((k) => viewOf(s, k).x)).size).toBe(3);
    expect(newFloorIsLava({ tier: 2 }, ORDER, 8).climbers).toBeUndefined();
  });

  it('each player runs, jumps and throws with their own, at once on their own screen', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    t.act(1, { dir: 1 });
    t.act(2, 'jump');
    t.act(2, { throw: { x: 200, y: 400 } });
    expect(viewOf(t.sims[1]!.now(), 1).dir).toBe(1);
    expect(t.sims[2]!.now().thrown).toHaveLength(1);
    t.run(20);
    const start = game();
    for (const sim of t.sims) {
      const s = sim.now();
      expect(viewOf(s, 1).x).toBeGreaterThan(viewOf(start, 1).x);
      expect(viewOf(s, 2).y).toBeLessThan(viewOf(start, 2).y);
      expect(viewOf(s, 0).x).toBe(viewOf(start, 0).x);
      // Their own wait between throws.
      expect(viewOf(s, 2).throwAt).toBeGreaterThan(0);
      expect(viewOf(s, 0).throwAt).toBe(0);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
    // Someone with no hiker in it only looks on.
    expect(RULES.act(start, 'jump', 3)).toBe(start);
  });

  it('a ledge one crumbles is gone for everyone', () => {
    const s0 = game(3, 4);
    const k = s0.ledges.findIndex((l) => l.crumbles);
    const l = s0.ledges[k]!;
    let s = put(s0, 1, { x: l.x + l.w / 2, y: l.y, on: k });
    s = run(s, 0.1);
    expect(s.crumbling[k]).toBeDefined();
    s = run(s, FL.crumbleSec);
    expect(ledgeThere(viewOf(s, 0), k)).toBe(false);
  });

  it('embers go for the nearest climber, and touching one knocks only who it touches', () => {
    const s0 = put(game(2), 2, { x: 280 });
    const ember: Foe = { kind: 'ember', x: 250, y: s0.height - 6, vx: 0, health: 1, hitAt: -9 };
    expect(foeVelocity(s0, ember).vx).toBeGreaterThan(0);
    expect(foeVelocity(s0, { ...ember, x: 100 }).vx).toBeLessThan(0);
    const s = run({ ...s0, foes: [{ ...ember, x: 272 }] }, 0.05);
    expect(viewOf(s, 2).knock?.by).toBe('foe');
    expect(viewOf(s, 0).knock).toBeNull();
  });

  it('one caught or at the rim waits while the others climb; then the lava starts over for the next hikers', () => {
    let s = run(drop(atTop(game(), 0), 1), 0.02);
    expect(s.outcomes).toEqual({ ana: 'rim', bo: 'caught' });
    expect(seatsClimbing(s)).toEqual([2]);
    // However long Cy takes.
    s = run(s, 3);
    expect(seatsClimbing(s)).toEqual([2]);
    s = run(drop(s, 2), 1.5);
    // Only one player has another hiker.
    expect(seatsUp(s)).toEqual([1]);
    expect(current(viewOf(s, 1).turns)).toBe('di');
    expect(playing(viewOf(s, 1).turns)).toBe(false);
    expect(s.lava).toBe(s.height + FL.lavaStart);
    // Someone made it, so the ledges are new.
    expect(s.ledges).not.toEqual(game().ledges);
    s = run(s, BALANCE.minigames.quick.handoffSec + 0.1);
    s = run(atTop(s, 1), 1.5);
    expect(s.over).toBe(true);
    expect(result(s).passing).toEqual(
      expect.objectContaining({ moveOn: ['ana', 'di'], goBack: ['bo', 'cy'] }),
    );
  });

  it('everyone caught: the next hikers climb the same ledges', () => {
    let s = game();
    for (const seat of [0, 1, 2]) s = drop(s, seat);
    s = run(s, 1.5);
    expect(current(viewOf(s, 1).turns)).toBe('di');
    expect(s.ledges).toEqual(game().ledges);
  });

  it('bots play it out on three devices, the same everywhere, and it can be sent', () => {
    for (const tier of [2, 5] as const) {
      const start = game(tier);
      expect(unpackGame(packGame(start))).toEqual(start);
      const ends = playShared(start, RULES, floorIsLavaSeatBot, { seed: tier, sec: 90 });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
