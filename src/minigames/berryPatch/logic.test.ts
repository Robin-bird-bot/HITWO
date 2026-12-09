import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { current } from '../quick/turns';
import { TIERS } from '../types';
import { bearGoal, chasing, lureNear } from './bears';
import { berryPatchBot, nearestToGoal } from './bot';
import {
  bearsIn,
  clockFor,
  clockText,
  dropHoney,
  goal,
  hidden,
  inPool,
  isSpare,
  leftOf,
  newBerryPatch,
  optionsFrom,
  pickedBy,
  poolOf,
  posOf,
  result,
  rowOf,
  steer,
  tick,
  timeUp,
  type Bear,
  type BearKind,
  type BerryPatchOptions,
  type BerryPatchState,
  type Dir,
} from './logic';
import { keyOf, nearestPath, quarterOf, xOf, yOf } from './mazes';

const BP = BALANCE.minigames.berryPatch;
const DT = 1 / 60;

/** Hedgerows, not mirrored at seed 1? Pinned by id; the tests read the tiles from it. */
function game(o: Partial<BerryPatchOptions> = {}, order = ['a'], seed = 1): BerryPatchState {
  return newBerryPatch({ tier: 1, maze: 'hedgerows', ...o }, order, seed);
}

const run = (s: BerryPatchState, sec: number, d: Dir | null = null) => {
  let out = s;
  for (let t = 0; t < sec - 1e-9 && !out.over; t += DT)
    out = tick(d === null ? out : steer(out, d), DT);
  return out;
};

const k = (s: BerryPatchState, x: number, y: number) => keyOf(s.maze, x, y);

/** The hiker standing on a tile. */
const standAt = (s: BerryPatchState, x: number, y: number): BerryPatchState => ({
  ...s,
  hiker: { x, y, dir: null, k: 0 },
});

/** One bear, out of the den and standing on a tile. */
function withBear(s: BerryPatchState, kind: BearKind, x: number, y: number): BerryPatchState {
  const b: Bear = {
    kind,
    x,
    y,
    dir: null,
    k: 0,
    leaveAt: -1,
    out: true,
    eatUntil: 0,
    eating: null,
    mode: 'wander',
  };
  return { ...s, kinds: [kind], bears: [b] };
}

describe('Berry Patch: the bears in play', () => {
  it('one of each by tier, in order: [1, 2, 3, 4, 4]', () => {
    expect(TIERS.map((tier) => bearsIn({ tier }).length)).toEqual([1, 2, 3, 4, 4]);
    expect(bearsIn({ tier: 5 })).toEqual(['big', 'cub', 'grizzly', 'black']);
    expect(bearsIn({ tier: 2 })).toEqual(['big', 'cub']);
  });

  it('the Bears setting reaches the game (a number, or text from a link), and one bear can play alone', () => {
    expect(
      newBerryPatch(optionsFrom({ tier: 1, bears: 3 }), ['a'], 1).bears.map((b) => b.kind),
    ).toEqual(['big', 'cub', 'grizzly']);
    expect(newBerryPatch(optionsFrom({ tier: 5, bears: '2' }), ['a'], 1).bears).toHaveLength(2);
    expect(newBerryPatch(optionsFrom({ tier: 5, bears: 'auto' }), ['a'], 1).bears).toHaveLength(4);
    expect(newBerryPatch(optionsFrom({ tier: 1, bear: 'black' }), ['a'], 1).kinds).toEqual([
      'black',
    ]);
    expect(optionsFrom({ tier: 2, maze: 'rings', setup: 'lure' })).toMatchObject({
      tier: 2,
      maze: 'rings',
      setup: 'lure',
    });
  });

  it('none leave the den for the first [3] s, then one at a time', () => {
    let s = game({ tier: 5 });
    s = run(s, BP.denSec - 0.1);
    expect(s.bears.every((b) => !b.out)).toBe(true);
    s = run(s, 0.5);
    expect(s.bears.filter((b) => b.out || b.dir !== null).map((b) => b.kind)).toEqual(['big']);
    expect(s.bears.map((b) => b.leaveAt)).toEqual(
      [0, 1, 2, 3].map((i) => BP.denSec + i * BP.denStagger),
    );
  });
});

