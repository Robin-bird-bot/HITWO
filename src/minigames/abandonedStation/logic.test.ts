import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { current, playing } from '../quick/turns';
import { lit } from '../station/sight';
import type { Furniture } from '../station/plan';
import { abandonedBot } from './bot';
import {
  middleOf,
  newAbandoned,
  result,
  search,
  shaking,
  tick,
  walkTo,
  type AbandonedState,
} from './logic';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;
const POOL = ['wood', 'metal'];

function playBot(s0: AbandonedState, sec = 400, each?: (s: AbandonedState) => void) {
  let s = s0;
  const mem = {};
  for (let k = 0; k < 60 * sec && !s.over; k++) {
    const a = abandonedBot(s, mem);
    if (a && 'walk' in a) s = walkTo(s, a.walk);
    else if (a) s = search(s, a.search);
    s = tick(s, 1 / 60);
    each?.(s);
  }
  return s;
}

/** A free cell next to a piece (its middle), or nothing. */
function besideOf(s: AbandonedState, f: Furniture) {
  for (const [x, y] of [
    [f.x - 1, f.y],
    [f.x + f.w, f.y],
    [f.x, f.y - 1],
    [f.x, f.y + 1],
  ] as const) {
    if (x > 0 && y > 0 && x < s.plan.cols - 1 && y < s.plan.rows - 1)
      if (!s.solid.has(y * s.plan.cols + x)) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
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
  it('the tier’s rooms, footlockers, rangers and ghosts', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newAbandoned({ tier, pool: POOL }, ['a'], tier);
      const t = AS.tiers[tier];
      expect(s.plan.rooms).toHaveLength(t.rooms);
      expect(s.plan.furniture.filter((f) => f.kind === 'footlocker')).toHaveLength(t.footlockers);
      expect(s.rangers).toHaveLength(t.rangers);
      expect(s.ghosts).toHaveLength(t.ghosts);
    }
    const set = newAbandoned({ tier: 1, pool: POOL, rangers: 3, ghosts: 0 }, ['a'], 1);
    expect(set.rangers).toHaveLength(3);
    expect(set.ghosts).toHaveLength(0);
  });

  it('fewer finds (53, section 10): [35] % hold 1 resource, items lowered to match, [15] % haunted, the rest empty', () => {
    let pieces = 0;
    let resources = 0;
    let items = 0;
    let haunted = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = newAbandoned({ tier: 3, pool: POOL }, ['a'], seed);
      for (const f of s.plan.furniture) {
        const p = s.holds[f.id];
        if (f.kind === 'footlocker') {
          expect(p).toEqual({ kind: 'item', item: 'gear' });
          continue;
        }
        pieces++;
        if (s.haunted.includes(f.id)) {
          haunted++;
          expect(p).toBeUndefined();
        } else if (p?.kind === 'resources') {
          resources++;
          expect(p.ids).toHaveLength(1);
        } else if (p?.kind === 'item') items++;
      }
    }
    expect(pieces).toBeGreaterThan(3000);
    expect(resources / pieces).toBeCloseTo(AS.resourceShare, 1);
    expect(Math.abs(resources / pieces - AS.resourceShare)).toBeLessThan(0.03);
    expect(Math.abs(haunted / pieces - AS.hauntedShare)).toBeLessThan(0.03);
    // Items lowered to match: about 1 item per 15 resources, as before (12 % of
    // finds were items; the rest gave 2 resources on average).
    expect(Math.abs(items / pieces - AS.itemShare)).toBeLessThan(0.01);
    expect(resources / items).toBeGreaterThan(10);
    expect(resources / items).toBeLessThan(20);
    // More haunted pieces (the testing tab): the others shrink alike, and still fit.
    let many = 0;
    let found = 0;
    let gotItems = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = newAbandoned({ tier: 3, pool: POOL, haunted: 0.8 }, ['a'], seed);
      for (const f of s.plan.furniture) {
        if (f.kind === 'footlocker') continue;
        many++;
        const p = s.holds[f.id];
        if (p?.kind === 'resources') found++;
        if (p?.kind === 'item') gotItems++;
      }
    }
    const rest = 0.2 / (1 - AS.hauntedShare);
    expect(Math.abs(found / many - AS.resourceShare * rest)).toBeLessThan(0.03);
    expect(gotItems).toBeGreaterThan(0);
    // The testing tab can set the haunted share.
    const all = newAbandoned({ tier: 2, pool: POOL, haunted: 1 }, ['a'], 1);
    expect(all.haunted).toHaveLength(
      all.plan.furniture.filter((f) => f.kind !== 'footlocker').length,
    );
    expect(newAbandoned({ tier: 2, pool: POOL, haunted: 0 }, ['a'], 1).haunted).toEqual([]);
  });

  it('a haunted box looks normal until lit [0.6] s, then shakes; opening one costs [5] s with a BOO', () => {
    const s0 = quiet(2, 6);
    const start = s0.plan.start;
    const f = s0.plan.furniture.find(
      (x) =>
        x.kind !== 'footlocker' &&
        besideOf(s0, x) &&
        !lit(s0.plan, start, -Math.PI / 2, middleOf(x)) &&
        Math.hypot(middleOf(x).x - start.x, middleOf(x).y - start.y) > 4,
    )!;
    const beside = besideOf(s0, f)!;
    const facing = Math.atan2(middleOf(f).y - beside.y, middleOf(f).x - beside.x);
    let s: AbandonedState = {
      ...s0,
      haunted: [f.id],
      holds: {},
      pos: { ...start },
      facing: -Math.PI / 2,
    };
    // Out of the light: nothing.
    for (let k = 0; k < 60; k++) s = tick(s, 1 / 60);
    expect(shaking(s)).toEqual([]);
    // In the light: normal until revealSec, then it shakes (and rattles).
    s = { ...s, pos: beside, facing };
    let k = 0;
    for (; k < 120 && !shaking(s).length; k++) s = tick(s, 1 / 60);
    expect(k / 60).toBeCloseTo(AS.haunt.revealSec, 1);
    expect(shaking(s)).toEqual([f.id]);
    expect(s.spotted).toEqual([f.id]);
    expect(s.events.map((e) => e.kind)).toContain('rattle');
    // Out of the light again: it stops.
    s = tick({ ...s, pos: { ...start }, facing: -Math.PI / 2 }, 1 / 60);
    expect(shaking(s)).toEqual([]);
    // Opened (before it shows): BOO, and the time it costs.
    s = search({ ...s, pos: beside, facing, litFor: {} }, f.id);
    expect(s.searching?.id).toBe(f.id);
    const left = s.left;
    s = tick(s, ST.searchSec + 0.01);
    expect(left - s.left).toBeCloseTo(AS.haunt.cost + ST.searchSec + 0.01, 5);
    expect(s.events.at(-1)?.kind).toBe('boo');
    expect(s.wins.a).toBeUndefined();
    expect(s.searched).toContain(f.id);
    expect(shaking(s)).toEqual([]);
  });

  it('the bot leaves alone the haunted boxes it has seen shake', () => {
    let boos = 0;
    let spotted = 0;
    let found = 0;
    for (const seed of [1, 2, 3, 4]) {
      const end = playBot(
        newAbandoned({ tier: 2, pool: POOL, rangers: 0, ghosts: 0, haunted: 0.5 }, ['a'], seed),
        40,
        (s) => {
          for (const e of s.events) if (e.kind === 'boo' && e.at === s.time) boos++;
        },
      );
      spotted += end.spotted.length;
      found += end.wins.a?.resources?.length ?? 0;
    }
    expect(spotted).toBeGreaterThan(4);
    expect(found).toBeGreaterThan(0);
    expect(boos).toBeLessThan(spotted / 2);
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
          recent: [],
          goal: null,
          path: [],
          target: null,
          sawAt: -9,
          until: 0,
          turnAt: 99,
          sawHide: false,
          wanders: false,
          stay: { x: s.pos.x + 0.4, y: s.pos.y, at: 0 },
          nearHide: null,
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
