/** The Trailhead's rules (87-online-co-op.md, section 2.3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import {
  ARCH,
  BENCH,
  BOARD,
  FIRE,
  GOALS,
  HOST_START,
  KITCHEN,
  LAKE,
  PITCH_MIDDLE,
  SPOT_BY_ID,
  SPOTS,
  STUMPS,
  TENTS,
  TREES,
  WALK_IN,
} from '../content/trailheadMap';
import {
  archCount,
  archWait,
  atTentDoor,
  blocked,
  castLine,
  doingText,
  findsBack,
  followersAt,
  goalOf,
  kickFrom,
  layPath,
  lineAt,
  nearest,
  newCone,
  newFinds,
  offStump,
  readDoing,
  roastOf,
  rollCone,
  rollFind,
  seatOn,
  skipCount,
  takeFind,
  underArch,
  walk,
  wayTo,
  whoChanged,
  type Cone,
  type Path,
  type Point,
} from './trailhead';

const T = BALANCE.online.trailhead;
const stops = (x: number, y: number) => blocked(x, y, T.radius, 4);

/** Every place a walker can reach from the way in, on a 2 px grid. */
function reachable(tents = 4): Set<string> {
  const seen = new Set<string>();
  const next: [number, number][] = [[WALK_IN.from.x, WALK_IN.from.y]];
  while (next.length) {
    const [x, y] = next.pop()!;
    const key = `${x},${y}`;
    if (seen.has(key) || blocked(x, y, T.radius, tents)) continue;
    seen.add(key);
    next.push([x + 2, y], [x - 2, y], [x, y + 2], [x, y - 2]);
  }
  return seen;
}

describe('the clearing', () => {
  it('trees, tents, the board, the fire, the stumps, the tables, the lake and the edges stop you', () => {
    const [tx, ty] = TREES[10]!;
    expect(stops(tx, ty)).toBe(true);
    expect(stops(TENTS[0]!.x, TENTS[0]!.y - 6)).toBe(true);
    expect(stops(BOARD.x, BOARD.y + 5)).toBe(true);
    expect(stops(FIRE.x, FIRE.y)).toBe(true);
    for (const [x, y] of STUMPS) expect(stops(x, y)).toBe(true);
    expect(stops(KITCHEN.x, KITCHEN.y)).toBe(true);
    expect(stops(BENCH.x, BENCH.y)).toBe(true);
    expect(stops(LAKE.x, LAKE.y)).toBe(true);
    expect(stops(-3, 100)).toBe(true);
    expect(stops(HOST_START.x, HOST_START.y)).toBe(false);
  });

  it('a tent stops you only once its player is here', () => {
    const t = TENTS[3]!;
    expect(blocked(t.x, t.y - 6, T.radius, 3)).toBe(false);
    expect(blocked(t.x, t.y - 6, T.radius, 4)).toBe(true);
  });

  it('the dock is over the lake', () => {
    expect(stops(212, 180)).toBe(false);
    expect(stops(236, 190)).toBe(true);
  });

  it('everything can be walked to from the way in', () => {
    const can = reachable();
    const within = (is: (p: Point) => boolean) =>
      [...can].some((key) => {
        const [x, y] = key.split(',').map(Number) as [number, number];
        return is({ x, y });
      });
    const at = (what: string, more = '') =>
      within((p) => {
        const n = nearest(p, 0, 4, null, []);
        return !!n && n.at === what && (!more || Object.values(n).includes(more));
      });
    for (const what of ['tent', 'board', 'stump', 'fire', 'dock', 'kitchen', 'bench']) {
      expect(at(what), what).toBe(true);
    }
    for (const s of SPOTS) expect(at('spot', s.id), s.id).toBe(true);
    for (let i = 0; i < 6; i++) {
      expect(
        within((p) => {
          const n = nearest(p, 0, 4, null, []);
          return n?.at === 'stump' && n.stump === i;
        }),
      ).toBe(true);
    }
    expect(within(underArch)).toBe(true);
  });

  it('a bot’s place at each spot is open, and near it', () => {
    for (const s of SPOTS) {
      const [x, y] = s.at;
      expect(stops(x, y), s.id).toBe(false);
      expect(nearest({ x, y }, 0, 4, null, [])).toEqual({ at: 'spot', spot: s.id });
    }
  });

  it('a tapped walk goes around what’s in the way, to as near as anyone can stand', () => {
    const go = (from: Point, to: Point) => {
      let p: Point = from;
      for (const q of wayTo(from, to, 4)) {
        for (let k = 0; k < 600 && Math.hypot(q.x - p.x, q.y - p.y) > 1.2; k++) {
          p = walk(p, q.x - p.x, q.y - p.y, 1 / 60, 4);
        }
      }
      return p;
    };
    // Across the fire.
    const over = go({ x: 160, y: 200 }, { x: 160, y: 70 });
    expect(Math.hypot(over.x - 160, over.y - 70)).toBeLessThan(2);
    // Into the lake: its shore. To the board: in front of it, or beside it.
    expect(go({ x: 160, y: 200 }, { x: LAKE.x, y: LAKE.y }).x).toBeGreaterThan(190);
    expect(wayTo({ x: 160, y: 200 }, { x: 160, y: 200 }, 4)).toEqual([]);
  });

  it('a tent going up over a hiker, or the pinecone, doesn’t trap them', () => {
    const t = TENTS[3]!;
    const inside = { x: t.x, y: t.y - 6 };
    expect(walk(inside, 0, 1, 0.1, 4).y).toBeGreaterThan(inside.y);
    expect(rollCone({ ...inside, vx: 0, vy: 40 }, 0.1, 4).y).toBeGreaterThan(inside.y);
  });

  it('you walk [62] px a second, and slide along what stops you', () => {
    const p = walk(HOST_START, 0, -1, 0.5, 4);
    expect(p.y).toBeCloseTo(HOST_START.y - T.speed / 2);
    // Up against the board from below: only sideways.
    const from = { x: BOARD.x, y: BOARD.y + 15 };
    const slid = walk(from, 1, -1, 0.05, 4);
    expect(slid.y).toBe(from.y);
    expect(slid.x).toBeGreaterThan(from.x);
  });
});

