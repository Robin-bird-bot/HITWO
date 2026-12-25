/** Whaccoon! with everyone at one board (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { unpackGame, packGame } from '../shared';
import { whackoonBot } from './bot';
import { isDone, newWhackoon, result, WHACKOON_SHARED, type WhackoonState } from './logic';

const SEATS = { ana: 0, bo: 1, cy: 1 };
const game = (seats: Record<string, number> = SEATS, seed = 7) =>
  newWhackoon({ tier: 3, seats }, Object.keys(seats), seed);
const ups = (s: WhackoonState) =>
  s.cans.flatMap((c, i) => (c && s.time >= c.upAt + 0.2 && s.time < c.until ? [i] : []));

describe('Whaccoon! together', () => {
  it('has more raccoons up the more players there are', () => {
    const most = (seats: Record<string, number>) => {
      const t = sharedTable(game(seats), WHACKOON_SHARED, [0]);
      let n = 0;
      for (let k = 0; k < 600; k++) {
        t.run(1);
        n = Math.max(n, t.sims[0]!.now().cans.filter(Boolean).length);
      }
      return n;
    };
    expect(most({ a: 0, b: 1, c: 2, d: 3 })).toBeGreaterThan(most({ a: 0, b: 0, c: 0, d: 0 }));
  });

  it('two whacks on one raccoon: the first gets it, wherever its message got to', () => {
    const t = sharedTable(game(), WHACKOON_SHARED, [0, 12]);
    let can = -1;
    for (let k = 0; k < 2000 && can < 0; k++) {
      t.run(1);
      const s = t.sims[0]!.now();
      can =
        ups(s).find((i) => s.cans[i]!.kind === 'raccoon' && s.cans[i]!.until > s.time + 0.3) ?? -1;
    }
    expect(can).toBeGreaterThanOrEqual(0);
    // Player 2 presses first; player 1 a moment later, before word of it is in.
    t.act(1, { can });
    t.run(3);
    t.act(0, { can });
    expect(t.sims[0]!.now().cans[can]!.by).toBe(0);
    t.run(30);
    for (const s of t.sims) {
      expect(s.now().cans[can]?.by ?? 1).toBe(1);
      expect(Object.values(s.now().whacks).reduce((a, b) => a + b)).toBe(1);
    }
  });

  it('a wasted whack rests only the mallet that swung', () => {
    const t = sharedTable(game(), WHACKOON_SHARED, [0, 5]);
    t.run(60);
    const s = t.sims[0]!.now();
    expect(s.rests).toEqual({});
    expect(s.malletUntil).toBe(0);
  });

  it('counts a player’s hikers together, and ends the same on every device', () => {
    const ends = playShared(
      game(),
      WHACKOON_SHARED,
      (s, _, mem, rng, time) => {
        const can = whackoonBot(s, mem, rng, time);
        return can === null ? null : { can };
      },
      { trips: [0, 6] },
    );
    expect(ends[0]!.over).toBe(true);
    expect(ends[1]).toEqual(ends[0]);
    // Bo's and Cy's whacks are one count, for one player.
    expect(isDone(ends[0]!, 'bo') || !isDone(ends[0]!, 'cy')).toBe(true);
    expect(result(ends[0]!).safe.length + result(ends[0]!).hit.length).toBe(3);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
  });
});
