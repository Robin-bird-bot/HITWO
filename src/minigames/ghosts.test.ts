/** One map, the others see-through (96-online-movement-games.md, section 1): the rules under it. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { followGhost, ghostNow, type GhostTrail } from '../net/ghosts';
import { mgSeed, playSeed } from '../ui/online/hike/mgFrame';
import { MINIGAME_BY_ID, MINIGAMES } from './catalog';
import * as cliff from './coastalCliff/logic';
import { ghostOf as cliffGhost } from './coastalCliff/ghost';
import * as fly from './fireflyCatch/logic';
import { ghostOf as flyGhost } from './fireflyCatch/ghost';
import * as rocks from './fallingRocks/logic';
import { ghostOf as rocksGhost } from './fallingRocks/ghost';
import { parseGhost, type Ghost, type GhostMsg } from './ghosts';
import { modeOf } from './online';
import * as pile from './pileJump/logic';
import { ghostOf as pileGhost } from './pileJump/ghost';
import * as swing from './ropeSwing/logic';
import { ghostHands, ghostOf as swingGhost } from './ropeSwing/ghost';
import * as trails from './trails/logic';
import { ghostOf as trailsGhost } from './trails/ghost';
import { TIERS } from './types';

const GAMES = ['coastalCliff', 'fallingRocks', 'fireflyCatch', 'pileJump', 'ropeSwing', 'trails'];
const DT = 1 / 60;
const run = <S>(s: S, tick: (s: S, dt: number) => S, sec: number, each?: (s: S) => S): S => {
  let out = s;
  for (let k = 0; k < Math.round(sec / DT); k++) out = tick(each ? each(out) : out, DT);
  return out;
};
const frozen = <T>(v: T): T => {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(frozen);
  }
  return v;
};
/** Through a link, as another device gets it. */
const over = (g: Ghost, seq: number): GhostMsg =>
  parseGhost(JSON.parse(JSON.stringify({ ...g, seq })))!;

describe('96, section 1: the six games', () => {
  it('go the ghost way, each player with their own hikers and their own result', () => {
    expect(
      MINIGAMES.filter((m) => m.online === 'ghost')
        .map((m) => m.id)
        .sort(),
    ).toEqual(GAMES);
    for (const id of GAMES) expect(modeOf(MINIGAME_BY_ID.get(id)!)).toBe('each');
  });

  it('two devices get the same seed, and side by side each gets their own', () => {
    for (const id of GAMES) {
      const info = MINIGAME_BY_ID.get(id)!;
      expect(playSeed(info, 'g1', 5, 1)).toBe(playSeed(info, 'g1', 5, 0));
      expect(playSeed(info, 'g1', 5, 1)).toBe(mgSeed('g1', 5, 0));
    }
    const climb = MINIGAME_BY_ID.get('rockClimb')!;
    expect(playSeed(climb, 'g1', 5, 1)).not.toBe(playSeed(climb, 'g1', 5, 0));
  });
});

