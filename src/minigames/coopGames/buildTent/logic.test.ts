/** Playing Build-a-Tent (89-co-op-games.md, sections 4.1 and 4.3). */
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { SLOW_TESTS } from '../../../test/slow';
import { TIERS, type Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { tentBot } from './bot';
import {
  canEnter,
  gateOpen,
  isLight,
  newTent,
  passed,
  piecesOf,
  TENT_RULES,
  type TentState,
} from './logic';
import { distances } from '../grid';
import { inCamp, type TentMap } from './maze';
import { STEP, type Spot, type Way } from '../walk';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const BT = BALANCE.coopGames.buildTent;
const { act, step } = TENT_RULES;
const run = (s: TentState, sec: number) => {
  let out = s;
  for (let t = 0; t < sec - 1e-9; t += TENT_RULES.sec) out = step(out, TENT_RULES.sec);
  return out;
};
const go = (s: TentState, place: number, ...ways: Way[]): TentState =>
  act(s, { k: 'go', ways }, place);

/** A small maze by hand: camp in the middle, a corridor east with a gate, and one west with its button. */
const ROWS = [
  '###############',
  '#####.....#####',
  '#####.....#####',
  '#.............#',
  '#####.....#####',
  '#####.....#####',
  '###############',
];
const MAP: TentMap = {
  w: 15,
  h: 7,
  rows: ROWS,
  camp: { x: 7, y: 3 },
  pieces: [
    { x: 13, y: 3, kind: 'groundcloth' },
    { x: 1, y: 3, kind: 'poles' },
  ],
  gates: [{ x: 11, y: 3, bx: 3, by: 3, color: 0 }],
  raccoon: null,
  walk: 1,
};
const small = (tier: Tier = 3): TentState => {
  const s = newTent(tier, 2, 1);
  return {
    ...s,
    map: MAP,
    walkers: s.walkers.map((w, i) => ({ ...w, x: 6 + 2 * i, y: 3, fx: 6 + 2 * i, fy: 3 })),
    things: [
      ...MAP.pieces.map((p) => ({ ...p, at: 'ground' as const })),
      { kind: 'flashlight', x: 7, y: 5, at: 'ground' },
    ],
    raccoon: null,
  };
};
const at = (s: TentState, place: number, p: Spot, holds: number | null = null): TentState => ({
  ...s,
  walkers: s.walkers.map((w, i) =>
    i === place ? { ...w, ...p, fx: p.x, fy: p.y, t: 1, want: [], holds, left: null } : w,
  ),
  things: s.things.map((t, i) => (i === holds ? { ...t, at: 'held' } : t)),
});
const spot = (s: TentState, place: number) => [s.walkers[place]!.x, s.walkers[place]!.y];

describe('walking', () => {
  it('goes tile by tile while a way’s held, [0.13] s each', () => {
    const s = run(go(small(), 0, 1), 0.13 * 3 - 0.01);
    expect(spot(s, 0)).toEqual([9, 3]);
    const stop = run(go(s, 0), 1);
    expect(spot(stop, 0)).toEqual([9, 3]);
    expect(stop.walkers[0]!.t).toBe(1);
  });

  it('a quick tap walks one tile, and hedges stop you', () => {
    const tapped = run(go(go(small(), 0, 0), 0), 1);
    expect(spot(tapped, 0)).toEqual([6, 2]);
    expect(spot(run(go(small(), 0, 0), 2), 0)).toEqual([6, 1]);
  });

  it('with two ways held, the newest that’s open is walked', () => {
    // Up is hedge out here: they walk on east until camp's edge opens up.
    let s = at(small(), 0, { x: 3, y: 3 });
    s = run(go(s, 0, 0, 1), 0.13 * 2 + 0.01);
    expect(s.walkers[0]!.face).toBe(0);
    expect(spot(s, 0)).toEqual([5, 2]);
  });
});

describe('the pieces', () => {
  it('walking onto one picks it up, one at a time, and camp takes it', () => {
    let s = at(small(), 0, { x: 2, y: 3 });
    s = run(go(s, 0, 3), 0.2);
    expect(s.walkers[0]!.holds).toBe(1);
    expect(s.things[1]!.at).toBe('held');
    s = run(go(s, 0, 1), 0.13 * 4 + 0.05);
    expect(s.things[1]!.at).toBe('tent');
    expect(s.walkers[0]!.holds).toBeNull();
    expect(s.end).toBeNull();
  });

  it('bringing one doesn’t pick up what lies there', () => {
    // The flashlight's at (7, 5).
    let s = at(small(), 0, { x: 6, y: 5 }, 1);
    s = run(go(s, 0, 1), 0.2);
    expect(s.things[1]!.at).toBe('tent');
    expect(s.walkers[0]!.holds).toBeNull();
    s = run(go(go(s, 0, 1), 0), 0.2);
    s = run(go(go(s, 0, 3), 0), 0.2);
    expect(isLight(s, s.walkers[0]!.holds)).toBe(true);
  });

  it('DROP puts it down, and it’s not picked up again until you step off and back', () => {
    let s = at(small(), 0, { x: 3, y: 3 }, 1);
    s = act(s, { k: 'drop' }, 0);
    expect(s.things[1]).toMatchObject({ at: 'ground', x: 3, y: 3 });
    expect(run(s, 1).walkers[0]!.holds).toBeNull();
    s = run(go(run(go(s, 0, 1), 0.1), 0, 3), 0.3);
    expect(s.walkers[0]!.holds).toBe(1);
  });

  it('DROP hands it to someone on the same tile with empty hands', () => {
    let s = at(at(small(), 0, { x: 3, y: 3 }, 1), 1, { x: 3, y: 3 });
    s = act(s, { k: 'drop' }, 0);
    expect(s.walkers.map((w) => w.holds)).toEqual([null, 1]);
    expect(s.things[1]!.at).toBe('held');
  });

  it('the last one passes at once', () => {
    let s = at(small(), 0, { x: 4, y: 3 }, 1);
    s = { ...s, things: s.things.map((t, i) => (i === 0 ? { ...t, at: 'tent' as const } : t)) };
    s = run(go(s, 0, 1), 0.2);
    expect(s.over && passed(s)).toBe(true);
  });

  it('two going for one: the first there gets it', () => {
    let s = at(at(small(), 0, { x: 3, y: 3 }), 1, { x: 2, y: 3 });
    s = run(go(go(s, 0, 3), 1, 3), 0.5);
    expect(s.walkers.map((w) => w.holds)).toEqual([null, 1]);
  });
});

describe('gates and the flashlight', () => {
  it('a gate is open while someone stands on its button', () => {
    let s = at(small(), 0, { x: 10, y: 3 });
    const [gate] = s.map.gates;
    expect(canEnter(s, 11, 3)).toBe(false);
    expect(spot(run(go(s, 0, 1), 1), 0)).toEqual([10, 3]);
    s = at(s, 1, { x: 3, y: 3 });
    expect(gateOpen(s, gate!)).toBe(true);
    s = run(go(s, 0, 1), 0.5);
    expect(spot(s, 0)).toEqual([13, 3]);
    // They step off with someone inside: shut in, until it's pressed again.
    s = run(go(at(s, 1, { x: 7, y: 3 }), 0, 3), 1);
    expect(spot(s, 0)).toEqual([12, 3]);
  });

  it('whoever holds the flashlight points it, and can’t carry pieces', () => {
    let s = run(go(at(small(), 0, { x: 7, y: 4 }), 0, 2), 0.2);
    expect(isLight(s, s.walkers[0]!.holds)).toBe(true);
    // Camp doesn't take it.
    expect(inCamp(s.map, s.walkers[0]!.x, s.walkers[0]!.y)).toBe(true);
    s = act(s, { k: 'aim', x: 3, y: 1.5 }, 0);
    expect(s.walkers[0]!.aim).toEqual({ x: 3, y: 1.5 });
    s = run(go(at(s, 0, { x: 2, y: 3 }, 2), 0, 3), 0.3);
    expect(spot(s, 0)).toEqual([1, 3]);
    expect(isLight(s, s.walkers[0]!.holds)).toBe(true);
    expect(s.things[1]!.at).toBe('ground');
  });

  it('there’s one from Tier III, and two with 4 players', () => {
    const lights = (tier: Tier, players: number) =>
      newTent(tier, players, 5).things.filter((t) => t.kind === 'flashlight').length;
    expect([lights(2, 4), lights(3, 2), lights(3, 3), lights(5, 4)]).toEqual([0, 1, 1, 2]);
  });
});

describe('the raccoon (Tier V)', () => {
  it('makes whoever it meets drop their piece, then rests', () => {
    let s = at(small(), 0, { x: 3, y: 3 }, 1);
    s = { ...s, raccoon: { x: 3, y: 3, fx: 2, fy: 3, t: 0.9, rest: 0, was: { x: 2, y: 3 } } };
    s = run(s, 0.1);
    expect(s.walkers[0]!.holds).toBeNull();
    expect(s.things[1]).toMatchObject({ at: 'ground', x: 3, y: 3 });
    expect(s.robbed).toMatchObject({ place: 0 });
    expect(s.raccoon!.rest).toBeGreaterThan(1);
    // It stays down till they step off and back.
    expect(run(s, 1).walkers[0]!.holds).toBeNull();
  });

  it('leaves the flashlight alone, and never comes into camp', () => {
    let s = at(small(), 0, { x: 3, y: 3 }, 2);
    s = { ...s, raccoon: { x: 4, y: 3, fx: 4, fy: 3, t: 1, rest: 0, was: { x: 4, y: 3 } } };
    for (let k = 0; k < 40; k++) {
      s = run(s, 0.25);
      expect(inCamp(s.map, s.raccoon!.x, s.raccoon!.y)).toBe(false);
    }
    expect(isLight(s, s.walkers[0]!.holds)).toBe(true);
  });
});

/** The prototype's check (`docs/mockups/dec24/tests/tent-bot.py`): one fetches, the other holds buttons. */
describe('the 125 mazes', () => {
  /** Walks there by the only way there is. False: a gate's shut. */
  const walk = (s: TentState, place: number, to: Spot): [TentState, boolean] => {
    let out = s;
    const dist = distances(s.map, [to]);
    for (;;) {
      const w = out.walkers[place]!;
      const d = dist[w.y]![w.x]!;
      if (d === 0) return [out, true];
      const way = STEP.findIndex(([dx, dy]) => dist[w.y + dy]?.[w.x + dx] === d - 1) as Way;
      if (!canEnter(out, w.x + STEP[way]![0], w.y + STEP[way]![1])) return [out, false];
      out = run(go(go(out, place, way), place), BT.stepSec + 0.02);
      if (out.end) return [out, true];
    }
  };
  for (const tier of TIERS)
    it(`Tier ${tier}: the tent goes up in all 25`, () => {
      for (let n = 0; n < 25; n++) {
        let s: TentState = { ...newTent(tier, 2, 300 + n * 7), raccoon: null, left: 1e6 };
        s = { ...s, things: piecesOf(s) };
        const past = (to: Spot) => {
          let [next, there] = walk(s, 0, to);
          for (const g of s.map.gates) {
            if (there) break;
            [next] = walk(next, 1, { x: g.bx, y: g.by });
            [next, there] = walk(next, 0, to);
          }
          s = next;
          return there;
        };
        s.map.pieces.forEach((p, i) => {
          expect(past(p)).toBe(true);
          expect(s.walkers[0]!.holds).toBe(i);
          expect(past(s.map.camp)).toBe(true);
          expect(s.things[i]!.at).toBe('tent');
          if (!s.end) [s] = walk(s, 1, { x: s.map.camp.x + 1, y: s.map.camp.y });
        });
        expect(passed(s)).toBe(true);
      }
    });
});

describe('the bot', () => {
  for (const tier of TIERS)
    for (const players of [2, 3, 4])
      it(`puts the tent up in time in every place: Tier ${tier}, ${players} players`, () => {
        for (let seed = 1; seed <= (SLOW_TESTS ? 12 : 2); seed++) {
          const s = playOut(
            newTent(tier, players, seed * 31),
            TENT_RULES,
            Array.from({ length: players }, () => tentBot),
            { seed },
          );
          expect(s.end).toMatchObject({ won: true });
        }
      }, 60_000);

  it('with everyone else gone, a gate’s piece stays out there and time runs out', () => {
    for (const idle of [0, 1]) {
      const s = playOut(
        newTent(2, 2, 5),
        TENT_RULES,
        [0, 1].map((p) => (p === idle ? null : tentBot)),
      );
      expect(s.end).toMatchObject({ won: false });
      expect(piecesOf(s).filter((t) => t.at === 'tent').length).toBeGreaterThan(0);
      expect(s.time - s.end!.at).toBeGreaterThanOrEqual(BT.answerSec - 0.1);
    }
  });

  it('its state can be sent to another device at any moment', () => {
    let k = 0;
    const s = playOut(newTent(5, 3, 8), TENT_RULES, [tentBot, tentBot, tentBot], {
      each: (x) => (k++ % 30 ? x : (JSON.parse(JSON.stringify(x)) as TentState)),
    });
    expect(passed(s)).toBe(true);
  });

  it('puts the flashlight down, but never into someone’s hands', () => {
    let s = at(small(), 0, { x: 7, y: 5 }, 2);
    expect(tentBot(s, 0, {}, s.rng, 9)).toEqual({ k: 'drop' });
    s = at(s, 1, { x: 7, y: 5 });
    expect(tentBot(s, 0, { goal: '1,3', from: 0 }, s.rng, 9)).toMatchObject({ k: 'go' });
  });
});
