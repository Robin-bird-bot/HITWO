import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { creepyBot } from './bot';
import { cellOf, pathTo } from '../station/plan';
import { clearLine } from '../station/sight';
import {
  areaOf,
  exitCell,
  exitHeading,
  hide,
  keysByArea,
  newCreepy,
  result,
  roomAt,
  search,
  sees,
  steer,
  tick,
  unhide,
  walkTo,
  type CreepyState,
} from './logic';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const TIERS = [1, 2, 3, 4, 5] as const;

function playBot(s0: CreepyState, sec = 900): CreepyState {
  let s = s0;
  const mem = {};
  for (let k = 0; k < 60 * sec && !s.over; k++) {
    const a = creepyBot(s, mem);
    if (a === 'unhide') s = unhide(s);
    else if (a && 'walk' in a) s = walkTo(s, a.walk, a.run);
    else if (a && 'search' in a) s = search(s, a.search);
    else if (a && 'hide' in a) s = hide(s, a.hide);
    s = tick(s, 1 / 60);
  }
  return s;
}

/** Runs the clock with nobody touching anything. */
function wait(s0: CreepyState, sec: number): CreepyState {
  let s = s0;
  for (let k = 0; k < Math.round(sec * 60) && !s.over; k++) s = tick(s, 1 / 60);
  return s;
}

const POOL = ['wood', 'metal', 'fur'];

/** A free cell beside a piece of furniture. */
function beside(s: CreepyState, f: { x: number; y: number }) {
  const c = [
    { x: f.x - 1, y: f.y },
    { x: f.x + 1, y: f.y },
    { x: f.x, y: f.y - 1 },
    { x: f.x, y: f.y + 1 },
  ].find((n) => !s.solid.has(n.y * s.plan.cols + n.x))!;
  return { x: c.x + 0.5, y: c.y + 0.5 };
}

/** Searches a key (standing beside it, no bears about). */
function findKey(s0: CreepyState, id: number): CreepyState {
  const f = s0.plan.furniture.find((x) => x.id === id)!;
  const s = { ...s0, pos: { x: f.x - 0.5, y: f.y + 0.5 }, bears: [] };
  return tick(search(s, id), ST.searchSec + 0.01);
}