describe('the same map, turn for turn', () => {
  it('Falling Rocks: the same rocks, wherever each hiker is, and in every turn', () => {
    for (const tier of TIERS) {
      const start = () => rocks.newFallingRocks({ tier, lives: 99, oneMap: true }, ['a', 'b'], 9);
      const seen = (dir: -1 | 0 | 1, sec: number) => {
        const all = new Map<string, rocks.Hazard>();
        let turnAt = 0;
        run(rocks.setDir(start(), dir), rocks.tick, sec, (s) => {
          const turn = s.turns.at;
          if (turn !== turnAt && s.turns.handoff <= 0) turnAt = turn;
          for (const h of s.hazards) all.set(`${turn}|${h.id}`, h);
          return rocks.setDir(s, dir);
        });
        return all;
      };
      // One stands still; the other walks. While both are in their first turn, it's the same rocks.
      const still = seen(0, 7);
      const walks = seen(1, 7);
      expect(still.size).toBeGreaterThan(3);
      for (const [key, h] of still) {
        const other = walks.get(key);
        expect(other && { ...other, landed: 0 }, key).toEqual({ ...h, landed: 0 });
      }
    }
  });

  it('Falling Rocks: a second hiker’s rocks don’t depend on how the first one went', () => {
    const second = (dir: 0 | 1) => {
      let s = rocks.newFallingRocks({ tier: 2, lives: dir ? 99 : 1, oneMap: true }, ['a', 'b'], 4);
      while (s.turns.at === 0) s = rocks.tick(rocks.setDir(s, dir), DT);
      const from = s.time;
      const out: string[] = [];
      run(s, rocks.tick, 6, (x) => {
        for (const h of x.hazards)
          if (h.kind === 'rock') out.push(`${(h.warnAt - from).toFixed(2)} ${h.x.toFixed(2)}`);
        return x;
      });
      return [...new Set(out)];
    };
    const a = second(1);
    const b = second(0);
    const n = Math.min(a.length, b.length, 8);
    expect(n).toBeGreaterThan(3);
    expect(a.slice(0, n)).toEqual(b.slice(0, n));
  });

  it('Falling Rocks: a rock in every stretch, so standing still isn’t safe', () => {
    let s = rocks.newFallingRocks({ tier: 1, oneMap: true }, ['a'], 3);
    while (!s.hazards.length) s = rocks.tick(s, DT);
    const F = BALANCE.minigames.fallingRocks;
    expect(s.hazards).toHaveLength(F.length / F.stretch);
    s.hazards.forEach((h, k) => {
      if (h.kind !== 'rock') throw new Error('a boulder at Tier I');
      expect(h.x).toBeGreaterThanOrEqual(k * F.stretch);
      expect(h.x).toBeLessThanOrEqual((k + 1) * F.stretch);
    });
    const hit = (seed: number) =>
      run(rocks.newFallingRocks({ tier: 3, oneMap: true }, ['a'], seed), rocks.tick, 60).out.length;
    expect([1, 2, 3, 4, 5, 6].filter(hit).length).toBeGreaterThan(3);
  });

  it('Trails: the same trail for a player with fewer hikers, ending where theirs do', () => {
    for (const type of ['forest', 'switchbacks', 'riverbank', 'ridgeline'] as const) {
      const long = trails.newTrails({ tier: 3, type, oneMap: 3 }, ['a', 'b', 'c'], 12);
      const short = trails.newTrails({ tier: 3, type, oneMap: 3 }, ['d'], 12);
      expect(short.course.length).toBe(long.section);
      expect(long.course.length).toBe(3 * long.section);
      expect({ ...short.course, length: 0 }).toEqual({ ...long.course, length: 0 });
      expect(short.nextGustAt).toBe(long.nextGustAt);
      expect(trails.checkpoints(short)).toEqual([short.section]);
      // Alone on one device it's as it was.
      expect(trails.newTrails({ tier: 3, type }, ['d'], 12).course.length).toBe(short.section);
    }
  });

  it('Rope Swing, Pile Dive and Coastal Cliff: the same for each player’s next hiker', () => {
    const ropes = (n: string[]) => swing.newRopeSwing({ tier: 4 }, n, 6);
    expect(ropes(['a']).ropes).toEqual(ropes(['b', 'c']).ropes);
    expect(run(ropes(['a']), swing.tick, 5).wind).toBe(run(ropes(['b', 'c']), swing.tick, 5).wind);
    // One dives straight down, the other steers all the way.
    const birds = (dir: number) => {
      let s = pile.newPileJump({ tier: 4 }, ['a', 'b'], 8);
      while (s.turns.at === 0) s = pile.tick(pile.steer(s, dir), DT);
      return s.course;
    };
    expect(birds(0)).toEqual(birds(1));
    const wind = (presses: boolean) => {
      let s = cliff.newCoastalCliff({ tier: 5 }, ['a', 'b'], 8);
      let k = 0;
      while (s.turns.at === 0) {
        k += 1;
        if (k % (presses ? 8 : 30) === 0)
          s = cliff.stride(s, s.lastSide === 'left' ? 'right' : 'left');
        s = cliff.tick(s, DT);
      }
      return s.wind;
    };
    expect(wind(true)).toBe(wind(false));
  });

  it('Firefly Catch: the same fireflies, and catching one doesn’t change where the others go', () => {
    const o = { tier: 4, pool: ['berry', 'wood'], oneMap: true } as const;
    let a = run(fly.newFireflyCatch(o, ['a', 'b'], 5), fly.tick, 1);
    const b0 = run(fly.newFireflyCatch(o, ['c'], 5), fly.tick, 1);
    expect(a.flies).toEqual(b0.flies);
    // Player A catches one: its ring is put on it.
    const got = a.flies[0]!;
    a = fly.tap({ ...a, ringAt: { x: got.x, y: got.y } });
    expect(a.caught).toBe(1);
    a = run(a, fly.tick, 3);
    const b = run(b0, fly.tick, 3);
    const same = b.flies.filter((f) => f.id !== got.id && f.id < b0.flies.length);
    expect(same.length).toBeGreaterThan(2);
    for (const f of same) expect(a.flies.find((x) => x.id === f.id)).toEqual(f);
    // Each turn starts from its own dice.
    const next = (catches: number) => {
      let s = fly.newFireflyCatch({ ...o, timeSec: 2 }, ['a', 'b'], 5);
      for (let k = 0; k < catches; k++) {
        const f = s.flies[0]!;
        s = fly.tap({ ...s, ringAt: { x: f.x, y: f.y } });
      }
      while (s.turns.at === 0) s = fly.tick(s, DT);
      return s.flies.map(({ x, y, kind }) => ({ x, y, kind }));
    };
    expect(next(1)).toEqual(next(0));
  });
});

