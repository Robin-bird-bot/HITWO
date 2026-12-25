/** Berry Patch with everyone in one patch (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { bearGoal } from './bears';
import { berrySeatBot } from './bot';
import {
  BERRY_PATCH_RULES as RULES,
  clockFor,
  goal,
  newBerryPatch,
  pickedBy,
  result,
  rowOf,
  tick,
  type Bear,
  type BerryPatchState,
} from './logic';
import { distances, keyOf, xOf, yOf } from './mazes';
import { liveOf, plainOf, viewOf, type Picker } from './pickers';

const BP = BALANCE.minigames.berryPatch;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 2, di: 1 };
const game = (tier: 1 | 3 | 4 = 1, seed = 6) =>
  newBerryPatch({ tier, seats: SEATS, maze: 'meadow' }, ORDER, seed);
const run = (s0: BerryPatchState, sec: number) => {
  let s = s0;
  for (let k = 0; k < Math.ceil(sec / RULES.sec); k++) s = tick(s, RULES.sec);
  return s;
};
const put = (s: BerryPatchState, seat: number, more: Partial<Picker>): BerryPatchState => ({
  ...s,
  pickers: { ...s.pickers, [seat]: { ...s.pickers![seat]!, ...more } },
});
const tileOf = (s: BerryPatchState, seat: number) => {
  const h = viewOf(s, seat).hiker;
  return keyOf(s.maze, h.x, h.y);
};
const on = (s: BerryPatchState, k: number) => ({
  hiker: { x: xOf(s.maze, k), y: yOf(s.maze, k), dir: null, k: 0 },
});
/** A bear out of the den on a tile. */
const bearOn = (s: BerryPatchState, k: number): Bear => ({
  ...s.bears[0]!,
  ...on(s, k).hiker,
  out: true,
  leaveAt: -1,
});
/** The path tile this many steps from another. */
const away = (s: BerryPatchState, from: number, steps: number) =>
  distances(s.maze, from).indexOf(steps);

