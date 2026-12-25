/** Train! with a runner per player (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { trainBot } from './bot';
import {
  newTrain,
  offTracks,
  passers,
  result,
  runnerOf,
  runnersIn,
  TRAIN_RULES,
  type TrainState,
} from './logic';

const T = BALANCE.minigames.train;
const ONLINE = BALANCE.online.minigames.train;
const SEATS = { ana: 0, bo: 1, cy: 1, di: 2 };
const game = (seed = 5) => newTrain({ tier: 2, seats: SEATS }, Object.keys(SEATS), seed);
/** Gear for the taking at a spot, and no trains. */
const gearAt = (s: TrainState, track: number, x: number): TrainState => ({
  ...s,
  gear: [{ id: 99, track, x, kind: 'map' }],
  nextTrain: Infinity,
});

describe('Train! together', () => {
  it('gives each player a runner of their own hikers, apart, and more gear', () => {
    const s = game();
    expect(runnersIn(s).map((r) => r.order)).toEqual([['ana'], ['bo', 'cy'], ['di']]);
    expect(runnerOf(s, 1).x - runnerOf(s, 0).x).toBe(ONLINE.apart);
    expect(s.gear).toHaveLength(T.gearOut + 2 * ONLINE.moreGear);
    for (const g of s.gear)
      for (const r of runnersIn(s))
        expect(Math.hypot(g.x - r.x, (g.track - r.track) * T.trackGap)).toBeGreaterThanOrEqual(
          T.gearFar,
        );
  });

  it('only a player’s own keys move their runner, and one with no hikers moves nobody', () => {
    const t = sharedTable(game(), TRAIN_RULES, [0, 5, 9, 3]);
    t.act(1, { run: 1 });
    t.act(3, { run: 1 });
    t.run(1);
    t.act(2, { hop: 1 });
    t.run(40);
    const start = game();
    for (const sim of t.sims) {
      const s = sim.now();
      expect(runnerOf(s, 1).x).toBeGreaterThan(runnerOf(start, 1).x);
      expect(runnerOf(s, 0).x).toBe(runnerOf(start, 0).x);
      expect(runnerOf(s, 2).track).toBe(runnerOf(start, 2).track + 1);
      expect(runnerOf(s, 0).track).toBe(runnerOf(start, 0).track);
      expect(Object.keys(s.runners!)).toEqual(['0', '1', '2']);
    }
  });

  it('whoever gets to the gear first has it, for their own hiker', () => {
    const s0 = game();
    const { track, x } = runnerOf(s0, 0);
    // Between two players, a little nearer the second.
    const t = sharedTable(gearAt(s0, track, x + ONLINE.apart * 0.55), TRAIN_RULES, [0, 6, 4]);
    t.act(1, { run: -1 });
    t.act(0, { run: 1 });
    t.run(40);
    for (const sim of t.sims) {
      expect(sim.now().grabs).toEqual({ ana: 0, bo: 1, cy: 0, di: 0 });
      expect(sim.now().gear.some((g) => g.id === 99)).toBe(false);
    }
  });

  it('a hit is only theirs; with nobody left they’re off, and it goes on', () => {
    let s: TrainState = { ...game(), lives: { ana: 1, bo: 1, cy: 1, di: 1 } };
    const { track } = runnerOf(s, 0);
    // A train on the middle track, and two players have hopped off it.
    s = TRAIN_RULES.act(TRAIN_RULES.act(s, { hop: 1 }, 1), { hop: -1 }, 2);
    const train = {
      id: 9,
      track,
      dir: 1 as const,
      cars: [],
      length: 60,
      speed: 400,
      warnAt: 0,
      enterAt: 0.3,
      leaveAt: 3,
    };
    s = { ...s, trains: [train], nextTrain: Infinity, nextGear: 1 };
    for (let k = 0; k < 120; k++) s = TRAIN_RULES.step(s, TRAIN_RULES.sec);
    expect(s.lives).toEqual({ ana: 0, bo: 1, cy: 1, di: 1 });
    expect(offTracks(runnerOf(s, 0))).toBe(true);
    expect(s.over).toBe(false);
    expect(runnersIn(s).map((r) => r.active)).toEqual(['bo', 'di']);
    // Their keys do nothing that counts now.
    const x = runnerOf(s, 0).x;
    s = TRAIN_RULES.step(TRAIN_RULES.act(s, { run: 1 }, 0), 0.1);
    expect(runnerOf(s, 0).x).toBe(x);
  });

  it('a player with all their grabs is off the tracks; everyone off ends it', () => {
    const all = game();
    let s: TrainState = { ...all, grabs: { ana: all.goal, bo: 0, cy: 0, di: all.goal } };
    s = TRAIN_RULES.step(s, TRAIN_RULES.sec);
    expect(runnersIn(s).map((r) => r.active)).toEqual(['bo']);
    s = TRAIN_RULES.step(
      { ...s, grabs: { ...s.grabs, bo: all.goal, cy: all.goal } },
      TRAIN_RULES.sec,
    );
    expect(s.over).toBe(true);
    expect(result(s).passing!.moveOn).toEqual(['ana', 'bo', 'cy', 'di']);
  });

  it('plays to the end the same on every device', () => {
    const ends = playShared(
      game(8),
      TRAIN_RULES,
      (s, seat, mem, rng, time) => trainBot(runnerOf(s, seat), mem, rng, time),
      { sec: 90 },
    );
    expect(ends[0]!.over).toBe(true);
    for (const e of ends) expect(e).toEqual(ends[0]);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    expect(passers(ends[0]!).length).toBeGreaterThan(0);
    const { safe, hit } = result(ends[0]!);
    expect([...safe, ...hit.map((h) => h.hikerId)].sort()).toEqual(['ana', 'bo', 'cy', 'di']);
  });
});