describe('what E does', () => {
  it('your own tent opens; another player’s only says whose it is', () => {
    expect(nearest(atTentDoor(0), 0, 2, null, [])).toEqual({ at: 'tent' });
    expect(nearest(atTentDoor(1), 0, 2, null, [])).toEqual({ at: 'theirTent', seat: 1 });
    // Nobody's there yet.
    expect(nearest(atTentDoor(2), 0, 2, null, [])).toBeNull();
  });

  it('one player a stump, and walking stands you up beside it', () => {
    const [x, y] = STUMPS[1]!;
    const p = { x: x + 7, y: y + 4 };
    expect(nearest(p, 0, 2, null, [])).toEqual({ at: 'stump', stump: 1 });
    expect(nearest(p, 0, 2, null, [1])).not.toEqual({ at: 'stump', stump: 1 });
    expect(nearest(seatOn(1), 0, 2, 1, [])).toEqual({ at: 'fire' });
    for (let i = 0; i < STUMPS.length; i++) {
      const off = offStump(i);
      expect(stops(off.x, off.y), `stump ${i}`).toBe(false);
    }
    expect(seatOn(3).face).toBe(1);
    expect(seatOn(0).face).toBe(-1);
  });

  it('the marshmallow: gooey, golden, toasty, burnt', () => {
    expect([0.5, 1.9, 2, 4.4, 4.5, 6.4, 6.5, 20].map(roastOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('a stone skips 1 to 7 times, low counts most often', () => {
    expect(skipCount(() => 0)).toBe(1);
    expect(skipCount(() => 0.999999)).toBe(T.skips);
    let seed = 0;
    const steady = () => (seed = (seed + 0.618034) % 1);
    const all = Array.from({ length: 400 }, () => skipCount(steady));
    expect(all.filter((n) => n <= 3).length).toBeGreaterThan(all.filter((n) => n > 3).length);
  });
});

describe('the pinecone', () => {
  const roll = (c: Cone, sec: number) => {
    let at = c;
    for (let t = 0; t < sec; t += 1 / 60) at = rollCone(at, 1 / 60, 4);
    return at;
  };

  it('a kick sends it about [25] px, away from the kicker', () => {
    const cone = newCone();
    const kick = kickFrom(cone, { x: cone.x - 5, y: cone.y });
    expect(kick).toEqual({ vx: T.kick, vy: 0 });
    const end = roll({ ...cone, ...kick! }, 5);
    expect(end.x - cone.x).toBeGreaterThan(20);
    expect(end.x - cone.x).toBeLessThan(28);
    expect(kickFrom(cone, { x: cone.x - 12, y: cone.y })).toBeNull();
  });

  it('a follower’s touch is a little softer', () => {
    const cone = newCone();
    expect(kickFrom(cone, { x: cone.x, y: cone.y + 5 }, true)!.vy).toBeCloseTo(
      -T.kick * T.followerKick,
    );
    expect(kickFrom(cone, { x: cone.x, y: cone.y + 6.5 }, true)).toBeNull();
  });

  it('bounces off what’s in the way', () => {
    const c = roll({ x: 40, y: GOALS[0]!.y, vx: -T.kick, vy: 0 }, 0.4);
    expect(c.vx).toBeGreaterThan(0);
  });

  it('scores between a pair of stumps, rolling in', () => {
    const [left, right] = GOALS as [(typeof GOALS)[0], (typeof GOALS)[0]];
    const y = PITCH_MIDDLE.y;
    expect(goalOf({ x: left.x, y, vx: -30, vy: 0 })).toBe(0);
    expect(goalOf({ x: right.x, y, vx: 30, vy: 0 })).toBe(1);
    // Rolling back out, or past the stump, isn't one.
    expect(goalOf({ x: left.x, y, vx: 30, vy: 0 })).toBeNull();
    expect(goalOf({ x: left.x, y: left.y - 6, vx: -30, vy: 0 })).toBeNull();
  });
});

describe('the spots', () => {
  it('have [3] finds each, and one comes back every [6] s', () => {
    let finds = newFinds();
    for (const now of [10, 11, 12]) finds = takeFind(finds, 'rock', now)!;
    expect(finds.rock.left).toBe(0);
    expect(takeFind(finds, 'rock', 13)).toBeNull();
    expect(finds.bush.left).toBe(3);
    expect(findsBack(finds, 15.9)).toBe(finds);
    finds = findsBack(finds, 16);
    expect(finds.rock.left).toBe(1);
    expect(findsBack(finds, 21.9).rock.left).toBe(1);
    expect(findsBack(findsBack(finds, 22), 28).rock.left).toBe(3);
  });

  it('give their node’s resources by weight, 1 or now and then 2', () => {
    const nums =
      (...xs: number[]) =>
      () =>
        xs.shift() ?? 0;
    expect(rollFind(SPOT_BY_ID.rock, nums(0.69, 0.5))).toEqual({ res: 'stone', n: 1 });
    expect(rollFind(SPOT_BY_ID.rock, nums(0.71, 0.1))).toEqual({ res: 'flint', n: 2 });
    expect(rollFind(SPOT_BY_ID.tree, nums(0.99, 0.9))).toEqual({ res: 'wood', n: 1 });
  });

  it('fishing: too soon, caught, got away', () => {
    const biteAt = castLine(10, () => 0.5);
    expect(biteAt).toBeCloseTo(12.75);
    expect(lineAt(biteAt, 12)).toBe('wait');
    expect(lineAt(biteAt, 13)).toBe('bite');
    expect(lineAt(biteAt, 13.6)).toBe('gone');
  });
});

describe('the arch', () => {
  it('counts with everyone under it, and stops when one steps out or another player joins', () => {
    let waited = 0;
    for (let i = 0; i < 10; i++) waited = archWait(waited, [true, true], true, 0.1);
    expect(waited).toBeCloseTo(1);
    expect(archCount(waited)).toBe(2);
    expect(archWait(waited, [true, false], true, 0.1)).toBe(0);
    expect(archWait(waited, [true, true, false], true, 0.1)).toBe(0);
    // Alone, or with a player who has no hiker, it doesn't start.
    expect(archWait(waited, [true], true, 0.1)).toBe(0);
    expect(archWait(waited, [true, true], false, 0.1)).toBe(0);
    expect([0, 0.9, 1.1, 2.1, 2.99].map(archCount)).toEqual([3, 3, 2, 1, 1]);
  });

  it('is at the top', () => {
    expect(underArch({ x: ARCH.x, y: 40 })).toBe(true);
    expect(underArch({ x: ARCH.x + 20, y: 40 })).toBe(false);
    expect(underArch({ x: ARCH.x, y: 50 })).toBe(false);
  });
});

describe('a player’s other hikers', () => {
  it('follow along the path, [11] px apart, round a corner too', () => {
    let path: Path = [];
    let p = { x: 100, y: 200 };
    for (; p.x < 130; p = { ...p, x: p.x + 2 }) path = layPath(path, p);
    for (; p.y > 192; p = { ...p, y: p.y - 2 }) path = layPath(path, p);
    const [one, two] = followersAt(p, path, 2) as [Point, Point];
    expect(one.x).toBeCloseTo(127);
    expect(one.y).toBeCloseTo(200);
    expect(two.x).toBeCloseTo(116);
    expect(two.y).toBeCloseTo(200);
  });

  it('wait at the start of a path that’s still short', () => {
    expect(followersAt({ x: 10, y: 10 }, [], 3)).toHaveLength(3);
    expect(followersAt({ x: 14, y: 10 }, [{ x: 10, y: 10 }], 1)).toEqual([{ x: 10, y: 10 }]);
  });
});

describe('who’s here', () => {
  it('someone leaves and the rest move up; someone new comes last', () => {
    expect(whoChanged(['a', 'b', 'c'], ['a', 'c'])).toEqual({ left: [1], joined: [] });
    expect(whoChanged(['a', 'b'], ['a', 'b', 'c'])).toEqual({ left: [], joined: [2] });
    expect(whoChanged(['a', 'b'], ['a', 'd'])).toEqual({ left: [1], joined: [1] });
    // Two of the same name: one of them went.
    expect(whoChanged(['a', 'b', 'b'], ['a', 'b'])).toEqual({ left: [2], joined: [] });
    expect(whoChanged([], ['a'])).toEqual({ left: [], joined: [0] });
  });
});

describe('what they’re doing', () => {
  it('goes over the network and back', () => {
    for (const d of [
      {},
      { tent: true as const },
      { sit: 2, roast: true as const },
      { hold: 'ore' as const },
      { fish: 'bite' as const },
    ]) {
      expect(readDoing(doingText(d))).toEqual(d);
    }
    expect(readDoing('sit:9 hold:moon fish:whale dance')).toEqual({});
  });
});
