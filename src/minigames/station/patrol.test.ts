/**
 * The bears' (and rangers') wandering, piece by piece (64-touch-reworks.md,
 * sections 2.1–2.4). The whole of it is measured in `fairness.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { bearFor, newCreepy, tick } from '../creepyStation/logic';
import { cellOf, distTo, linksOf, makePlan, roomAt, roomSteps, solidSet } from './plan';
import {
  fromDoors,
  makePatrol,
  nextRoom,
  stepPatroller,
  type Patroller,
  type Watch,
} from './patrol';

const WN = BALANCE.minigames.creepyStation.wander;
const NUMBERS = bearFor(3);

function station(seed: number, rooms = 8) {
  const plan = makePlan(seedRng(seed), rooms, [3, 5], ['locker', 'barrel']);
  return { plan, solid: solidSet(plan) };
}

const watch = (s: ReturnType<typeof station>, over: Partial<Watch> = {}): Watch => ({
  ...s,
  pos: { x: -99, y: -99 },
  hidden: null,
  turnTime: 30,
  ...over,
});

const startRoomOf = (s: ReturnType<typeof station>) => s.plan.startRooms[0]!;

describe('the bears’ wandering (64, section 2)', () => {
  it('2.4: each starts 2+ rooms from the start room (or as far as there is), no two in one room', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = station(seed);
      const steps = roomSteps(s.plan, startRoomOf(s));
      const most = Math.max(...steps);
      const bears = makePatrol(
        s.plan,
        s.solid,
        seedRng(seed),
        { count: 3, wanderers: 0, turnEverySec: 6 },
        WN,
      );
      const rooms = bears.map((b) => roomAt(s.plan, cellOf(b.pos)));
      for (const r of rooms) expect(steps[r]).toBeGreaterThanOrEqual(Math.min(WN.startRooms, most));
      expect(new Set(rooms).size).toBe(rooms.length);
    }
  });

  it('2.1: never the start room or its own; its stop is away from the doors', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = station(seed);
      const w = watch(s);
      const rng = seedRng(seed);
      let [b] = makePatrol(s.plan, s.solid, rng, { count: 1, wanderers: 0, turnEverySec: 6 }, WN);
      for (let k = 0; k < 12; k++) {
        const here = roomAt(s.plan, cellOf(b!.pos));
        b = nextRoom(w, b!, [], rng, WN);
        const goal = b.goal!;
        expect(goal.room).not.toBe(here);
        expect(s.plan.startRooms).not.toContain(goal.room);
        expect(roomAt(s.plan, goal.cell)).toBe(goal.room);
        // Away from the doors, where the room is big enough (every room here is).
        expect(
          fromDoors(s.plan, { x: goal.cell.x + 0.5, y: goal.cell.y + 0.5 }),
        ).toBeGreaterThanOrEqual(WN.doorCells);
        b = { ...b, pos: { x: goal.cell.x + 0.5, y: goal.cell.y + 0.5 }, path: [] };
      }
    }
  });

  it('2.1: crosses the station: farther rooms come up more than the rooms beside it', () => {
    const s = station(7, 8);
    const w = watch(s);
    const rng = seedRng(1);
    const [b0] = makePatrol(s.plan, s.solid, rng, { count: 1, wanderers: 0, turnEverySec: 6 }, WN);
    const here = roomAt(s.plan, cellOf(b0!.pos));
    const steps = roomSteps(s.plan, here);
    const near = new Map<number, number>();
    for (let k = 0; k < 400; k++) {
      const r = nextRoom(w, { ...b0!, recent: [] }, [], rng, WN).goal!.room;
      near.set(steps[r]!, (near.get(steps[r]!) ?? 0) + 1);
    }
    const one = near.get(1) ?? 0;
    const far = [...near].filter(([d]) => d >= 3).reduce((a, [, n]) => a + n, 0);
    expect(far).toBeGreaterThan(one);
  });

  it('2.1: early in a turn it keeps off the start room’s neighbors when it can', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = station(seed);
      const rng = seedRng(seed);
      const near = new Set([startRoomOf(s), ...linksOf(s.plan)[startRoomOf(s)]!]);
      const bears = makePatrol(
        s.plan,
        s.solid,
        rng,
        { count: 2, wanderers: 0, turnEverySec: 6 },
        WN,
      );
      for (const b of bears) {
        const here = roomAt(s.plan, cellOf(b.pos));
        const next = nextRoom(watch(s, { turnTime: 1 }), b, [], rng, WN);
        const by = next.path.some((c) => near.has(roomAt(s.plan, c)));
        // Through (or to) them only when every way out goes by them: then it
        // waits in its own room instead.
        if (by) expect(next.goal!.room).toBe(here);
        else expect(near.has(next.goal!.room)).toBe(false);
      }
    }
  });

  it('2.2: turning around only 2+ cells from any doorway (and not by its stop)', () => {
    const s = station(3);
    const rng = seedRng(2);
    const [b0] = makePatrol(s.plan, s.solid, rng, { count: 1, wanderers: 0, turnEverySec: 6 }, WN);
    const going = nextRoom(watch(s), b0!, [], rng, WN);
    const stop = going.goal!.cell;
    const at = (c: { x: number; y: number }): Patroller => ({
      ...going,
      pos: { x: c.x + 0.5, y: c.y + 0.5 },
      turnAt: 0,
      until: 0,
    });
    const turns = (c: { x: number; y: number }) =>
      stepPatroller(watch(s), at(c), 1 / 60, rng, NUMBERS, true, WN).turnAt !== 0;
    // Along its way: in a doorway it waits; well inside a room, away from its stop, it turns.
    const door = going.path.find((c) => fromDoors(s.plan, { x: c.x + 0.5, y: c.y + 0.5 }) < 1);
    const inside = going.path.find(
      (c) =>
        fromDoors(s.plan, { x: c.x + 0.5, y: c.y + 0.5 }) >= WN.turnDoorCells + 1 &&
        Math.hypot(c.x - stop.x, c.y - stop.y) > WN.stayCells + 1,
    );
    expect(door).toBeDefined();
    expect(inside).toBeDefined();
    expect(turns(door!)).toBe(false);
    expect(turns(inside!)).toBe(true);
  });

  it('2.2: the safety net: round one spot for 5 s, not busy, it picks a new room', () => {
    const s = station(5);
    const rng = seedRng(3);
    const [b0] = makePatrol(s.plan, s.solid, rng, { count: 1, wanderers: 0, turnEverySec: 6 }, WN);
    const room = roomAt(s.plan, cellOf(b0!.pos));
    // Stuck: no path, its stop where it stands, and it's been here a while.
    const stuck: Patroller = {
      ...b0!,
      path: [{ ...cellOf(b0!.pos) }],
      goal: { room, cell: cellOf(b0!.pos) },
      stay: { ...b0!.pos, at: 30 - WN.staySec - 0.1 },
      until: 99,
    };
    const next = stepPatroller(watch(s), stuck, 1 / 60, rng, NUMBERS, false, WN);
    expect(next.goal!.room).not.toBe(room);
    expect(next.stay.at).toBe(30);
  });

  it('2.3: one that has spent 4 s near a hiding hiker heads for the farthest room', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = station(seed);
      const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel');
      if (!spot) continue;
      const rng = seedRng(seed);
      const [b0] = makePatrol(
        s.plan,
        s.solid,
        rng,
        { count: 1, wanderers: 0, turnEverySec: 6 },
        WN,
      );
      const beside = { x: spot.x + 0.5, y: spot.y + 1.5 };
      if (distTo(spot, beside) > WN.leaveCells) continue;
      const b: Patroller = {
        ...b0!,
        pos: beside,
        path: [{ x: Math.floor(beside.x), y: Math.floor(beside.y) }],
        nearHide: { spot: spot.id, sec: WN.leaveSec - 0.001 },
      };
      const next = stepPatroller(watch(s, { hidden: spot.id }), b, 1 / 60, rng, NUMBERS, false, WN);
      const from = roomSteps(s.plan, spot.room);
      const rooms = s.plan.rooms
        .map((_, r) => r)
        .filter((r) => !s.plan.startRooms.includes(r) && r !== roomAt(s.plan, cellOf(beside)));
      const farthest = Math.max(...rooms.map((r) => from[r]!));
      // The farthest it can reach without passing the spot again, if there is one.
      expect(from[next.goal!.room]).toBeGreaterThanOrEqual(farthest - 1);
      expect(next.nearHide!.sec).toBe(0);
    }
  });

  it('the Tier V wanderer never heads for a start room, in any area', () => {
    let s = newCreepy({ tier: 5 }, ['a'], 11);
    const goals = new Set<number>();
    for (let k = 0; k < 60 * 90 && !s.over; k++) {
      s = tick({ ...s, pos: { x: -99, y: -99 } }, 1 / 60);
      for (const b of s.bears) if (b.goal) goals.add(b.goal.room);
    }
    for (const r of s.plan.startRooms) expect(goals.has(r)).toBe(false);
  });
});
