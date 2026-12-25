/** Bountiful Ranger Station with everyone in it (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { distTo } from '../station/plan';
import {
  BOUNTIFUL_RULES as R,
  bountifulSeatBot,
  newBountifulTogether,
  searcherOf,
  seenBy,
  togetherResult,
  viewFor,
  type BountifulTogether,
} from './together';

const AS = BALANCE.minigames.abandonedStation;
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const POOL = ['wood', 'stone'];
const game = (tier: 1 | 2 | 3 | 4 | 5 = 1, seed = 3, more = {}) =>
  newBountifulTogether({ tier, pool: POOL, ...more }, Object.keys(SEATS), SEATS, seed);
const steps = (t: BountifulTogether, sec: number) => {
  let out = t;
  for (let k = 0; k < Math.round(sec / R.sec); k++) out = R.step(out, R.sec);
  return out;
};
/** A player's hiker put beside a piece. */
const beside = (t: BountifulTogether, seat: number, id: number): BountifulTogether => {
  const f = t.station.plan.furniture.find((x) => x.id === id)!;
  return {
    ...t,
    searchers: t.searchers.map((h) =>
      h.seat === seat ? { ...h, pos: { x: f.x + f.w / 2, y: f.y + 1.4 } } : h,
    ),
  };
};
const quiet = { rangers: 0, ghosts: 0, haunted: 0 };

describe('Bountiful Ranger Station together', () => {
  it('each player’s first hikers search one station, then their second ones another', () => {
    const t = game();
    expect(t.rounds).toEqual([['ana', 'cy', 'di'], ['bo']]);
    expect(t.searchers.map((h) => h.seat)).toEqual([0, 1, 2]);
    const next = steps(t, AS.tiers[1].sec + 0.1);
    expect(next.round).toBe(1);
    expect(next.searchers.map((h) => h.id)).toEqual(['bo']);
    expect(next.handoff).toBeGreaterThan(0);
    // The others look on.
    expect(seenBy(next, 1).id).toBe('bo');
    expect(steps(next, AS.tiers[1].sec + 3).over).toBe(true);
  });

  it('there’s more to search the more hikers there are', () => {
    const count = (seats: Record<string, number>) => {
      let n = 0;
      for (let seed = 1; seed <= 6; seed++)
        n += newBountifulTogether({ tier: 2, pool: POOL }, Object.keys(seats), seats, seed).station
          .plan.furniture.length;
      return n;
    };
    expect(count({ a: 0, b: 1, c: 2 })).toBeGreaterThan(count({ a: 0, b: 1 }));
    expect(count({ a: 0, b: 1 })).toBeGreaterThan(count({ a: 0 }));
    const lockers = game(2).station.plan.furniture.filter((f) => f.kind === 'footlocker');
    expect(lockers).toHaveLength(3 * AS.tiers[2].footlockers);
  });

  it('two at one piece: the first one done gets what’s in it', () => {
    let t = game(1, 3, quiet);
    const id = Number(Object.keys(t.station.holds)[0]);
    t = beside(beside(t, 0, id), 1, id);
    t = R.act(t, { search: id }, 1);
    t = steps(t, 0.2);
    t = R.act(t, { search: id }, 0);
    expect(t.searchers.filter((h) => h.searching)).toHaveLength(2);
    t = steps(t, 1);
    expect(t.station.searched).toEqual([id]);
    expect(Object.keys(t.station.wins)).toEqual(['cy']);
    expect(searcherOf(t, 1)!.found?.id).toBe(id);
    expect(searcherOf(t, 0)!.found).toBeNull();
    expect(searcherOf(t, 0)!.searching).toBeNull();
  });

  it('a ranger kicks out the one it reaches, and the rest go on', () => {
    let t = game(1);
    const r = t.station.rangers[0]!;
    t = {
      ...t,
      searchers: t.searchers.map((h) => (h.seat === 1 ? { ...h, pos: { ...r.pos } } : h)),
    };
    t = steps(t, 0.1);
    expect(t.station.kickedOut).toEqual(['cy']);
    expect(searcherOf(t, 1)!.kicked).not.toBeNull();
    expect(searcherOf(t, 0)!.kicked).toBeNull();
    // They see it for a moment, then look on.
    expect(seenBy(t, 1).id).toBe('cy');
    expect(seenBy(steps(t, AS.kickedSec + 0.1), 1).id).not.toBe('cy');
    // Nothing they do counts any more.
    expect(R.act(t, { steer: { x: 1, y: 0 } }, 1)).toBe(t);
  });

  it('nobody moves anyone else’s hiker, and one with none in it changes nothing', () => {
    const t = game(1, 3, quiet);
    const moved = steps(R.act(t, { steer: { x: 0, y: -1 } }, 2), 0.3);
    expect(searcherOf(moved, 2)!.pos.y).toBeLessThan(searcherOf(t, 2)!.pos.y);
    expect(searcherOf(moved, 0)!.pos).toEqual(searcherOf(t, 0)!.pos);
    expect(R.act(t, { steer: { x: 1, y: 0 } }, 3)).toBe(t);
  });

  it('a whole game by bots on three devices ends the same on each', { timeout: 30000 }, () => {
    const all = playShared(game(3, 8), R, bountifulSeatBot, { sec: 140 });
    expect(all[0]!.over).toBe(true);
    for (const s of all.slice(1)) expect(packGame(s)).toBe(packGame(all[0]));
    const won = togetherResult(all[0]!).wins!;
    expect(Object.keys(won).sort()).toEqual(['ana', 'bo', 'cy', 'di']);
    expect(Object.values(won).filter((w) => w.resources?.length).length).toBeGreaterThan(1);
  });

  it('it goes to another device and back as text, and plays on the same', () => {
    const t = steps(game(5, 2), 4);
    const back = unpackGame<BountifulTogether>(packGame(t));
    expect(back).toEqual(t);
    expect(packGame(steps(back, 3))).toBe(packGame(steps(t, 3)));
  });

  it('a hiker’s view goes by the one-device rules', () => {
    const t = game(1, 3, quiet);
    const v = viewFor(t, t.searchers[1]!);
    expect(v.turns.order[v.turns.at]).toBe('cy');
    const f = v.plan.furniture.find((x) => distTo(x, v.pos) > 3)!;
    const walking = R.act(t, { walk: { x: f.x, y: f.y } }, 1);
    expect(searcherOf(walking, 1)!.then).toEqual({ act: 'search', id: f.id });
  });
});