describe('Berry Patch: each bear’s way', () => {
  it('the big bear comes straight for the hiker, and closes in', () => {
    let s = withBear(standAt(game(), 2, 5), 'big', 9, 5);
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'chase', to: k(s, 2, 5) });
    const gap = (x: BerryPatchState) =>
      Math.abs(x.bears[0]!.x - x.hiker.x) + Math.abs(x.bears[0]!.y - x.hiker.y);
    const before = gap(s);
    s = run(s, 0.8);
    expect(gap(s)).toBeLessThan(before);
  });

  it('the cub aims [4] tiles ahead of where the hiker is going', () => {
    let s = withBear(standAt(game(), 2, 5), 'cub', 9, 7);
    s = { ...s, facing: 1 };
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'cut', to: k(s, 2 + BP.cubAhead, 5) });
    s = { ...standAt(s, 11, 5), facing: 3 };
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'cut', to: k(s, 11 - BP.cubAhead, 5) });
    // Into a hedge: the nearest path tile to that spot.
    s = { ...standAt(s, 1, 9), facing: 0 };
    expect(bearGoal(s, s.bears[0]!).to).toBe(nearestPath(s.maze, 1, 9 - BP.cubAhead));
    // Once it's there, it comes for the hiker.
    s = { ...standAt(s, 2, 5), facing: 1 };
    s = withBear(s, 'cub', 2 + BP.cubAhead, 5);
    expect(bearGoal({ ...s, facing: 1 }, s.bears[0]!)).toEqual({ mode: 'cut', to: k(s, 2, 5) });
  });

  it('the grizzly guards his quarter and charges within [5] tiles', () => {
    const base = { ...game(), guard: 0 };
    // Far off, in his quarter: he wanders it.
    let s = withBear(standAt(base, 21, 11), 'grizzly', 3, 3);
    expect(quarterOf(s.maze, k(s, 3, 3))).toBe(0);
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'guard', to: -1 });
    // Out of it: he heads back.
    s = withBear(standAt(base, 1, 11), 'grizzly', 21, 9);
    expect(bearGoal(s, s.bears[0]!).mode).toBe('guard');
    expect(quarterOf(s.maze, bearGoal(s, s.bears[0]!).to)).toBe(0);
    // Within [5] tiles: he charges.
    s = withBear(standAt(base, 6, 5), 'grizzly', 3, 3);
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'charge', to: k(s, 6, 5) });
    s = withBear(standAt(base, 9, 3), 'grizzly', 3, 3);
    expect(bearGoal(s, s.bears[0]!).mode).toBe('guard');
    // Wandering, he stays in his quarter.
    s = withBear(standAt(base, 21, 11), 'grizzly', 3, 3);
    for (let i = 0; i < 600; i++) {
      s = tick(s, DT);
      const b = s.bears[0]!;
      expect(quarterOf(s.maze, k(s, b.x, b.y))).toBe(0);
    }
  });

  it('the black bear heads for the spare berries nearest the hiker', () => {
    let s = withBear(standAt(game(), 1, 9), 'black', 20, 5);
    // Only two berries left: one by the hiker, one by the bear; the hiker can spare them.
    s = { ...s, berries: new Set([k(s, 3, 9), k(s, 19, 5)]), picked: { a: 10 }, need: { a: 5 } };
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'berries', to: k(s, 3, 9) });
  });

  it('the black bear stops to eat every bunch it reaches, [1] s; the hiker’s goal stays', () => {
    let s = withBear(standAt(game(), 21, 11), 'black', 1, 5);
    const total = s.total;
    expect(goal(s, 'a')).toBe(Math.ceil(BP.tiers[1].need * total));
    s = { ...s, bears: [{ ...s.bears[0]!, dir: 1 }] };
    expect(s.berries.has(k(s, 2, 5))).toBe(true);
    s = run(s, 0.35);
    const b = s.bears[0]!;
    expect([b.x, b.y]).toEqual([2, 5]);
    expect(b.eating).toBe('berries');
    expect(s.berries.has(k(s, 2, 5))).toBe(false);
    expect(s.bearAte).toBe(1);
    expect(s.noms).toBe(1);
    expect(goal(s, 'a')).toBe(Math.ceil(BP.tiers[1].need * total));
    // It stays put while it eats...
    s = run(s, BP.blackEatSec - 0.3);
    expect([s.bears[0]!.x, s.bears[0]!.y, s.bears[0]!.dir]).toEqual([2, 5, null]);
    // ...then moves on.
    s = run(s, 0.5);
    expect(s.bears[0]!.eating === null || s.bearAte > 1).toBe(true);
  });

  it('every bear chases, then wanders: [8] s and [4] s', () => {
    let s = withBear(standAt(game(), 2, 5), 'big', 9, 5);
    expect(chasing(s)).toBe(true);
    s = { ...s, play: BP.chaseSec + 0.5 };
    expect(chasing(s)).toBe(false);
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'wander', to: -1 });
    s = { ...s, play: BP.chaseSec + BP.wanderSec + 0.5 };
    expect(chasing(s)).toBe(true);
  });
});

