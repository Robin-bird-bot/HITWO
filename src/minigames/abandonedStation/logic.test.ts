import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { current, playing } from '../quick/turns';
import { abandonedBot } from './bot';
import { newAbandoned, result, search, tick, walkTo, type AbandonedState } from './logic';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;
const POOL = ['wood', 'metal'];

function playBot(s0: AbandonedState): AbandonedState {
  let s = s0;
  for (let k = 0; k < 60 * 400 && !s.over; k++) {
    const a = abandonedBot(s);
    if (a && 'walk' in a) s = walkTo(s, a.walk);
    else if (a) s = search(s, a.search);
    s = tick(s, 1 / 60);
  }
  return s;
}

/** Ticks until the hand-off is over and the hiker is playing. */
function untilPlaying(s0: AbandonedState): AbandonedState {
  let s = s0;
  for (let k = 0; k < 60 * 10 && !playing(s.turns); k++) s = tick(s, 1 / 60);
  return s;
}

/** A quiet station (no rangers or ghosts) with the hiker in the middle of a room. */
function quiet(tier: 1 | 2 | 3 | 4 | 5, seed: number, order = ['a']): AbandonedState {
  const s = untilPlaying(newAbandoned({ tier, pool: POOL, rangers: 0, ghosts: 0 }, order, seed));
  const r = s.plan.rooms[0]!;
  return { ...s, pos: { x: (r.x0 + r.x1 + 1) / 2, y: (r.y0 + r.y1 + 1) / 2 } };
}