describe('where each game’s hiker is', () => {
  const games: [
    string,
    () => { over: boolean },
    (s: never) => Ghost | null,
    (s: never, dt: number) => unknown,
  ][] = [
    [
      'fallingRocks',
      () => rocks.newFallingRocks({ tier: 1, lives: 1 }, ['a', 'b'], 2),
      rocksGhost,
      rocks.tick,
    ],
    ['ropeSwing', () => swing.newRopeSwing({ tier: 1 }, ['a', 'b'], 2), swingGhost, swing.tick],
    [
      'trails',
      () => trails.newTrails({ tier: 1, type: 'forest' }, ['a', 'b'], 2),
      trailsGhost,
      trails.tick,
    ],
    ['pileJump', () => pile.newPileJump({ tier: 1 }, ['a', 'b'], 2), pileGhost, pile.tick],
    [
      'coastalCliff',
      () => cliff.newCoastalCliff({ tier: 1 }, ['a', 'b'], 2),
      cliffGhost,
      cliff.tick,
    ],
    [
      'fireflyCatch',
      () => fly.newFireflyCatch({ tier: 1, pool: ['wood'], timeSec: 3 }, ['a', 'b'], 2),
      flyGhost,
      fly.tick,
    ],
  ];

  it('comes through a link as it was, and only reads the game', () => {
    for (const [id, make, of, tick] of games) {
      let s = make();
      for (let k = 0; k < 400; k++) {
        const was = JSON.stringify(s);
        const g = of(frozen(s) as never);
        expect(JSON.stringify(s)).toBe(was);
        if (g) {
          const { seq, ...back } = over(g, k) as Ghost & { seq: number };
          expect(seq).toBe(k);
          expect(back, id).toEqual(g);
        }
        s = tick(s as never, DT) as { over: boolean };
      }
    }
  });

  it('nobody’s there between turns, or once it’s over', () => {
    // Falling Rocks: out of lives, then the next one's hand-off.
    let s = rocks.newFallingRocks({ tier: 3, lives: 1 }, ['a', 'b'], 2);
    expect(rocksGhost(s)?.id).toBe('a');
    while (s.turns.at === 0) s = rocks.tick(s, DT);
    expect(rocksGhost(s)).toBeNull();
    while (s.turns.handoff > 0) s = rocks.tick(s, DT);
    expect(rocksGhost(s)?.id).toBe('b');
    while (!s.over) s = rocks.tick(s, DT);
    expect(rocksGhost(s)).toBeNull();
    for (const [id, make, of] of games)
      expect(of({ ...make(), over: true } as never), id).toBeNull();
    // Trails: off the trail until the bar's gone, then it's nobody's for a moment.
    let t = trails.newTrails({ tier: 1, type: 'forest', barSec: 0.5 }, ['a', 'b'], 2);
    expect(trailsGhost(t)?.id).toBe('a');
    while (t.phase === 'run') t = trails.tick(trails.steer(t, 1), DT);
    expect(trailsGhost(t)).toBeNull();
    // Coastal Cliff: nobody's up while the view pans.
    expect(cliffGhost(cliff.newCoastalCliff({ tier: 1 }, ['a'], 2))).toBeNull();
  });

  it('a swinger stays on the same rope here, even with the clocks a moment apart', () => {
    let s = swing.newRopeSwing({ tier: 1 }, ['a'], 2);
    s = { ...s, stage: 'hang', rope: 1, grabT: 1 };
    const g = swingGhost(s)!;
    expect(g).toMatchObject({ rope: 1, along: 1, up: true });
    const here = { ...s, time: s.time + 0.4 };
    const e = swing.ropeEnd(here.ropes[1]!, here.time);
    expect(ghostHands(here, g).x).toBeCloseTo(e.x);
    expect(ghostHands(here, g).y).toBeCloseTo(e.y);
    expect(ghostHands(here, { id: 'a', x: 3, y: 4 })).toEqual({ x: 3, y: 4 });
  });
});