describe('Berry Patch: hiding in tall grass', () => {
  // Hedgerows has tall grass at (3, 3) and (4, 3).
  it('standing still in it for [0.5] s hides the hiker; moving or plain path doesn’t', () => {
    let s = standAt(game(), 3, 3);
    expect(s.maze.ground[k(s, 3, 3)]).toBe('grass');
    s = run(s, BP.grassSec - 0.1);
    expect(hidden(s)).toBe(false);
    s = run(s, 0.2);
    expect(hidden(s)).toBe(true);
    s = run(steer(s, 1), 0.05);
    expect(hidden(s)).toBe(false);
    let p = standAt(game(), 1, 5);
    p = run(p, BP.grassSec + 1);
    expect(hidden(p)).toBe(false);
  });

  it('bears that can’t see the hiker wander; the grizzly still guards', () => {
    let s = run(standAt({ ...game(), guard: 0 }, 3, 3), BP.grassSec + 0.1);
    expect(hidden(s)).toBe(true);
    for (const kind of ['big', 'cub', 'black'] as const) {
      const t = withBear(s, kind, 6, 5);
      expect(bearGoal(t, t.bears[0]!)).toEqual({ mode: 'wander', to: -1 });
    }
    s = withBear(s, 'grizzly', 3, 5);
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'guard', to: -1 });
  });
});

describe('Berry Patch: honey', () => {
  it('walk over a pot to carry it (one at a time); E drops it as a lure on the hiker’s tile', () => {
    // Hedgerows: honey at (1, 1); walk up into it from (1, 2).
    let s = standAt(game(), 1, 2);
    s = run(s, 0.3, 0);
    expect(s.carrying).toBe(k(s, 1, 1));
    expect(s.honey.has(k(s, 1, 1))).toBe(false);
    expect(s.honey.size).toBe(3);
    // Carrying one, another stays where it is.
    s = { ...standAt(s, 22, 1), want: null };
    s = run(s, 0.3, 1);
    expect(s.honey.has(k(s, 23, 1))).toBe(true);
    s = dropHoney(s);
    expect(s.carrying).toBe(-1);
    expect(s.lures).toEqual([{ tile: k(s, 23, 1), from: k(s, 1, 1), until: null }]);
    // Nothing to drop now.
    expect(dropHoney(s)).toBe(s);
  });

  it('bears within [6] tiles go to it, eat it [5] s and can be walked past; then it’s gone', () => {
    let s = withBear(standAt(game(), 1, 5), 'big', 9, 5);
    s = { ...s, lures: [{ tile: k(s, 5, 5), from: k(s, 1, 1), until: null }] };
    expect(bearGoal(s, s.bears[0]!)).toEqual({ mode: 'lure', to: k(s, 5, 5) });
    // Too far: no.
    const far = withBear(s, 'big', 9 + BP.lureTiles, 5);
    expect(lureNear(far, k(far, 15, 5))).toBeUndefined();
    s = run(s, 1.5);
    const b = s.bears[0]!;
    expect([b.x, b.y, b.eating]).toEqual([5, 5, 'lure']);
    expect(s.lures[0]!.until).toBeCloseTo(b.eatUntil);
    expect(b.eatUntil - s.play).toBeGreaterThan(BP.lureSec - 0.6);
    // The hiker walks right past it.
    s = { ...s, hiker: { x: 5, y: 5, dir: null, k: 0 } };
    s = tick(s, DT);
    expect(s.caught).toEqual([]);
    expect(s.over).toBe(false);
    s = run(standAt(s, 21, 11), BP.lureSec);
    expect(s.lures).toEqual([]);
    expect(s.bears[0]!.eating).toBe(null);
  });

  it('a caught hiker’s pot goes back where it was', () => {
    let s = game({}, ['a', 'b']);
    s = {
      ...s,
      carrying: k(s, 1, 1),
      honey: new Set([...s.honey].filter((h) => h !== k(s, 1, 1))),
    };
    s = withBear(s, 'big', s.hiker.x, s.hiker.y);
    s = tick(s, DT);
    expect(s.caught).toEqual(['a']);
    expect(s.carrying).toBe(-1);
    expect(s.honey.has(k(s, 1, 1))).toBe(true);
  });
});

