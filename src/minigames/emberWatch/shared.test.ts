/** Ember Watch with everyone at once (docs/design/88-minigames-online.md, section 2): one bigger camp, everyone throwing. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { playing } from '../quick/turns';
import { packGame, unpackGame } from '../shared';
import { emberWatchSeatBot } from './bot';
import {
  bucketHiker,
  EMBER_WATCH_RULES as RULES,
  GROUND,
  newEmberWatch,
  result,
  tentsOf,
  watchers,
  watchWord,
  type Ember,
  type EmberWatchState,
} from './logic';

const EW = BALANCE.minigames.emberWatch;
const ONLINE = BALANCE.online.minigames.emberWatch;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const game = (seed = 4, seats: Record<string, number> = SEATS) =>
  newEmberWatch({ tier: 2, seats }, ORDER, seed);
const run = (s0: EmberWatchState, sec: number) => {
  let s = s0;
  for (let k = 0; k < sec / RULES.sec && !s.over; k++) s = RULES.step(s, RULES.sec);
  return s;
};
const ember = (x: number, y: number, vy = 0): Ember => ({
  id: 99,
  x,
  y,
  vx: 0,
  vy,
  kind: 'normal',
});

describe('Ember Watch together', () => {
  it('has a tent and more embers more for each player after the first', () => {
    const solo = newEmberWatch({ tier: 2 }, ORDER, 4);
    expect(tentsOf(solo)).toBe(EW.tents);
    const two = game(4, { ana: 0, bo: 0, cy: 1, di: 1 });
    expect(
      [two, game(4), game(4, { ana: 0, bo: 1, cy: 2, di: 3 })].map((s) => tentsOf(s).length),
    ).toEqual([4, 5, 6]);
    expect(two.standing).toHaveLength(4);
    expect(two.queue).toHaveLength(Math.round(EW.tiers[2].embers * (1 + ONLINE.moreEmbers)));
    // No two tents touch, and an ember always falls on one tent.
    const tents = tentsOf(game(4, { ana: 0, bo: 1, cy: 2, di: 3 }));
    for (let k = 1; k < tents.length; k++) expect(tents[k]! - tents[k - 1]!).toBeGreaterThan(32);
  });

  it('a wave has a hiker from each player who has one left, and everyone still throws', () => {
    let s = game();
    expect(watchers(s)).toEqual(['ana', 'cy', 'di']);
    expect(ORDER.map((id) => watchWord(s, id))).toEqual(['NOW', 'WAITING', 'NOW', 'NOW']);
    s = run({ ...s, queue: [] }, 3);
    while (!playing(s.turns)) s = RULES.step(s, RULES.sec);
    expect(watchers(s)).toEqual(['bo']);
    expect(ORDER.map((id) => watchWord(s, id))).toEqual(['DONE', 'NOW', 'DONE', 'DONE']);
    expect(bucketHiker(s, 1)).toBe('cy');
    expect(RULES.act(s, { x: 100, y: 100 }, 1).splashes).toHaveLength(1);
    expect(s.queue).toHaveLength(Math.round(EW.tiers[2].embers * (1 + 2 * ONLINE.moreEmbers)));
  });

  it('they pass or fail together on the tents', () => {
    // One tent may burn at Tier II.
    const burn = (n: number) => {
      const s = game();
      const embers = tentsOf(s)
        .slice(0, n)
        .map((x) => ember(x, GROUND - 6, 60));
      return run({ ...s, queue: [], embers }, 1).passed;
    };
    expect(burn(1)).toEqual({ ana: true, cy: true, di: true });
    expect(burn(2)).toEqual({ ana: false, cy: false, di: false });
  });

  it('each player waits only for their own last throw', () => {
    const s = RULES.act(run(game(), 0.1), { x: 100, y: 100 }, 0);
    expect(RULES.act(s, { x: 120, y: 100 }, 0)).toBe(s);
    const both = RULES.act(s, { x: 200, y: 100 }, 1);
    expect(both.splashes.map((p) => p.seat)).toEqual([0, 1]);
    // Someone with no hikers in it only watches.
    expect(RULES.act(s, { x: 200, y: 100 }, 3)).toBe(s);
  });

  it('a throw lands where and when its player threw it, however late the word comes', () => {
    const start = { ...game(), queue: [9], embers: [ember(100, 100)] };
    const t = sharedTable(start, RULES, [0, 12, 20]);
    t.run(30);
    t.act(2, { x: 100, y: 100 });
    // (There and on to the others: 32 steps.)
    t.run(34);
    const at = t.sims[2]!.now().splashes[0]!.at;
    for (const s of t.sims) expect(s.now().splashes[0]!.at).toBe(at);
    t.run(30);
    for (const s of t.sims) expect(s.now().embers).toEqual([]);
  });

  it('plays to the end the same on every device', () => {
    const ends = playShared(game(9), RULES, (s, seat, _, rng) => emberWatchSeatBot(s, seat, rng), {
      sec: 80,
    });
    expect(ends[0]!.over).toBe(true);
    for (const e of ends) expect(packGame(e)).toBe(packGame(ends[0]));
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    const r = result(ends[0]!);
    expect([...r.safe, ...r.hit.map((h) => h.hikerId)].sort()).toEqual(ORDER);
  });
});
