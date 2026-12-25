/** Abandoned Ranger Station's searchers and cameras (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { TIERS } from '../types';
import {
  CREEPY_RULES as R,
  cameraOut,
  creepySeatBot,
  honeyWait,
  newCreepyTogether,
  onCameras,
  searcherOf,
  togetherResult,
  watched,
  type CreepyTogether,
} from './together';

const N = BALANCE.online.minigames.creepyStation;
const POOL = ['wood', 'stone'];
const FOUR = { ana: 0, bo: 1, cy: 0, di: 1 };
const THREE = { ana: 0, bo: 1, cy: 2, di: 0 };
const game = (seats: Record<string, number> = FOUR, tier: 1 | 2 | 3 | 4 | 5 = 1, seed = 3) =>
  newCreepyTogether({ tier, pool: POOL }, Object.keys(seats), seats, seed);
const steps = (t: CreepyTogether, sec: number) => {
  let out = t;
  for (let k = 0; k < Math.round(sec / R.sec); k++) out = R.step(out, R.sec);
  return out;
};
const calm = (t: CreepyTogether): CreepyTogether => ({
  ...t,
  station: { ...t.station, bears: [], bearStart: [], strides: [] },
  prey: [],
});
const place = (t: CreepyTogether, seat: number, pos: { x: number; y: number }): CreepyTogether => ({
  ...t,
  searchers: t.searchers.map((h) => (h.seat === seat ? { ...h, pos: { ...pos } } : h)),
});

describe('who searches and who’s on the cameras', () => {
  it('two players: one searches, the other’s on the cameras', () => {
    const t = game();
    expect(t.searchers.map((h) => h.id)).toEqual(['ana']);
    expect(onCameras(t, 0)).toBe(false);
    expect(onCameras(t, 1)).toBe(true);
    expect(watched(t)).toBe(true);
  });

  it('three or four: two search, never two of one player’s', () => {
    for (const seats of [THREE, { a: 0, b: 1, c: 2, d: 3 }]) {
      const t = game(seats);
      expect(t.searchers.map((h) => h.seat)).toEqual([0, 1]);
      expect(onCameras(t, 2)).toBe(true);
      // Side by side, not on top of each other.
      const [a, b] = t.searchers.map((h) => h.pos);
      expect(b!.x - a!.x).toBeCloseTo(N.apart);
    }
  });

  it('one player with hikers in it has their headlamp, and nobody’s on the cameras', () => {
    const t = game({ a: 1, b: 1 });
    expect(watched(t)).toBe(false);
    expect(onCameras(t, 0)).toBe(false);
    expect(steps(calm(t), 60).cams.out).toEqual([]);
  });

  it('a caught hiker’s place goes to the next one up, and their player to the cameras', () => {
    let t = game();
    t = place(t, 0, t.station.bears[0]!.pos);
    t = steps(t, 0.1);
    expect(searcherOf(t, 0)!.stage).toBe('caught');
    expect(t.station.caught).toEqual(['ana']);
    t = steps(t, t.station.caughtSec);
    expect(t.searchers.map((h) => h.id)).toEqual(['bo']);
    expect(t.searchers[0]!.wait).toBeGreaterThan(0);
    expect(onCameras(t, 0)).toBe(true);
    // Nobody else was in there: the bears start again.
    expect(t.station.bears).toEqual(t.station.bearStart);
  });

  it('with someone still in there the bears carry on, and leave the new one alone at first', () => {
    let t = game({ a: 0, b: 1, c: 2, d: 3 });
    t = place(t, 0, t.station.bears[0]!.pos);
    t = steps(t, 0.1);
    expect(searcherOf(t, 1)!.stage).toBe('search');
    t = steps(t, t.station.caughtSec + BALANCE.minigames.quick.handoffSec);
    const next = searcherOf(t, 2)!;
    expect(next.id).toBe('c');
    expect(next.safeTo).toBeGreaterThan(t.station.time);
    // Right beside a bear, and still not caught.
    t = steps(place(t, 2, t.station.bears[0]!.pos), 0.05);
    expect(searcherOf(t, 2)!.stage).toBe('search');
  });

  it('everyone caught: over, and nobody passes', () => {
    let t = game();
    for (let k = 0; k < 200 && !t.over; k++) {
      for (const h of t.searchers) t = place(t, h.seat, t.station.bears[0]!.pos);
      t = steps(t, 0.5);
    }
    expect(t.over).toBe(true);
    expect(togetherResult(t).safe).toEqual([]);
  });

  it('someone out the back door gets out everyone who wasn’t caught', () => {
    let t = calm(game(THREE));
    t = { ...t, station: { ...t.station, keysFound: t.station.keysNeeded, caught: ['di'] } };
    const door = t.station.plan.backDoor!;
    t = steps(place(t, 1, { x: door.x + 0.5, y: door.y + 1.5 }), 0.1);
    expect(t.over).toBe(true);
    expect([...togetherResult(t).safe].sort()).toEqual(['ana', 'bo', 'cy']);
  });
});

describe('the cameras', () => {
  it('one goes out now and then, and never more than a few', () => {
    for (const tier of TIERS) {
      const t = calm(game(FOUR, tier));
      expect(steps(t, N.out.everySec[tier][1] + 0.1).cams.out).toHaveLength(1);
      expect(steps(t, 120).cams.out).toHaveLength(N.out.most);
    }
  });

  it('a camera player looks at it and holds to put it right; a searcher can’t', () => {
    let t = steps(calm(game()), N.out.everySec[1][1] + 0.1);
    const { room } = t.cams.out[0]!;
    // Holding on another camera does nothing.
    const other = room === 0 ? 1 : 0;
    t = R.act(R.act(t, { cam: other }, 1), { fix: true }, 1);
    expect(steps(t, N.out.fixSec + 0.1).cams.out[0]!.held).toBe(0);
    t = R.act(t, { cam: room }, 1);
    const half = steps(t, N.out.fixSec / 2);
    expect(cameraOut(half, room)).toBe(true);
    // Let go: it stays where it was.
    const let1 = steps(R.act(half, { fix: false }, 1), 2);
    expect(let1.cams.out[0]!.held).toBeCloseTo(half.cams.out[0]!.held);
    expect(cameraOut(steps(half, N.out.fixSec / 2 + 0.1), room)).toBe(false);
    expect(R.act(t, { fix: true }, 0)).toBe(t);
    expect(R.act(t, { cam: room }, 0)).toBe(t);
  });
});

describe('the honey', () => {
  it('draws the area’s bears to its room for a while, even off a chase, then takes a while', () => {
    let t = game(FOUR, 3, 5);
    const bear = t.station.bears[0]!;
    // One's after the searcher.
    t = steps(place(t, 0, { x: bear.pos.x + 2, y: bear.pos.y }), 0.02);
    const room = t.station.plan.rooms.length - 1;
    t = R.act(R.act(t, { cam: room }, 1), 'honey', 1);
    expect(t.honey?.room).toBe(room);
    expect(t.honey!.bears).toHaveLength(t.station.bears.length);
    // The searcher somewhere out of the way.
    t = place(t, 0, t.station.plan.start);
    const { cell } = t.honey!;
    const there = steps(t, N.honey.sec - 0.2);
    for (const b of there.station.bears) {
      expect(b.mode).not.toBe('chase');
      const was = Math.hypot(bear.pos.x - cell.x, bear.pos.y - cell.y);
      expect(Math.hypot(b.pos.x - cell.x, b.pos.y - cell.y)).toBeLessThan(Math.max(6, was + 6));
    }
    expect(R.act(there, 'honey', 1)).toBe(there);
    const after = steps(there, 0.4);
    expect(after.honey).toBeNull();
    expect(honeyWait(after)).toBeGreaterThan(N.honey.coolSec - 1);
    expect(honeyWait(steps(calm(after), N.honey.coolSec))).toBe(0);
  });
});

describe('on several devices', () => {
  it('a whole game by bots ends the same on each', { timeout: 60000 }, () => {
    const all = playShared(game(THREE, 2, 6), R, creepySeatBot, { sec: 240 });
    expect(all[0]!.over).toBe(true);
    for (const s of all.slice(1)) expect(packGame(s)).toBe(packGame(all[0]));
  });

  it('it goes to another device and back as text, and plays on the same', () => {
    const t = steps(game(THREE, 5, 2), 6);
    const back = unpackGame<CreepyTogether>(packGame(t));
    expect(back).toEqual(t);
    expect(packGame(steps(back, 4))).toBe(packGame(steps(t, 4)));
  });

  it('nobody moves anyone else’s hiker', () => {
    const t = calm(game(THREE));
    const moved = steps(R.act(t, { steer: { x: 0, y: -1 } }, 1), 0.3);
    expect(searcherOf(moved, 1)!.pos.y).toBeLessThan(searcherOf(t, 1)!.pos.y);
    expect(searcherOf(moved, 0)!.pos).toEqual(searcherOf(t, 0)!.pos);
    expect(R.act(t, { steer: { x: 1, y: 0 } }, 2)).toBe(t);
  });
});