describe('Berry Patch: passing', () => {
  it('walking picks berries into the basket', () => {
    let s: BerryPatchState = { ...game(), bears: [] };
    s = run(standAt(s, 1, 5), 1, 1);
    expect(s.picked.a).toBeGreaterThan(2);
    expect(s.picked.a).toBe(s.total - s.berries.size);
  });

  it('a caught hiker fails and the next starts at the start, the bears back in the den; all caught, all fail', () => {
    let s = game({}, ['a', 'b']);
    s = withBear(standAt(s, 1, 5), 'big', 1, 5);
    s = tick(s, DT);
    expect(s.caught).toEqual(['a']);
    expect([xOf(s.maze, s.maze.start), yOf(s.maze, s.maze.start)]).toEqual([s.hiker.x, s.hiker.y]);
    expect(s.bears.every((b) => !b.out)).toBe(true);
    s = run(s, 1.5);
    s = withBear(s, 'big', s.hiker.x, s.hiker.y);
    s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
  });

  it('a full basket passes that hiker; the others play their own go', () => {
    let s = game({}, ['a', 'b', 'c']);
    s = { ...s, caught: ['a'], turns: { ...s.turns, at: 1, done: { a: false } } };
    // b is one berry short; their next berry along row 5 fills the basket.
    s = { ...s, picked: { ...s.picked, b: goal(s, 'b') - 1 }, bears: [] };
    const next = [2, 3, 4, 5, 6].map((x) => k(s, x, 5));
    s = { ...s, owner: new Map([...s.owner, ...next.map((t) => [t, 'b'] as const)]) };
    s = run(standAt(s, 1, 5), 0.5, 1);
    expect(s.passed).toEqual(['b']);
    expect(s.over).toBe(false);
    expect(s.won).toBe(false);
    // c's go: everyone passes or fails on their own.
    s = { ...s, picked: { ...s.picked, c: goal(s, 'c') }, turns: { ...s.turns, handoff: 0 } };
    s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['b', 'c']);
  });
});

describe('Berry Patch: the testing tab’s ready-made scenes', () => {
  it('bears out (the black bear eating), hiding in grass, and a lure being eaten', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const out = newBerryPatch({ tier: 5, setup: 'out' }, ['a'], seed);
      expect(out.bears.every((b) => b.out)).toBe(true);
      expect(out.bears.find((b) => b.kind === 'black')!.eating).toBe('berries');
      // Four bears on four tiles, none on the hiker.
      const tiles = out.bears.map((b) => k(out, b.x, b.y));
      expect(new Set([...tiles, out.maze.start]).size, `seed ${seed}`).toBe(5);
    }
    for (let seed = 1; seed <= 40; seed++) {
      const hide = newBerryPatch({ tier: 3, setup: 'hiding' }, ['a'], seed);
      expect(hidden(hide), `seed ${seed}`).toBe(true);
      const lure = newBerryPatch({ tier: 5, setup: 'lure' }, ['a'], seed);
      expect(lure.lures).toHaveLength(1);
      expect(lure.honey.size).toBe(3);
      expect(
        lure.bears.every((b) => b.eating === 'lure' && k(lure, b.x, b.y) === lure.lures[0]!.tile),
      ).toBe(true);
      expect(k(lure, lure.hiker.x, lure.hiker.y)).not.toBe(lure.lures[0]!.tile);
      expect(tick(lure, DT).caught).toEqual([]);
    }
  });
});

/** The bot plays a game to its end. */
function botPlays(
  s0: BerryPatchState,
  onTick?: (before: BerryPatchState, after: BerryPatchState) => void,
) {
  let s = s0;
  for (let i = 0; i < 60 * 400 && !s.over; i++) {
    const a = berryPatchBot(s);
    if (a === 'drop') s = dropHoney(s);
    else if (a === 'stop') s = steer(s, null);
    else if (a !== null) s = steer(s, a);
    const before = s;
    s = tick(s, DT);
    onTick?.(before, s);
  }
  return s;
}

describe('Berry Patch: the demo bot', () => {
  it('each berry it picks counts for its hiker, and most hikers pass at Tier I', () => {
    let passed = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = botPlays(newBerryPatch({ tier: 1 }, ['a', 'b', 'c'], seed));
      expect(s.over).toBe(true);
      passed += s.passed.length;
      // Every berry gone counts for its hiker (or went to the black bear: none at Tier I).
      for (const id of s.turns.order) {
        const gone = [...s.owner].filter(([t, o]) => o === id && !s.berries.has(t)).length;
        expect(gone).toBe(s.picked[id]);
      }
    }
    expect(passed).toBeGreaterThanOrEqual(12);
  });
});