describe('Bountiful Ranger Station', () => {
  it('the tier’s rooms, finds, footlockers, rangers and ghosts', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newAbandoned({ tier, pool: POOL }, ['a'], tier);
      const t = AS.tiers[tier];
      expect(s.plan.rooms).toHaveLength(t.rooms);
      expect(s.plan.furniture.filter((f) => f.kind === 'footlocker')).toHaveLength(t.footlockers);
      const finds = Object.entries(s.holds).filter(
        ([id]) => s.plan.furniture.find((f) => f.id === Number(id))?.kind !== 'footlocker',
      );
      expect(finds.length).toBe(Math.min(t.finds, s.plan.furniture.length - t.footlockers));
      expect(s.rangers).toHaveLength(t.rangers);
      expect(s.ghosts).toHaveLength(t.ghosts);
    }
    const set = newAbandoned({ tier: 1, pool: POOL, rangers: 3, ghosts: 0 }, ['a'], 1);
    expect(set.rangers).toHaveLength(3);
    expect(set.ghosts).toHaveLength(0);
  });

  it('more resources: 1–3 a find, and now and then an item', () => {
    let items = 0;
    let finds = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = newAbandoned({ tier: 3, pool: POOL }, ['a'], seed);
      const footlockers = new Set(
        s.plan.furniture.filter((f) => f.kind === 'footlocker').map((f) => f.id),
      );
      for (const [id, p] of Object.entries(s.holds)) {
        if (footlockers.has(Number(id))) continue;
        finds++;
        if (p.kind === 'item') items++;
        else if (p.kind === 'resources') {
          expect(p.ids.length).toBeGreaterThanOrEqual(AS.amount[0]);
          expect(p.ids.length).toBeLessThanOrEqual(AS.amount[1]);
        }
      }
    }
    expect(items).toBeGreaterThan(0);
    expect(items / finds).toBeLessThan(AS.itemChance * 2.5);
  });

  it('searching takes a moment and gives what the piece holds; each piece once', () => {
    let s = quiet(1, 2);
    const id = Number(
      Object.entries(s.holds).find(([, p]) => p.kind === 'resources')?.[0] ??
        Object.keys(s.holds)[0],
    );
    const f = s.plan.furniture.find((x) => x.id === id)!;
    s = { ...s, pos: { x: f.x - 0.5, y: f.y + 0.5 } };
    s = search(s, id);
    expect(s.searching?.id).toBe(id);
    s = tick(s, ST.searchSec + 0.01);
    expect((s.wins.a?.resources?.length ?? 0) + (s.wins.a?.items?.length ?? 0)).toBeGreaterThan(0);
    expect(search(s, id)).toBe(s);
  });

  it('walking goes around walls to the spot clicked', () => {
    let s = untilPlaying(newAbandoned({ tier: 1, pool: POOL, rangers: 0, ghosts: 0 }, ['a'], 3));
    const r = s.plan.rooms.at(-1)!;
    s = walkTo(s, { x: r.x0, y: r.y0 });
    expect(s.path.length).toBeGreaterThan(5);
    for (let k = 0; k < 60 * 30 && s.path.length; k++) s = tick(s, 1 / 60);
    expect(Math.floor(s.pos.x)).toBe(r.x0);
    expect(Math.floor(s.pos.y)).toBe(r.y0);
  });

  it('a ranger is slower than the hiker, even chasing', () => {
    expect(AS.ranger.chase).toBeLessThan(ST.walk);
    expect(AS.ranger.walk).toBeLessThan(AS.ranger.chase);
  });

  it('a ranger who reaches the hiker kicks them out; they keep what they found', () => {
    let s = quiet(2, 5, ['a', 'b']);
    s = {
      ...s,
      wins: { a: { resources: ['wood'] } },
      rangers: [
        {
          pos: { x: s.pos.x + 0.4, y: s.pos.y },
          facing: Math.PI,
          mode: 'patrol',
          route: [],
          stop: 0,
          path: [],
          target: null,
          sawAt: -9,
          until: 0,
          turnAt: 99,
          sawHide: false,
          wanders: false,
        },
      ],
    };
    s = tick(s, 1 / 60);
    expect(s.kicked).not.toBeNull();
    expect(s.kickedOut).toEqual(['a']);
    expect(s.events.map((e) => e.kind)).toContain('kicked');
    // No searching or walking while kicked out.
    expect(walkTo(s, { x: 1, y: 1 })).toBe(s);
    for (let k = 0; k < 60 * 3 && current(s.turns) === 'a'; k++) s = tick(s, 1 / 60);
    expect(current(s.turns)).toBe('b');
    expect(s.kicked).toBeNull();
    expect(s.wins.a?.resources).toEqual(['wood']);
  });

  it('a ghost kept in the light takes time off the clock, then goes far away', () => {
    for (const tier of [1, 5] as const) {
      let s = quiet(tier, 7);
      s = { ...s, ghosts: [{ x: s.pos.x, y: s.pos.y, to: { ...s.pos }, litFor: 0 }] };
      const start = s.left;
      let k = 0;
      for (; k < 60 * 5 && !s.events.some((e) => e.kind === 'ghost'); k++) s = tick(s, 1 / 60);
      // Lost after about ghostSec in the light: ghostCost off, besides the time that passed.
      expect(k / 60).toBeCloseTo(AS.ghostSec[tier], 1);
      expect(start - s.left).toBeCloseTo(AS.ghostCost + k / 60, 1);
      const g = s.ghosts[0]!;
      expect(g.litFor).toBe(0);
      expect(Math.hypot(g.x - s.pos.x, g.y - s.pos.y)).toBeGreaterThan(4);
    }
  });

  it('out of the light, a ghost’s time resets', () => {
    let s = quiet(1, 7);
    const need = AS.ghostSec[1];
    s = {
      ...s,
      facing: 0,
      ghosts: [
        {
          x: s.pos.x - 12,
          y: s.pos.y,
          to: { x: s.pos.x - 12, y: s.pos.y + 0.1 },
          litFor: need - 0.01,
        },
      ],
    };
    const left = s.left;
    s = tick(s, 1 / 60);
    expect(s.ghosts[0]!.litFor).toBe(0);
    expect(s.left).toBeCloseTo(left - 1 / 60, 5);
  });

  it('time up ends the turn; everyone keeps what they found; the bot finds things', () => {
    const s = playBot(newAbandoned({ tier: 2, pool: POOL }, ['a', 'b'], 4));
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b']);
    expect((r.wins?.a?.resources?.length ?? 0) + (r.wins?.a?.items?.length ?? 0)).toBeGreaterThan(
      0,
    );
  });
});
