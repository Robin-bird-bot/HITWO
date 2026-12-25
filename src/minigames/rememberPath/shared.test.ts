/** Remember the Path with everyone at one path (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable, type SharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { rememberPathBot } from './bot';
import {
  canWalk,
  currentHiker,
  isNext,
  newRememberPath,
  rangerRoute,
  REMEMBER_PATH_RULES as RULES,
  REST_SEC,
  result,
  sameTile,
  type RememberPathState,
  type Tile,
} from './logic';

const R = BALANCE.minigames.rememberPath;
const SEATS = { ana: 0, bo: 1, abe: 0 };
const game = (seed = 5, tier: Tier = 1, slow = 1) =>
  newRememberPath(tier, ['ana', 'bo', 'abe'], seed, 0, 0, 0, { seats: SEATS, slow });
const steps = (sec: number) => Math.ceil(sec / RULES.sec);
const wrongTile = (s: RememberPathState): Tile => {
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; c++)
      if (isNext(s, { c, r }) && !sameTile({ c, r }, s.path[s.pos + 1]!)) return { c, r };
  throw new Error('nowhere wrong');
};
const toRepeat = (t: SharedTable<RememberPathState, Tile>) => {
  for (let k = 0; k < 3000 && !t.sims.every((s) => s.now().phase === 'repeat'); k++) t.run(1);
};

describe('Remember the Path together', () => {
  it('the ranger walks on the one clock, as long as he does on one device', () => {
    const t = sharedTable(game(), RULES, [0, 5]);
    const s = t.sims[0]!.now();
    const route = rangerRoute(s.path, s.cols, s.rows).length;
    // A step for each place on his route, one to be gone, and one to go.
    const sec = ((route + 2) * R.tiers[1].stepMs) / 1000;
    t.run(steps(sec) - 5);
    for (const sim of t.sims) expect(sim.now().phase).toBe('watch');
    expect(t.sims[1]!.now().live!.walk).toBe(t.sims[0]!.now().live!.walk);
    t.run(route + 15);
    for (const sim of t.sims) expect(sim.now().phase).toBe('repeat');
    expect(game(5, 1, 2).live!.stepSec).toBeCloseTo(2 * s.live!.stepSec);
  });

  it('only the walking hiker’s player can step, and the others see the line grow', () => {
    const t = sharedTable(game(), RULES, [0, 3]);
    // Not while the ranger walks.
    expect(RULES.act(t.sims[0]!.now(), t.sims[0]!.now().path[0]!, 0)).toBe(t.sims[0]!.now());
    toRepeat(t);
    const s = t.sims[0]!.now();
    expect(currentHiker(s)).toBe('ana');
    expect(canWalk(s, 0)).toBe(true);
    for (const seat of [1, 2]) expect(RULES.act(s, s.path[0]!, seat)).toBe(s);
    t.act(0, s.path[0]!);
    t.act(0, s.path[1]!);
    t.run(6);
    expect(t.sims[1]!.now().pos).toBe(1);
  });

  it('a wrong step flashes for everyone, the last one ends the turn, and the next player’s hiker is up', () => {
    const t = sharedTable(game(5, 3), RULES, [0, 3]);
    toRepeat(t);
    const s = t.sims[0]!.now();
    const wrong = wrongTile(s);
    t.act(0, wrong);
    t.run(6);
    const seen = t.sims[1]!.now();
    expect(seen.live!.wrong).toEqual({ tile: wrong, n: 1 });
    expect(seen.live!.flash).toBeGreaterThan(0);
    expect(seen.results).toEqual({ ana: 'failed' });
    // Nothing more while it shows.
    expect(RULES.act(seen, s.path[0]!, 0)).toBe(seen);
    t.run(steps(REST_SEC));
    for (const sim of t.sims) {
      expect(currentHiker(sim.now())).toBe('bo');
      expect(sim.now().phase).toBe('watch');
      expect(sim.now().live).toMatchObject({ rest: 0, wrong: null });
    }
    toRepeat(t);
    expect(canWalk(t.sims[1]!.now(), 1)).toBe(true);
    expect(canWalk(t.sims[1]!.now(), 0)).toBe(false);
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const [tier, seed] of [
      [1, 1],
      [2, 2],
      [3, 3],
    ] as const) {
      const start = newRememberPath(tier, ['ana', 'bo', 'cy'], seed, 0, 1, 0, {
        seats: { ana: 0, bo: 1, cy: 2 },
        slow: 1,
      });
      const ends = playShared(start, RULES, rememberPathBot, { sec: 120, seed });
      expect(ends[0]!.phase).toBe('over');
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(Object.keys(ends[0]!.results).sort()).toEqual(['ana', 'bo', 'cy']);
      expect(result(ends[0]!).safe.length + result(ends[0]!).hit.length).toBe(3);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });

  it('one device: no clock of its own', () => {
    expect(newRememberPath(1, ['ana'], 5).live).toBeUndefined();
  });
});