describe('53 §13 after the review: bears keep their whole step', () => {
  it('reaching a tile mid-tick, a bear carries the rest of the step into the next way', () => {
    // Big Bear on the long open row 5 of Hedgerows, heading right, almost at the next tile.
    const s0 = standAt(withBear(game(), 'big', 2, 5), 20, 5);
    const b0 = { ...s0.bears[0]!, dir: 1 as Dir, k: 0.95 };
    const s = { ...s0, bears: [b0], play: 99 };
    const per = BP.speed * BP.tiers[1].bearSpeed;
    const dt = 0.2 / per;
    const after = tick(s, dt).bears[0]!;
    expect(after.x).toBe(3);
    expect(after.dir).toBe(1);
    expect(after.k).toBeCloseTo(0.15, 5);
  });
});

describe('57 §4: each hiker’s own berries, one clock, tall grass', () => {
  it('the berries split evenly (±1) between hikers, the same for the same seed', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const order of [['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]) {
        const s = newBerryPatch({ tier: 3 }, order, seed);
        const counts = order.map((id) => [...s.owner.values()].filter((o) => o === id).length);
        expect(counts.reduce((a, b) => a + b, 0)).toBe(s.total);
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
        // Each goal is the tier's share of their own.
        order.forEach((id, i) =>
          expect(goal(s, id)).toBe(Math.ceil(BP.tiers[3].need * counts[i]! - 1e-9)),
        );
        expect([...newBerryPatch({ tier: 3 }, order, seed).owner]).toEqual([...s.owner]);
      }
    }
  });

  // Dec 9 (58 §22): anyone picks any berry; the old 57 §4.1 rule ("it stays") is gone.
  it('a hiker walking over another’s berry picks it, for its hiker', () => {
    let s: BerryPatchState = { ...game({}, ['a', 'b']), bears: [] };
    const row = [2, 3, 4, 5, 6].map((x) => k(s, x, 5));
    s = { ...s, owner: new Map([...s.owner, ...row.map((t) => [t, 'b'] as const)]) };
    s = run(standAt(s, 1, 5), 0.9, 1);
    expect(s.hiker.x).toBeGreaterThanOrEqual(5);
    for (const t of row.slice(0, 3)) expect(s.berries.has(t)).toBe(false);
    expect(s.picked.a).toBe(0);
    expect(s.picked.b).toBeGreaterThanOrEqual(3);
  });

  it('a hiker reaching their goal passes, and the next starts at the start with the bears in the den', () => {
    let s = withBear(game({ tier: 2 }, ['a', 'b']), 'big', 23, 11);
    s = { ...s, bears: s.bears.map((b) => ({ ...b, out: true })) };
    s = { ...s, picked: { ...s.picked, a: goal(s, 'a') - 1 } };
    s = { ...s, owner: new Map([...s.owner, [k(s, 2, 5), 'a']]) };
    s = run(standAt(s, 1, 5), 0.3, 1);
    expect(s.passed).toEqual(['a']);
    expect(rowOf(s, 'a')).toBe('passed');
    expect(rowOf(s, 'b')).toBe('now');
    expect(s.passedAt).toBeGreaterThan(0);
    expect([s.hiker.x, s.hiker.y]).toEqual([xOf(s.maze, s.maze.start), yOf(s.maze, s.maze.start)]);
    expect(s.bears.every((b) => !b.out && b.mode === 'den')).toBe(true);
    expect(s.turns.handoff).toBeGreaterThan(0);
    expect(s.over).toBe(false);
  });

  it('the black bear never eats a berry that would leave its hiker short of goal + [2] (1000 seeded runs)', () => {
    let eaten = 0;
    let finishedEaten = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const tier = TIERS[seed % 5]!;
      const order = ['a', 'b', 'c'].slice(0, 1 + (seed % 3));
      let s = newBerryPatch({ tier, only: 'black' }, order, seed);
      // Each hiker has picked some of their berries already; the first one's go may be over.
      const berries = new Set(s.berries);
      const picked: Record<string, number> = {};
      order.forEach((id, i) => {
        const share = ((seed * 7 + i * 3) % 10) / 10;
        const mine = [...berries].filter((t) => s.owner.get(t) === id);
        const n = Math.min(goal(s, id) - 1, Math.floor(mine.length * share));
        mine.slice(0, Math.max(0, n)).forEach((t) => berries.delete(t));
        picked[id] = Math.max(0, n);
      });
      const firstDone = order.length > 1 && seed % 2 === 0;
      s = {
        ...s,
        berries,
        picked,
        caught: firstDone ? ['a'] : [],
        turns: firstDone ? { ...s.turns, at: 1, done: { a: false } } : s.turns,
        // Out of the den at once.
        bears: s.bears.map((b) => ({ ...b, leaveAt: 0 })),
      };
      for (let i = 0; i < 30 * 8 && !s.over; i++) {
        const before = s;
        s = tick(s, 1 / 30);
        if (s.bearAte === before.bearAte) continue;
        eaten++;
        // The bear stands on the bunch it's eating.
        const b = s.bears[0]!;
        const tile = k(s, b.x, b.y);
        const id = s.owner.get(tile)!;
        expect(before.berries.has(tile)).toBe(true);
        if (id in before.turns.done) {
          finishedEaten++;
          continue;
        }
        const left = [...s.berries].filter((t) => s.owner.get(t) === id).length;
        expect(s.picked[id]! + left, `seed ${seed}`).toBeGreaterThanOrEqual(goal(s, id) + BP.spare);
      }
    }
    // It did eat: finished hikers' berries, and spare ones at the low tiers.
    expect(eaten).toBeGreaterThan(200);
    expect(finishedEaten).toBeGreaterThan(20);
  });

  it('a hidden hiker isn’t caught by a bear walking through their tile; stepping out with it there is', () => {
    // Hedgerows has tall grass at (3, 3) and (4, 3).
    let s = run(standAt(game(), 3, 3), BP.grassSec + 0.05);
    expect(hidden(s)).toBe(true);
    s = withBear(s, 'big', 5, 3);
    s = { ...s, bears: [{ ...s.bears[0]!, dir: 3 }] };
    let through = false;
    for (let i = 0; i < 60 && !s.over; i++) {
      s = tick(s, DT);
      const b = posOf(s.bears[0]!);
      if (Math.hypot(b.x - 3, b.y - 3) < BP.catchTiles) through = true;
    }
    expect(through).toBe(true);
    expect(s.caught).toEqual([]);
    // A bear on the tile when they step out catches them.
    s = withBear(s, 'big', 3, 3);
    s = { ...s, bears: [{ ...s.bears[0]!, eating: 'berries', eatUntil: s.play + 5 }] };
    s = run(steer(s, 2), 0.05);
    expect(s.caught).toEqual(['a']);
  });

  it('the clock runs out: the playing and waiting hikers fail, the passed ones pass', () => {
    let s: BerryPatchState = { ...game({}, ['a', 'b', 'c']), bears: [] };
    s = {
      ...s,
      passed: ['a'],
      turns: { ...s.turns, at: 1, done: { a: true } },
      clock: 0.5,
    };
    s = run(s, 1);
    expect(s.over).toBe(true);
    expect(timeUp(s)).toBe(true);
    expect(s.won).toBe(false);
    expect(['a', 'b', 'c'].map((id) => rowOf(s, id))).toEqual(['passed', 'outOfTime', 'outOfTime']);
    expect(result(s).safe).toEqual(['a']);
    expect(Object.keys(result(s).pays ?? {}).sort()).toEqual(['b', 'c']);
  });

  it('the clock runs only while someone plays, not in the hand-offs', () => {
    let s: BerryPatchState = { ...game({}, ['a', 'b']), bears: [] };
    s = { ...s, turns: { ...s.turns, handoff: 1 } };
    const start = s.clock;
    s = run(s, 0.5);
    expect(s.clock).toBe(start);
    s = run(s, 1);
    expect(s.clock).toBeCloseTo(start - 0.5, 1);
  });

  it('the clock is [45] × hikers at Tier I', () => {
    expect(BP.tiers[1].clockSec).toBe(45);
    for (const n of [1, 2, 3, 4]) {
      const order = ['a', 'b', 'c', 'd'].slice(0, n);
      expect(newBerryPatch({ tier: 1 }, order, 1).clock).toBe(45 * n);
      expect(clockFor(1, n)).toBe(45 * n);
    }
    expect(TIERS.map((t) => BP.tiers[t].clockSec)).toEqual([45, 45, 50, 50, 55]);
    expect(clockText(84)).toBe('1:24');
    expect(clockText(0.2)).toBe('0:01');
  });

  it('everyone passing picks the patch', () => {
    let s: BerryPatchState = { ...game({}, ['a', 'b']), bears: [] };
    s = { ...s, passed: ['a'], turns: { ...s.turns, at: 1, done: { a: true } } };
    s = { ...s, picked: { ...s.picked, b: goal(s, 'b') } };
    s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(s.won).toBe(true);
    expect(result(s).safe).toEqual(['a', 'b']);
  });
});

