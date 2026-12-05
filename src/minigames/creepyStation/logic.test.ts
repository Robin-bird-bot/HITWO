import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { creepyBot } from './bot';
import { cellOf, pathTo } from '../station/plan';
import {
  exitCell,
  exitHeading,
  hide,
  newCreepy,
  result,
  roomAt,
  search,
  sees,
  tick,
  unhide,
  walkTo,
  type CreepyState,
} from './logic';

const CS = BALANCE.minigames.creepyStation;

function playBot(s0: CreepyState): CreepyState {
  let s = s0;
  const mem = {};
  for (let k = 0; k < 60 * 600 && !s.over; k++) {
    const a = creepyBot(s, mem);
    if (a === 'unhide') s = unhide(s);
    else if (a && 'walk' in a) s = walkTo(s, a.walk, a.run);
    else if (a && 'search' in a) s = search(s, a.search);
    else if (a && 'hide' in a) s = hide(s, a.hide);
    s = tick(s, 1 / 60);
  }
  return s;
}

const POOL = ['wood', 'metal', 'fur'];

describe('Abandoned Ranger Station (the challenge)', () => {
  it('the tier’s rooms and bears in a station bigger than the screen; 3 keys in different rooms', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newCreepy({ tier }, ['a'], tier);
      expect(s.plan.rooms).toHaveLength(CS.tiers[tier].rooms);
      expect(s.plan.cols).toBeGreaterThan(BALANCE.minigames.station.cols - 2);
      expect(s.plan.rows).toBeGreaterThan(BALANCE.minigames.station.rows);
      expect(s.bears).toHaveLength(CS.tiers[tier].bears);
      expect(new Set(s.keyIn).size).toBe(CS.keys);
      const rooms = s.keyIn.map((id) => s.plan.furniture.find((f) => f.id === id)!.room);
      expect(new Set(rooms).size).toBe(CS.keys);
      expect(rooms).not.toContain(roomAt(s.plan, cellOf(s.plan.start)));
    }
  });

  it('a locked back door in the top wall that can be walked to', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = newCreepy({ tier: 3 }, ['a'], seed);
      const door = s.plan.backDoor!;
      expect(door.y).toBe(0);
      expect(s.plan.walls[door.x]).toBe(true);
      expect(pathTo(s.plan, s.solid, cellOf(s.plan.start), exitCell(s)!)).not.toBeNull();
    }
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

  it('the third key opens the back door; an arrow points the way; out the door, everyone not caught passes', () => {
    let s = newCreepy({ tier: 1 }, ['a', 'b'], 4);
    s = { ...s, keysFound: 2, caught: ['a'], turns: { ...s.turns, at: 1, done: { a: false } } };
    const id = s.keyIn.find((k) => !s.searched.includes(k))!;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    s = { ...s, pos: { x: f.x - 0.5, y: f.y + 0.5 }, bears: [] };
    expect(exitHeading(s)).toBeNull();
    s = tick(search(s, id), BALANCE.minigames.station.searchSec + 0.01);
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
    s = { ...s, keysFound: CS.keys };
    const exit = exitCell(s)!;
    s = tick({ ...s, pos: { x: exit.x + 0.5, y: exit.y + 0.5 } }, 1 / 60);
    const r = result(s);
    expect(r.safe).toEqual(['b']);
    expect(r.found).toEqual({ b: [two!.resource] });
  });

  it('the bot gets out at Tier I some of the time', () => {
    let out = 0;
    for (let seed = 1; seed <= 8; seed++)
      out += playBot(newCreepy({ tier: 1 }, ['a', 'b', 'c'], seed)).escaped ? 1 : 0;
    expect(out).toBeGreaterThanOrEqual(3);
  });
});
