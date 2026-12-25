/**
 * Abandoned Ranger Station with several players: who's in the station and who's
 * on the cameras, and their two lures (docs/design/88-minigames-online.md,
 * section 3; docs/design/96-online-movement-games.md, section 3).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { roomAt, roomSteps } from '../station/plan';
import { TIERS } from '../types';
import { areaOf } from './areas';
import {
  CREEPY_RULES as R,
  cameraOut,
  confused,
  creepySeatBot,
  hearNoise,
  honeyWait,
  middleCell,
  newCreepyTogether,
  noiseWait,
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
const EACH = { a: 0, b: 1, c: 2, d: 3 };
/** `cameras`: the seat on them. */
const game = (
  seats: Record<string, number> = FOUR,
  cameras: number | null = null,
  tier: 1 | 2 | 3 | 4 | 5 = 1,
  seed = 3,
) => newCreepyTogether({ tier, pool: POOL }, Object.keys(seats), seats, seed, cameras);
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

describe('who’s in the station and who’s on the cameras', () => {
  it('everyone in the station: all in at once, a hiker each, with their headlamps', () => {
    for (const [seats, first] of [
      [FOUR, ['ana', 'bo']],
      [THREE, ['ana', 'bo', 'cy']],
      [EACH, ['a', 'b', 'c', 'd']],
    ] as const) {
      const t = game(seats);
      expect(t.searchers.map((h) => h.id)).toEqual(first);
      expect(t.searchers.every((h) => h.wait === 0)).toBe(true);
      expect(watched(t)).toBe(false);
      expect(Object.values(seats).some((seat) => onCameras(t, seat))).toBe(false);
      // No cameras to go out.
      expect(steps(calm(t), 60).cams.out).toEqual([]);
      // Side by side, not on top of each other.
      const x = t.searchers.map((h) => h.pos.x);
      for (let k = 1; k < x.length; k++) expect(x[k]! - x[k - 1]!).toBeCloseTo(N.apart);
    }
  });

  it('they come in on open floor, however many there are', () => {
    for (const tier of TIERS)
      for (let seed = 1; seed <= 40; seed++) {
        const t = game(EACH, null, tier, seed);
        const { plan } = t.station;
        for (const h of t.searchers) {
          const cell = { x: Math.floor(h.pos.x), y: Math.floor(h.pos.y) };
          expect(plan.startRooms).toContain(roomAt(plan, cell));
          expect(
            plan.furniture.some((f) => f.y === cell.y && cell.x >= f.x && cell.x < f.x + f.w),
          ).toBe(false);
        }
      }
  });

  it('one on the cameras: the rest go in, with only their small light', () => {
    for (const [seats, cameras, first] of [
      [FOUR, 1, ['ana']],
      [FOUR, 0, ['bo']],
      [THREE, 1, ['ana', 'cy']],
      [EACH, 3, ['a', 'b', 'c']],
    ] as const) {
      const t = game(seats, cameras);
      expect(t.searchers.map((h) => h.id)).toEqual(first);
      expect(watched(t)).toBe(true);
      expect(onCameras(t, cameras)).toBe(true);
      expect(t.waiting.some((id) => t.seats[id] === cameras)).toBe(false);
    }
  });

  it('a caught hiker’s place goes to their own player’s next one', () => {
    let t = game();
    t = place(t, 0, t.station.bears[0]!.pos);
    t = steps(t, 0.1);
    expect(searcherOf(t, 0)!.stage).toBe('caught');
    expect(t.station.caught).toEqual(['ana']);
    // Bo's still in there: the bears carry on, and leave the new one alone at first.
    expect(searcherOf(t, 1)!.id).toBe('bo');
    t = steps(calm(t), t.station.caughtSec);
    expect(searcherOf(t, 0)!.id).toBe('cy');
    expect(searcherOf(t, 0)!.wait).toBeGreaterThan(0);
    expect(searcherOf(t, 0)!.safeTo).toBeGreaterThan(t.station.time);
  });

  it('nobody left in there: the bears start again with the next one', () => {
    let t = game(FOUR, 1);
    t = steps(place(t, 0, t.station.bears[0]!.pos), 0.1);
    t = steps(t, t.station.caughtSec);
    expect(t.searchers.map((h) => h.id)).toEqual(['cy']);
    expect(t.station.bears).toEqual(t.station.bearStart);
  });

  it('a player with nobody left only looks on', () => {
    let t = game(THREE);
    t = steps(place(t, 1, t.station.bears[0]!.pos), 0.1);
    t = steps(calm(t), t.station.caughtSec + 0.1);
    expect(searcherOf(t, 1)).toBeUndefined();
    expect(onCameras(t, 1)).toBe(false);
    for (const a of ['honey', 'sound', { cam: 1 }, { fix: true }] as const)
      expect(R.act(t, a, 1)).toBe(t);
  });

  it('everyone in there caught: over, and nobody passes, the camera player’s neither', () => {
    let t = game(FOUR, 1);
    for (let k = 0; k < 200 && !t.over; k++) {
      for (const h of t.searchers) t = place(t, h.seat, t.station.bears[0]!.pos);
      t = steps(t, 0.5);
    }
    expect(t.over).toBe(true);
    expect([...t.station.caught].sort()).toEqual(['ana', 'cy']);
    expect(togetherResult(t).safe).toEqual([]);
  });

  it('the camera player’s hikers never go in, and pass when someone gets out', () => {
    let t = calm(game(FOUR, 1));
    t = { ...t, station: { ...t.station, keysFound: t.station.keysNeeded } };
    const door = t.station.plan.backDoor!;
    t = steps(place(t, 0, { x: door.x + 0.5, y: door.y + 1.5 }), 0.1);
    expect(t.over).toBe(true);
    expect([...togetherResult(t).safe].sort()).toEqual(['ana', 'bo', 'cy', 'di']);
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
      const t = calm(game(FOUR, 1, tier));
      expect(steps(t, N.out.everySec[tier][1] + 0.1).cams.out).toHaveLength(1);
      expect(steps(t, 120).cams.out).toHaveLength(N.out.most);
    }
  });

  it('a camera player looks at it and holds to put it right; a searcher can’t', () => {
    let t = steps(calm(game(FOUR, 1)), N.out.everySec[1][1] + 0.1);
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
    let t = game(FOUR, 1, 3, 5);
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

describe('the sound', () => {
  /** Two hikers out of the way, and Bo on the cameras, looking at a room. */
  const start = (tier: 1 | 2 | 3 | 4 | 5 = 3, seed = 5) => game(FOUR, 1, tier, seed);
  const look = (t: CreepyTogether, room: number) => R.act(t, { cam: room }, 1);
  /** Where a bear is, by rooms from another. */
  const apart = (t: CreepyTogether, k: number, room: number) => {
    const { plan, bears } = t.station;
    const { x, y } = bears[k]!.pos;
    return roomSteps(plan, room)[roomAt(plan, { x: Math.floor(x), y: Math.floor(y) })]!;
  };

  it('draws only the bears near enough, not the ones chasing', () => {
    let near = 0;
    let far = 0;
    for (const tier of TIERS)
      for (let seed = 1; seed <= 6; seed++) {
        const t0 = start(tier, seed);
        t0.station.plan.rooms.forEach((_, room) => {
          const t = R.act(look(t0, room), 'sound', 1);
          expect(t.noise?.room).toBe(room);
          t.station.bears.forEach((b, k) => {
            const d = apart(t0, k, room);
            const comes = d >= 0 && d <= N.sound.rooms;
            if (comes) near++;
            else far++;
            expect(t.drawn.some((x) => x.bear === k)).toBe(comes);
            if (!comes) expect(b).toEqual(t0.station.bears[k]);
          });
        });
        // One after someone keeps after them.
        const room = roomAt(t0.station.plan, {
          x: Math.floor(t0.station.bears[0]!.pos.x),
          y: Math.floor(t0.station.bears[0]!.pos.y),
        });
        const after = {
          ...t0,
          station: {
            ...t0.station,
            bears: t0.station.bears.map((b, k) => (k ? b : { ...b, mode: 'chase' as const })),
          },
        };
        const t = R.act(look(after, room), 'sound', 1);
        expect(t.drawn.some((x) => x.bear === 0)).toBe(false);
        expect(t.station.bears[0]!.mode).toBe('chase');
      }
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(0);
  });

  it('they stop there confused for a moment, then go on with what they were doing', () => {
    let t = start(1, 4);
    t = steps(t, 1);
    const was = t.station.bears[0]!;
    // A room next to the bear's.
    const room = t.station.plan.rooms.findIndex((_, r) => apart(t, 0, r) === 1);
    t = R.act(look(t, room), 'sound', 1);
    let sec = 0;
    while (!confused(t).includes(0) && sec < 20) {
      t = steps(t, 0.1);
      sec += 0.1;
    }
    expect(sec).toBeLessThan(15);
    const spot = middleCell(t.station.plan, room);
    const { pos } = t.station.bears[0]!;
    expect(Math.hypot(pos.x - spot.x - 0.5, pos.y - spot.y - 0.5)).toBeLessThan(1.5);
    const stood = steps(t, N.sound.confusedSec - 0.15);
    expect(confused(stood)).toContain(0);
    expect(stood.station.bears[0]!.pos).toEqual(pos);
    const on = steps(stood, 0.2);
    expect(confused(on)).toEqual([]);
    expect(on.drawn).toEqual([]);
    expect(on.station.bears[0]!.mode).toBe(was.mode);
    if (was.goal) expect(on.station.bears[0]!.goal).toEqual(was.goal);
  });

  it('one that sees someone on the way chases them instead', () => {
    let t = start(1, 4);
    const room = t.station.plan.rooms.findIndex((_, r) => apart(t, 0, r) === 1);
    t = R.act(look(t, room), 'sound', 1);
    const { pos } = t.station.bears[0]!;
    t = steps(place(t, 0, { x: pos.x + 1.2, y: pos.y }), 0.02);
    expect(t.station.bears[0]!.mode).toBe('chase');
    expect(t.drawn).toEqual([]);
  });

  it('it takes a while, longer at the harder tiers, on its own clock', () => {
    expect(TIERS.map((tier) => N.sound.coolSec[tier])).toEqual([5, 6, 7, 8.5, 10]);
    for (const tier of TIERS) {
      const t = R.act(calm(start(tier)), 'sound', 1);
      expect(noiseWait(t)).toBeCloseTo(N.sound.coolSec[tier]);
      expect(honeyWait(t)).toBe(0);
      expect(R.act(t, 'sound', 1)).toBe(t);
      expect(R.act(steps(t, N.sound.coolSec[tier] - 0.1), 'sound', 1).noise).toEqual(t.noise);
      const again = R.act(steps(t, N.sound.coolSec[tier] + 0.05), 'sound', 1);
      expect(again.noise!.at).toBeGreaterThan(t.noise!.at);
    }
  });

  it('only from the cameras', () => {
    const t = start();
    expect(R.act(t, 'sound', 0)).toBe(t);
    expect(R.act(t, 'honey', 0)).toBe(t);
    const all = game(THREE);
    for (const seat of [0, 1, 2]) expect(R.act(all, 'sound', seat)).toBe(all);
  });

  it('the searchers hear it, from its side, if they’re near enough', () => {
    let heard = 0;
    for (const tier of [2, 5] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const t0 = start(tier, seed);
        const h = searcherOf(t0, 0)!;
        expect(hearNoise(t0, h.pos)).toBeNull();
        const from = t0.station.plan.startRooms[0]!;
        t0.station.plan.rooms.forEach((r, room) => {
          const t = R.act(look(t0, room), 'sound', 1);
          const s = hearNoise(t, h.pos);
          if (areaOf(t.station, { x: r.x0, y: r.y0 }) === areaOf(t.station, h.pos))
            expect(!!s).toBe(roomSteps(t.station.plan, from)[room]! <= N.sound.hearRooms);
          if (!s) return;
          heard++;
          expect(s.volume).toBeGreaterThan(0);
          expect(s.volume).toBeLessThanOrEqual(N.sound.volume);
        });
      }
    expect(heard).toBeGreaterThan(20);
  });
});

describe('on several devices', () => {
  it.each([null, 1])(
    'a whole game by bots ends the same on each (cameras: %s)',
    { timeout: 60000 },
    (cameras) => {
      const all = playShared(game(THREE, cameras, 2, 6), R, creepySeatBot, { sec: 240 });
      expect(all[0]!.over).toBe(true);
      for (const s of all.slice(1)) expect(packGame(s)).toBe(packGame(all[0]));
    },
  );

  it('it goes to another device and back as text, and plays on the same', () => {
    const t = steps(R.act(steps(game(THREE, 2, 5, 2), 4), 'sound', 2), 2);
    const back = unpackGame<CreepyTogether>(packGame(t));
    expect(back).toEqual(t);
    expect(packGame(steps(back, 4))).toBe(packGame(steps(t, 4)));
  });

  it('nobody moves anyone else’s hiker', () => {
    const t = calm(game(THREE, 2));
    const moved = steps(R.act(t, { steer: { x: 0, y: -1 } }, 1), 0.3);
    expect(searcherOf(moved, 1)!.pos.y).toBeLessThan(searcherOf(t, 1)!.pos.y);
    expect(searcherOf(moved, 0)!.pos).toEqual(searcherOf(t, 0)!.pos);
    expect(R.act(t, { steer: { x: 1, y: 0 } }, 2)).toBe(t);
  });
});