// ── 58 §22: any hiker picks any berry ───────────────────────────────────────

describe('58 §22 Berry Patch: any hiker picks any berry', () => {
  /** Row 5 of Hedgerows from x 2 on, given to `id`; the hiker playing at (1, 5); no bears. */
  const rowFor = (s: BerryPatchState, id: string, n = 5) => {
    const row = Array.from({ length: n }, (_, i) => k(s, 2 + i, 5));
    return {
      row,
      s: standAt(
        { ...s, bears: [], owner: new Map([...s.owner, ...row.map((t) => [t, id] as const)]) },
        1,
        5,
      ),
    };
  };

  it('a hiker picks another’s berry and it counts for its owner', () => {
    const { row, s: s0 } = rowFor(game({}, ['a', 'b']), 'b');
    const s = run(s0, 0.25, 1);
    expect(s.berries.has(row[0]!)).toBe(false);
    expect(pickedBy(s, 'b')).toBe(1);
    expect(pickedBy(s, 'a')).toBe(0);
  });

  it('a hiker whose goal is reached by someone else passes and never plays', () => {
    const base = game({}, ['a', 'b', 'c']);
    const { s: s0 } = rowFor({ ...base, picked: { ...base.picked, b: goal(base, 'b') - 1 } }, 'b');
    let s = run(s0, 0.25, 1);
    expect(s.passed).toEqual(['b']);
    expect(s.turns.done).toEqual({ b: true });
    expect(inPool(s, 'b')).toBe(false);
    expect(rowOf(s, 'b')).toBe('passed');
    // The PASSED! pop over their row.
    expect(s.filled).toEqual([{ id: 'b', at: s.filled[0]!.at }]);
    // a is still playing; b's leftovers went to the pool (a and c).
    expect(rowOf(s, 'a')).toBe('now');
    expect(s.passedAt).toBe(-9);
    expect(leftOf(s).b ?? 0).toBe(0);
    // a is caught: c is next, not b.
    s = withBear(s, 'big', s.hiker.x, s.hiker.y);
    s = tick(s, DT);
    expect(s.caught).toEqual(['a']);
    expect(current(s.turns)).toBe('c');
    expect(poolOf(s)).toEqual(['c']);
  });

  it('the playing hiker reaching their goal hands over to the next in the pool', () => {
    const base = game({}, ['a', 'b', 'c']);
    // b already passed (someone else picked theirs); a is one short.
    let s: BerryPatchState = {
      ...base,
      passed: ['b'],
      turns: { ...base.turns, done: { b: true } },
      picked: { ...base.picked, a: goal(base, 'a') - 1 },
    };
    s = rowFor(s, 'a').s;
    s = run(s, 0.25, 1);
    expect(s.passed).toEqual(['b', 'a']);
    expect(s.passedAt).toBeGreaterThan(0);
    expect(current(s.turns)).toBe('c');
    expect(s.turns.handoff).toBeGreaterThan(0);
    expect(s.over).toBe(false);
    // a's leftovers are all c's now.
    expect(leftOf(s).a ?? 0).toBe(0);
  });

  it('a catch fails the playing hiker and changes all their berries on the ground to hikers still in the pool', () => {
    let s = game({ tier: 3 }, ['a', 'b', 'c', 'd'], 5);
    // d already passed.
    s = { ...s, passed: ['d'], turns: { ...s.turns, done: { d: true } } };
    const mine = [...s.berries].filter((t) => s.owner.get(t) === 'a');
    expect(mine.length).toBeGreaterThan(4);
    const others = new Map([...s.owner].filter(([t]) => !mine.includes(t)));
    s = withBear(standAt(s, 1, 5), 'big', 1, 5);
    const at = s.time + DT;
    s = tick(s, DT);
    expect(s.caught).toEqual(['a']);
    expect(rowOf(s, 'a')).toBe('caught');
    expect(current(s.turns)).toBe('b');
    // Every one of a's is b's or c's now (not d's, who's out), at random: both get some.
    const now = mine.map((t) => s.owner.get(t));
    for (const o of now) expect(['b', 'c']).toContain(o);
    expect(new Set(now).size).toBe(2);
    // Nobody else's changed.
    for (const [t, o] of others) expect(s.owner.get(t)).toBe(o);
    // They blink from a's color: one recolor, from a, these tiles.
    expect(s.recolors).toHaveLength(1);
    expect(s.recolors[0]).toMatchObject({ from: 'a', tiles: [...mine].sort((x, y) => x - y) });
    expect(s.recolors[0]!.at).toBeCloseTo(at);
    expect(BP.recolor.blinkSec).toBe(0.6);
    // The same seed, the same changes.
    let again = game({ tier: 3 }, ['a', 'b', 'c', 'd'], 5);
    again = { ...again, passed: ['d'], turns: { ...again.turns, done: { d: true } } };
    again = tick(withBear(standAt(again, 1, 5), 'big', 1, 5), DT);
    expect([...again.owner]).toEqual([...s.owner]);
  });

  it('with no one left in the pool, nothing changes', () => {
    let s = game({}, ['a', 'b']);
    s = { ...s, passed: ['b'], turns: { ...s.turns, done: { b: true } } };
    const before = [...s.owner];
    s = tick(withBear(standAt(s, 1, 5), 'big', 1, 5), DT);
    expect(s.over).toBe(true);
    expect(s.caught).toEqual(['a']);
    expect([...s.owner]).toEqual(before);
    expect(s.recolors).toEqual([]);
  });

  it('a passed hiker can’t fail when the clock runs out; everyone still in the pool does', () => {
    const base = game({}, ['a', 'b', 'c']);
    const { s: s0 } = rowFor(
      { ...base, picked: { ...base.picked, c: goal(base, 'c') - 1 }, clock: 0.6 },
      'c',
    );
    // c passes from a's picking while a plays; then time runs out.
    const s = run(s0, 2, 1);
    expect(s.passed).toEqual(['c']);
    expect(timeUp(s)).toBe(true);
    expect(['a', 'b', 'c'].map((id) => rowOf(s, id))).toEqual(['outOfTime', 'outOfTime', 'passed']);
    expect(result(s).safe).toEqual(['c']);
    expect(Object.keys(result(s).pays ?? {}).sort()).toEqual(['a', 'b']);
  });

  it('the game ends when the pool is empty: the last waiting hiker filled by the one playing', () => {
    const base = game({}, ['a', 'b']);
    let s: BerryPatchState = {
      ...base,
      picked: { a: goal(base, 'a') - 1, b: goal(base, 'b') - 1 },
    };
    // Two berries along the row: b's, then a's.
    s = rowFor(s, 'b', 1).s;
    s = { ...s, owner: new Map([...s.owner, [k(s, 3, 5), 'a']]) };
    s = run(s, 0.6, 1);
    expect(s.passed).toEqual(['b', 'a']);
    expect(s.over).toBe(true);
    expect(s.won).toBe(true);
  });

  it('the black bear eats only spares, by the colors as they are now', () => {
    let s = game({ tier: 3, only: 'black' }, ['a', 'b'], 2);
    // Six berries left: three each. b needs all six.
    const tiles = [2, 3, 4, 6, 7, 8].map((x) => k(s, x, 5));
    s = {
      ...s,
      berries: new Set(tiles),
      owner: new Map(tiles.map((t, i) => [t, i < 3 ? 'a' : 'b'] as const)),
      need: { a: 3, b: 6 },
    };
    // Were a out with their berries still theirs, every one would be spare (a finished hiker's).
    const unchanged = { ...s, caught: ['a'], turns: { ...s.turns, at: 1, done: { a: false } } };
    expect(tiles.slice(0, 3).every((t) => isSpare(unchanged, t))).toBe(true);
    // a caught: their three are b's now, and b needs every one: none is spare.
    s = tick(withBear(standAt(s, 1, 10), 'big', 1, 10), DT);
    expect(s.caught).toEqual(['a']);
    expect(leftOf(s)).toEqual({ b: 6 });
    expect(tiles.some((t) => isSpare(s, t))).toBe(false);
  });

  it('the bot heads for the berries of the hiker closest to their goal, then any', () => {
    const base = game({}, ['a', 'b', 'c']);
    const s: BerryPatchState = {
      ...base,
      picked: { a: 0, b: goal(base, 'b') - 2, c: goal(base, 'c') - 4 },
    };
    expect(nearestToGoal(s)).toBe('b');
    // b passed: c next.
    expect(nearestToGoal({ ...s, turns: { ...s.turns, done: { b: true } } })).toBe('c');
    // A berry of b's to the right and one of a's (closer) to the left: it goes right.
    const tile = k(s, 3, 5);
    const near = k(s, 1, 4);
    const only = new Set([tile, near]);
    const owner = new Map([
      [tile, 'b'],
      [near, 'a'],
    ]);
    const bot = berryPatchBot({
      ...standAt(s, 1, 5),
      bears: [],
      berries: only,
      honey: new Set(),
      owner,
    });
    expect(bot).toBe(1);
    // None of b's or c's left: any berry.
    const anyOnly = new Set([near]);
    expect(
      berryPatchBot({ ...standAt(s, 1, 5), bears: [], berries: anyOnly, honey: new Set(), owner }),
    ).toBe(0);
  });
});
