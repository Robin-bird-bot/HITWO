import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { creepyBot } from './bot';
import {
  hide,
  newCreepy,
  result,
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

describe('Creepy Ranger Station', () => {
  it('the tier’s rooms and bears; 3 keys in furniture you can search', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newCreepy({ tier }, ['a'], tier);
      expect(s.plan.rooms).toHaveLength(CS.tiers[tier].rooms);
      expect(s.bears).toHaveLength(CS.tiers[tier].bears);
      expect(new Set(s.keyIn).size).toBe(CS.keys);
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

  it('the third key gets everyone not caught out', () => {
    let s = newCreepy({ tier: 1 }, ['a', 'b'], 4);
    s = { ...s, keysFound: 2, caught: ['a'], turns: { ...s.turns, at: 1, done: { a: false } } };
    const id = s.keyIn.find((k) => !s.searched.includes(k))!;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    s = { ...s, pos: { x: f.x - 0.5, y: f.y + 0.5 }, bears: [] };
    s = tick(search(s, id), BALANCE.minigames.station.searchSec + 0.01);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['b']);
  });

  it('the bot gets out at Tier I some of the time', () => {
    let out = 0;
    for (let seed = 1; seed <= 8; seed++)
      out += playBot(newCreepy({ tier: 1 }, ['a', 'b', 'c'], seed)).keysFound >= CS.keys ? 1 : 0;
    expect(out).toBeGreaterThanOrEqual(3);
  });
});