describe('Abandoned Ranger Station (the challenge)', () => {
  it('every area fits one screen; the tier’s areas, rooms and bears', () => {
    for (const tier of TIERS) {
      const t = CS.tiers[tier];
      const s = newCreepy({ tier }, ['a'], tier);
      expect(s.areas).toBe(t.areas);
      expect(s.plan.cols).toBe(ST.cols * t.areas);
      expect(s.plan.rows).toBe(ST.rows);
      expect(s.plan.rooms).toHaveLength(t.rooms * t.areas);
      expect(s.bears).toHaveLength(t.bears * t.areas);
      // Each area's bears stay in it: none can walk to another area.
      for (const b of s.bears) {
        const a = areaOf(s, b.pos);
        for (const r of b.recent) expect(areaOf(s, { x: s.plan.rooms[r]!.x0, y: 1 })).toBe(a);
      }
      expect(s.bears.filter((b) => b.wanders)).toHaveLength(t.wanderers);
      expect(s.bears.filter((b) => areaOf(s, b.pos) === 0)).toHaveLength(t.bears);
    }
    // Tier I is the static station: one screen, nothing joined.
    const one = newCreepy({ tier: 1 }, ['a'], 1);
    expect(one.doors).toEqual([]);
    expect(one.plan.cols).toBe(ST.cols);
  });

  it('keys hidden and needed by tier, each in a different room, not the start room', () => {
    expect(TIERS.map((t) => CS.tiers[t].keysHidden)).toEqual([5, 4, 4, 4, 3]);
    expect(TIERS.map((t) => CS.tiers[t].keysNeeded)).toEqual([3, 3, 3, 3, 3]);
    for (const tier of TIERS)
      for (let seed = 1; seed <= 6; seed++) {
        const s = newCreepy({ tier }, ['a'], seed * 10 + tier);
        expect(new Set(s.keyIn).size).toBe(CS.tiers[tier].keysHidden);
        expect(s.keysNeeded).toBe(CS.tiers[tier].keysNeeded);
        const rooms = s.keyIn.map((id) => s.plan.furniture.find((f) => f.id === id)!.room);
        expect(new Set(rooms).size).toBe(rooms.length);
        expect(rooms).not.toContain(roomAt(s.plan, cellOf(s.plan.start)));
        // Tier IV: at least one in each area; Tier V: one in each.
        const byArea = Array.from({ length: s.areas }, (_, a) =>
          s.keyIn.filter(
            (id) =>
              areaOf(
                s,
                s.plan.furniture.find((f) => f.id === id)!,
              ) === a,
          ),
        );
        if (tier === 4) for (const k of byArea) expect(k.length).toBeGreaterThanOrEqual(1);
        if (tier === 5) for (const k of byArea) expect(k).toHaveLength(1);
      }
  });

  it('the back door opens at the needed count, and extra keys do nothing', () => {
    let s = newCreepy({ tier: 1 }, ['a'], 5);
    expect(s.keyIn).toHaveLength(5);
    const [k1, k2, k3, k4] = s.keyIn;
    s = findKey(findKey(s, k1!), k2!);
    expect(s.keysFound).toBe(2);
    expect(exitHeading(s)).toBeNull();
    expect(s.events.some((e) => e.kind === 'open')).toBe(false);
    s = findKey(s, k3!);
    expect(s.keysFound).toBe(3);
    expect(s.events.filter((e) => e.kind === 'open')).toHaveLength(1);
    expect(exitHeading(s)).not.toBeNull();
    // A fourth: counted, but the door doesn't open again.
    s = findKey({ ...s, events: [] }, k4!);
    expect(s.keysFound).toBe(4);
    expect(s.events.some((e) => e.kind === 'open')).toBe(false);
    expect(s.over).toBe(false);
  });

  it('Tier IV: two areas joined by a door; Tier V: three, by a door and stairs; the back door in the last', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const four = newCreepy({ tier: 4 }, ['a'], seed);
      expect(four.doors.map((d) => [d.area, d.kind])).toEqual([
        [0, 'door'],
        [1, 'door'],
      ]);
      const five = newCreepy({ tier: 5 }, ['a'], seed);
      expect(five.doors.map((d) => [d.area, d.kind])).toEqual([
        [0, 'door'],
        [1, 'door'],
        [1, 'stairs'],
        [2, 'stairs'],
      ]);
      for (const s of [four, five]) {
        expect(areaOf(s, s.plan.start)).toBe(0);
        expect(areaOf(s, s.plan.backDoor!)).toBe(s.areas - 1);
        s.doors.forEach((d, i) => {
          // Each pair leads to each other; the door's a wall, its inside a free cell.
          expect(s.doors[d.to]!.to).toBe(i);
          expect(s.doors[d.to]!.area).not.toBe(d.area);
          expect(s.plan.walls[d.y * s.plan.cols + d.x]).toBe(true);
          expect(s.solid.has(d.inside.y * s.plan.cols + d.inside.x)).toBe(false);
          // It can be walked to from where the hiker comes in.
          const from = d.area === 0 ? cellOf(s.plan.start) : s.doors[d.area * 2 - 1]!.inside;
          expect(pathTo(s.plan, s.solid, from, d.inside)).not.toBeNull();
        });
        // The areas are walled off from each other.
        const last = s.doors.at(-1)!.inside;
        expect(pathTo(s.plan, s.solid, cellOf(s.plan.start), last)).toBeNull();
      }
    }
  });

  it('walking into a door fades to the next area; the hiker comes in at the matching door', () => {
    let s = newCreepy({ tier: 5 }, ['a'], 3);
    s = { ...s, bears: [] };
    const door = s.doors[0]!;
    s = walkTo(s, { x: door.x, y: door.y });
    expect(s.toDoor).toBe(0);
    for (let k = 0; k < 60 * 30 && s.stage === 'search'; k++) s = tick(s, 1 / 60);
    expect(s.stage).toBe('door');
    expect(s.events.at(-1)?.kind).toBe('through');
    // Halfway through the fade the hiker moves over; at the end, they walk on.
    s = tick(s, CS.fadeSec / 2 - 0.01);
    expect(areaOf(s, s.pos)).toBe(0);
    s = tick(s, 0.02);
    expect(areaOf(s, s.pos)).toBe(1);
    const there = s.doors[door.to]!;
    expect(Math.hypot(s.pos.x - there.inside.x - 0.5, s.pos.y - there.inside.y - 0.5)).toBeCloseTo(
      1,
    );
    s = tick(s, CS.fadeSec);
    expect(s.stage).toBe('search');
    // Holding a key toward a door walks through it too: the stairs, up.
    const stairs = s.doors[2]!;
    expect(stairs.out).toEqual({ x: 0, y: -1 });
    s = { ...s, pos: { x: stairs.inside.x + 0.5, y: stairs.inside.y + 0.9 } };
    s = steer(s, 0, -1, false);
    for (let k = 0; k < 60 && s.stage === 'search'; k++) s = tick(s, 1 / 60);
    expect(s.stage).toBe('door');
    s = tick(s, CS.fadeSec);
    expect(areaOf(s, s.pos)).toBe(2);
    // Walking along past a door doesn't go through it.
    let t = newCreepy({ tier: 4 }, ['a'], 4);
    const d = t.doors[0]!;
    t = { ...t, bears: [], pos: { x: d.inside.x + 0.5, y: d.inside.y - 0.5 } };
    t = steer(t, 0, 1, false);
    let past = false;
    for (let k = 0; k < 60; k++) {
      t = tick(t, 1 / 60);
      past ||= cellOf(t.pos).y === d.inside.y;
      expect(t.stage).toBe('search');
    }
    expect(past).toBe(true);
  });

  it('holding Shift keeps running through a door; a clicked run stops at the door', () => {
    const start = newCreepy({ tier: 4 }, ['a'], 4);
    const door = start.doors[0]!;
    // Shift and → held into the door: still running on the other side, at running speed.
    let s: CreepyState = {
      ...start,
      bears: [],
      pos: { x: door.inside.x + 0.2, y: door.inside.y + 0.5 },
    };
    s = steer(s, door.out.x, door.out.y, true);
    for (let k = 0; k < 120 && s.stage === 'search'; k++) s = tick(s, 1 / 60);
    expect(s.stage).toBe('door');
    expect(s.running).toBe(true);
    s = tick(s, CS.fadeSec + 0.01);
    expect(s.stage).toBe('search');
    expect(areaOf(s, s.pos)).toBe(1);
    const x0 = s.pos.x;
    for (let k = 0; k < 6; k++) s = tick(s, 1 / 60);
    expect(s.running).toBe(true);
    expect((s.pos.x - x0) * 10).toBeCloseTo(ST.run);
    // A double-click run to the door: the path ends there, and so does the running.
    let t: CreepyState = { ...start, bears: [] };
    t = walkTo(t, { x: door.x, y: door.y }, true);
    expect(t.running).toBe(true);
    for (let k = 0; k < 60 * 30 && t.stage === 'search'; k++) t = tick(t, 1 / 60);
    expect(t.stage).toBe('door');
    expect(t.running).toBe(false);
  });

  it('the strip counts keys by area; the arrow points to the right door while the back door is in another area', () => {
    let s = newCreepy({ tier: 5 }, ['a'], 8);
    for (const id of s.keyIn) s = findKey(s, id);
    expect(keysByArea(s)).toEqual([1, 1, 1]);
    // In the first area: the arrow points along the way to its door.
    const door = s.doors[0]!;
    s = { ...s, pos: { ...s.plan.start } };
    const path = pathTo(s.plan, s.solid, cellOf(s.pos), door.inside)!;
    const ahead = path[Math.min(2, path.length - 1)]!;
    expect(exitHeading(s)).toBeCloseTo(
      Math.atan2(ahead.y + 0.5 - s.pos.y, ahead.x + 0.5 - s.pos.x),
    );
  });

  it('a bear sees a hiker in front of it, not one behind it or hidden', () => {
    let s = newCreepy({ tier: 1 }, ['a'], 2);
    const b = s.bears[0]!;
    const ahead = { x: b.pos.x + Math.cos(b.facing) * 1.2, y: b.pos.y + Math.sin(b.facing) * 1.2 };
    s = { ...s, pos: ahead };
    expect(sees(s, b)).toBe(true);
    const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    s = { ...s, pos: { x: spot.x - 0.5, y: spot.y + 0.5 } };
    s = hide(s, spot.id);
    expect(s.hidden).toBe(spot.id);
    expect(sees(s, b)).toBe(false);
  });

  it('a hidden hiker is never caught, even by a bear that saw them hide: it sniffs, then goes back', () => {
    for (let seed = 1; seed <= 6; seed++) {
      let s = newCreepy({ tier: 3 }, ['a'], seed);
      const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
      const pos = beside(s, spot);
      // A bear right behind the hiker, chasing and watching.
      const facing = Math.atan2(pos.y - spot.y - 0.5, pos.x - spot.x - 0.5);
      const bear = {
        ...s.bears[0]!,
        pos: { x: pos.x + Math.cos(facing) * 2, y: pos.y + Math.sin(facing) * 2 },
        facing: facing + Math.PI,
        mode: 'chase' as const,
        path: [],
        sawAt: 0,
      };
      s = { ...s, pos, bears: [bear, ...s.bears.slice(1)] };
      expect(sees(s, bear)).toBe(true);
      s = hide(s, spot.id);
      expect(s.bears[0]!.sawHide).toBe(true);
      // It comes to the spot and sniffs about: never a catch.
      let sniffed = false;
      for (let k = 0; k < 60 * 12; k++) {
        s = tick(s, 1 / 60);
        expect(s.stage).toBe('search');
        sniffed ||= s.bears[0]!.mode === 'sniff';
      }
      expect(sniffed).toBe(true);
      expect(s.caught).toEqual([]);
      expect(['return', 'patrol']).toContain(s.bears[0]!.mode);
    }
  });

  it('the sniff lasts its time, beside the spot; getting out right beside it is still dangerous', () => {
    let s = newCreepy({ tier: 1 }, ['a'], 4);
    const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    const side = beside(s, spot);
    s = hide({ ...s, pos: side }, spot.id);
    expect(s.hidden).toBe(spot.id);
    const bear = {
      ...s.bears[0]!,
      pos: { ...side },
      mode: 'chase' as const,
      sawHide: true,
      target: { x: spot.x + 0.5, y: spot.y + 0.5 },
      path: [],
    };
    s = tick({ ...s, bears: [bear] }, 1 / 60);
    expect(s.bears[0]!.mode).toBe('sniff');
    expect(s.events.at(-1)?.kind).toBe('sniff');
    s = wait(s, BEAR_SNIFF - 0.1);
    expect(s.bears[0]!.mode).toBe('sniff');
    // Out now, right beside it: it sees the hiker and catches them.
    s = unhide(s);
    s = wait(s, 0.5);
    expect(s.caught).toEqual(['a']);
  });

  it('the wanderer follows through a door, coming in a few seconds after the hiker', () => {
    let s = newCreepy({ tier: 5 }, ['a'], 6);
    const wanderer = s.bears.findIndex((b) => b.wanders);
    expect(wanderer).toBeGreaterThanOrEqual(0);
    expect(areaOf(s, s.bears[wanderer]!.pos)).toBe(0);
    // Only the wanderer: the hiker goes through the first door.
    s = { ...s, bears: [s.bears[wanderer]!] };
    const door = s.doors[0]!;
    s = { ...s, pos: { x: door.inside.x + 0.5, y: door.inside.y + 0.5 } };
    s = walkTo(s, { x: door.x, y: door.y });
    s = tick(tick(s, 1 / 60), CS.fadeSec);
    expect(s.stage).toBe('search');
    expect(areaOf(s, s.pos)).toBe(1);
    expect(s.follow).not.toBeNull();
    // Out of the way and hidden, so it can't catch anyone.
    const spot = s.plan.furniture.find(
      (f) => (f.kind === 'locker' || f.kind === 'barrel') && areaOf(s, f) === 1,
    )!;
    s = { ...s, pos: { x: spot.x - 0.5, y: spot.y + 0.5 } };
    s = { ...s, hidden: spot.id };
    s = wait(s, CS.followSec - 0.2);
    expect(areaOf(s, s.bears[0]!.pos)).toBe(0);
    s = wait(s, 0.3);
    expect(areaOf(s, s.bears[0]!.pos)).toBe(1);
    const there = s.doors[door.to]!;
    expect(s.bears[0]!.pos).toEqual({ x: there.inside.x + 0.5, y: there.inside.y + 0.5 });
    expect(s.events.some((e) => e.kind === 'follow')).toBe(true);
    expect(s.follow).toBeNull();
    // It stays and wanders this area.
    s = wait(s, 20);
    expect(areaOf(s, s.bears[0]!.pos)).toBe(1);
    expect(s.bears[0]!.goal).not.toBeNull();
    expect(areaOf(s, s.bears[0]!.goal!.cell)).toBe(1);
    // Other areas' bears never follow.
    const four = newCreepy({ tier: 4 }, ['a'], 6);
    expect(four.bears.some((b) => b.wanders)).toBe(false);
  });

  it('a bear that reaches the hiker catches them; the next hiker starts at the entrance; keys stay found', () => {
    let s = newCreepy({ tier: 1 }, ['a', 'b'], 3);
    const b = s.bears[0]!;
    s = { ...s, keysFound: 1, pos: { ...b.pos } };
    s = tick(s, 1 / 60);
    expect(s.stage).toBe('caught');
    s = tick(s, CS.caughtSec + 0.01);
    s = tick(s, 2);
    expect(s.turns.at).toBe(1);
    expect(s.pos).toEqual(s.plan.start);
    expect(s.keysFound).toBe(1);
  });

  it('enough keys open the back door; an arrow points the way; out the door, everyone not caught passes', () => {
    let s = newCreepy({ tier: 1 }, ['a', 'b'], 4);
    s = { ...s, keysFound: 2, caught: ['a'], turns: { ...s.turns, at: 1, done: { a: false } } };
    const id = s.keyIn.find((k) => !s.searched.includes(k))!;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    s = { ...s, pos: { x: f.x - 0.5, y: f.y + 0.5 }, bears: [] };
    expect(exitHeading(s)).toBeNull();
    s = tick(search(s, id), ST.searchSec + 0.01);
    expect(s.over).toBe(false);
    expect(s.events.some((e) => e.kind === 'open')).toBe(true);
    // The arrow points to the next cells on the way, not through walls.
    const heading = exitHeading(s)!;
    const path = pathTo(s.plan, s.solid, cellOf(s.pos), exitCell(s)!)!;
    const ahead = path[Math.min(2, path.length - 1)]!;
    expect(heading).toBeCloseTo(Math.atan2(ahead.y + 0.5 - s.pos.y, ahead.x + 0.5 - s.pos.x));
    // Walk there.
    s = walkTo(s, s.plan.backDoor!);
    for (let k = 0; k < 60 * 60 && !s.over; k++) s = tick(s, 1 / 60);
    expect(s.over).toBe(true);
    expect(s.escaped).toBe(true);
    expect(result(s).safe).toEqual(['b']);
  });

  it('resources lie about; walking over one picks it up; a caught hiker loses theirs, the rest keep them', () => {
    let s = newCreepy({ tier: 2, pool: POOL }, ['a', 'b'], 6);
    expect(s.loose).toHaveLength(CS.tiers[2].loose);
    expect(newCreepy({ tier: 2 }, ['a'], 6).loose).toHaveLength(0);
    const [one, two] = s.loose;
    s = { ...s, bears: [], pos: { x: one!.x, y: one!.y } };
    s = tick(s, 1 / 60);
    expect(s.picked.a).toEqual([one!.resource]);
    expect(s.loose).toHaveLength(CS.tiers[2].loose - 1);
    // A bear catches a: it's gone.
    s = { ...s, bears: [{ ...s.bearStart[0]!, pos: { ...s.pos } }] };
    s = tick(s, 1 / 60);
    expect(s.stage).toBe('caught');
    expect(s.picked.a).toBeUndefined();
    s = tick(tick(s, CS.caughtSec + 0.01), 2);
    // b picks one up and gets out: b keeps it.
    s = { ...s, bears: [], pos: { x: two!.x, y: two!.y } };
    s = tick(s, 1 / 60);
    expect(s.picked.b).toEqual([two!.resource]);
    s = { ...s, keysFound: s.keysNeeded };
    const exit = exitCell(s)!;
    s = tick({ ...s, pos: { x: exit.x + 0.5, y: exit.y + 0.5 } }, 1 / 60);
    const r = result(s);
    expect(r.safe).toEqual(['b']);
    expect(r.found).toEqual({ b: [two!.resource] });
  });

  it('the demo bot comes out once the bears are back on their routes, or after hiding a while', () => {
    let s = newCreepy({ tier: 1 }, ['a'], 4);
    const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    s = hide({ ...s, pos: beside(s, spot) }, spot.id);
    expect(s.hidden).toBe(spot.id);
    // Free cells' middles, far off and close by (with a clear line to the hiker).
    const free: { x: number; y: number }[] = [];
    for (let y = 0; y < s.plan.rows; y++)
      for (let x = 0; x < s.plan.cols; x++)
        if (!s.solid.has(y * s.plan.cols + x)) free.push({ x: x + 0.5, y: y + 0.5 });
    const dist = (p: { x: number; y: number }) => Math.hypot(p.x - s.pos.x, p.y - s.pos.y);
    const far = free.find((p) => dist(p) > CS.bear.sight + 2)!;
    const close = free.find((p) => dist(p) > 2 && dist(p) < 4 && clearLine(s.plan, p, s.pos))!;
    // A bear far off and out of sight, still going back to its route.
    const bear = { ...s.bears[0]!, pos: far, mode: 'return' as const, path: [] };
    s = { ...s, bears: [bear] };
    const mem = {};
    const at = (sec: number, st = s) => ({ ...st, turnTime: s.turnTime + sec });
    expect(creepyBot(at(0), mem)).toBeNull();
    expect(creepyBot(at(CS.bot.hideSec - 0.1), mem)).toBeNull();
    // Hidden long enough: out, whatever the bear's doing.
    expect(creepyBot(at(CS.bot.hideSec), mem)).toBe('unhide');
    // Back on its route: out straight away.
    expect(creepyBot({ ...s, bears: [{ ...bear, mode: 'patrol' }] }, {})).toBe('unhide');
    // A bear close by keeps it in, however long it's hidden.
    const near = { ...s, bears: [{ ...bear, pos: close, mode: 'patrol' as const }] };
    const mem2 = {};
    expect(creepyBot(near, mem2)).toBeNull();
    expect(creepyBot(at(CS.bot.hideSec * 4, near), mem2)).toBeNull();
  });

  it.each(TIERS)(
    'the bot gets out at Tier %i some of the time',
    (tier) => {
      let out = 0;
      for (let seed = 1; seed <= 8; seed++)
        out += playBot(newCreepy({ tier }, ['a', 'b', 'c'], seed)).escaped ? 1 : 0;
      expect(out).toBeGreaterThanOrEqual(3);
    },
    60_000,
  );
});

const BEAR_SNIFF = CS.bear.sniffSec;