describe('Berry Patch together', () => {
  it('a hiker out for each player, side by side; a player’s hikers count together', () => {
    const s = game();
    expect(ORDER.map((id) => rowOf(s, id))).toEqual(['now', 'now', 'now', 'waiting']);
    expect(new Set([0, 1, 2].map((seat) => tileOf(s, seat))).size).toBe(3);
    expect(new Set(s.owner.values())).toEqual(new Set(['ana', 'bo', 'cy']));
    expect(goal(s, 'di')).toBe(goal(s, 'bo'));
    // Nobody stands on a berry that can't be picked.
    for (const seat of [0, 1, 2]) expect(s.berries.has(tileOf(s, seat))).toBe(false);
    // The clock the pop-up says.
    expect(s.clock).toBe(clockFor(1, 4));
    expect(newBerryPatch({ tier: 1 }, ORDER, 6).pickers).toBeUndefined();
  });

  it('each player walks their own hiker, the same on every device', () => {
    const t = sharedTable(plainOf(game()), RULES, [0, 3, 6]);
    t.act(0, 3);
    t.act(1, 1);
    t.run(60);
    const all = t.sims.map((sim) => sim.now());
    expect(all[1]).toEqual(all[0]);
    expect(all[2]).toEqual(all[0]);
    const s0 = game();
    const s = liveOf(all[0]!);
    expect(viewOf(s, 0).hiker.x).toBeLessThan(viewOf(s0, 0).hiker.x);
    expect(viewOf(s, 1).hiker.x).toBeGreaterThan(viewOf(s0, 1).hiker.x);
    expect(viewOf(s, 2).hiker).toEqual(viewOf(s0, 2).hiker);
    // Someone with no hiker in it only looks on.
    const plain = plainOf(s0);
    expect(RULES.act(plain, 1, 3)).toBe(plain);
  });

  it('any player’s picking counts for the berry’s color', () => {
    const s0 = game();
    const cys = [...s0.berries].find((k) => s0.owner.get(k) === 'cy')!;
    const from = away(s0, cys, 1);
    const way = [0, 1, 2, 3].find(
      (d) =>
        xOf(s0.maze, from) + [0, 1, 0, -1][d]! === xOf(s0.maze, cys) &&
        yOf(s0.maze, from) + [-1, 0, 1, 0][d]! === yOf(s0.maze, cys),
    ) as 0 | 1 | 2 | 3;
    const s = run(put(s0, 0, { ...on(s0, from), want: way }), 0.25);
    expect(pickedBy(s, 'cy')).toBe(pickedBy(s0, 'cy') + 1);
    expect(pickedBy(s, 'ana')).toBe(pickedBy(s0, 'ana'));
  });

  it('a bear goes for the nearest hiker it can see', () => {
    const s0 = { ...game(), play: 5 };
    const near = away(s0, s0.maze.start, 4);
    const far = away(s0, s0.maze.start, 12);
    const grass = s0.maze.ground.indexOf('grass');
    let s = put(put(put(s0, 0, on(s0, far)), 1, on(s0, near)), 2, on(s0, far));
    const bear = bearOn(s, s.maze.start);
    expect(bearGoal(s, bear)).toEqual({ mode: 'chase', to: near });
    // One hiding isn't seen; one whose go has just begun is left alone.
    const by = bearOn(s, grass);
    s = put(s, 1, { ...on(s, grass), still: BP.grassSec });
    expect(bearGoal(s, by)).toEqual({ mode: 'chase', to: far });
    s = put(put(s, 0, { goStart: 4 }), 2, { goStart: 4 });
    expect(bearGoal(s, by).mode).toBe('wander');
  });

  it('a catch is that player’s: their next hiker starts while the others go on', () => {
    const s0 = { ...game(), play: 5, lures: [] };
    const k = away(s0, s0.maze.start, 9);
    const s1 = tick({ ...put(s0, 1, on(s0, k)), bears: [bearOn(s0, k)] }, RULES.sec);
    expect(ORDER.map((id) => rowOf(s1, id))).toEqual(['now', 'caught', 'now', 'now']);
    expect(viewOf(s1, 1).turns.handoff).toBeGreaterThan(0);
    expect(tileOf(s1, 1)).toBe(s1.maze.start);
    // The bear stays out, and the clock goes on.
    expect(s1.bears[0]!.out).toBe(true);
    const s2 = run(s1, 0.3);
    expect(s2.clock).toBeLessThan(s1.clock);
    // A bear can't have Di for the first [3] s of the go; then it can.
    const sat = (s: BerryPatchState) => ({ ...s, bears: [bearOn(s, s.maze.start)] });
    const handoff = BALANCE.minigames.quick.handoffSec;
    const early = run(s1, handoff + BP.denSec - 0.2);
    expect(rowOf(tick(sat(early), RULES.sec), 'di')).toBe('now');
    const late = run(put(early, 1, { goStart: 0 }), 0.01);
    expect(rowOf(tick(sat(late), RULES.sec), 'di')).toBe('caught');
  });

  it('a player’s goal passes all their hikers, and the others play on to the end', () => {
    let s = game();
    s = tick({ ...s, picked: { ...s.picked, bo: goal(s, 'bo') } }, RULES.sec);
    expect(s.passed.sort()).toEqual(['bo', 'di']);
    expect(s.over).toBe(false);
    expect(viewOf(s, 1).turns.at).toBe(ORDER.length);
    // Their berries left on the ground go to the others.
    expect([...s.berries].some((k) => s.owner.get(k) === 'bo')).toBe(false);
    s = tick({ ...s, picked: { ...s.picked, ana: goal(s, 'ana') } }, RULES.sec);
    s = tick({ ...s, clock: 0.001 }, RULES.sec);
    expect(s.over).toBe(true);
    expect(result(s).safe.sort()).toEqual(['ana', 'bo', 'di']);
    expect(rowOf(s, 'cy')).toBe('outOfTime');
  });

  it('a pot is one player’s to carry and drop', () => {
    const s0 = put(game(), 0, { carrying: 30 });
    const s = plainOf(s0);
    expect(RULES.act(s, 'drop', 1)).toBe(s);
    const dropped = liveOf(RULES.act(s, 'drop', 0));
    expect(dropped.lures.map((l) => l.tile)).toEqual([tileOf(s0, 0)]);
    expect(viewOf(dropped, 0).carrying).toBe(-1);
  });

  it('bots play it out on three devices, the same everywhere, and it can be sent', () => {
    for (const tier of [1, 4] as const) {
      const start = plainOf(game(tier));
      expect(unpackGame(packGame(start))).toEqual(start);
      const ends = playShared(start, RULES, (s, seat) => berrySeatBot(liveOf(s), seat), {
        sec: 150,
        seed: tier,
      });
      const end = liveOf(ends[0]!);
      expect(end.over).toBe(true);
      expect(ORDER.every((id) => id in end.turns.done)).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