describe('what comes from the others', () => {
  const at = (x: number, more: Partial<Ghost> = {}): Ghost => ({ id: 'ash', x, y: 0, ...more });
  const follow = (msgs: [GhostMsg, number][]) =>
    msgs.reduce<GhostTrail | null | undefined>(
      (t, [m, ms]) => followGhost(t ?? undefined, m, ms),
      undefined,
    );

  it('is drawn a little behind, sliding, posed as it was then', () => {
    const t = follow([
      [over(at(0), 1), 1000],
      [over(at(10, { up: true }), 2), 1100],
    ])!;
    expect(ghostNow(t, 1150)).toEqual({ id: 'ash', x: 5, y: 0 });
    expect(ghostNow(t, 1200)).toEqual({ id: 'ash', x: 10, y: 0, up: true });
  });

  it('a new hiker starts afresh, and “nobody” takes them off', () => {
    const t = follow([
      [over(at(300), 1), 1000],
      [over({ ...at(0), id: 'birch' }, 2), 1060],
    ])!;
    expect(ghostNow(t, 1100)).toEqual({ id: 'birch', x: 0, y: 0 });
    expect(
      follow([
        [over(at(3), 1), 1000],
        [parseGhost({ off: true, seq: 2 })!, 1050],
      ]),
    ).toBeNull();
    // One that came late is dropped.
    expect(followGhost(t, over(at(9), 1), 1100)).toBe(t);
  });

  it('nothing for a while: they’re gone from the map', () => {
    const t = follow([[over(at(3), 1), 1000]])!;
    const lost = BALANCE.online.minigames.ghost.lostSec * 1000;
    expect(ghostNow(t, 1000 + lost)).not.toBeNull();
    expect(ghostNow(t, 1001 + lost)).toBeNull();
  });

  it('what isn’t a ghost is dropped', () => {
    for (const bad of [
      null,
      3,
      {},
      { seq: 1 },
      { seq: 1, id: 'a', x: 'b', y: 0 },
      { seq: 1, id: 'a', x: Infinity, y: 0 },
      { id: 'a', x: 0, y: 0 },
    ])
      expect(parseGhost(bad)).toBeNull();
    expect(parseGhost({ seq: 1, id: 'a', x: 0, y: 0, tilt: 'x', rope: 1, more: 5 })).toEqual({
      seq: 1,
      id: 'a',
      x: 0,
      y: 0,
    });
  });
});
