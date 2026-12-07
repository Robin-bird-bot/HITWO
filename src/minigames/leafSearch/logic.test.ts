import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { leafSearchBot, type LeafSearchMove } from './bot';
import {
  middleOf,
  rowsOf,
  coverHas,
  coverFor,
  thingSize,
  unitsOf,
  drag,
  grab,
  isFound,
  newLeafSearch,
  pieceAt,
  release,
  result,
  samplesOf,
  shownShare,
  thingOf,
  tick,
  type LeafSearchState,
} from './logic';
import {
  BIG_LEAF_KINDS,
  bigLeafRows,
  GLASS_ROWS,
  GLOVE_ROWS,
  MITTEN_ROWS,
  THING_SCALE,
} from './shapes';

const LS = BALANCE.minigames.leafSearch;
const FOUR = ['finn', 'mom', 'ellie', 'wyatt'];
const DT = 1 / 60;

/** Lifts every leaf off a hiker's thing (drag each one far away). */
function uncover(s: LeafSearchState, owner: string): LeafSearchState {
  let out = s;
  for (let guard = 0; guard < 200 && !isFound(out, owner); guard++) {
    const t = thingOf(out, owner)!;
    const p = samplesOf(out, t).find((q) => pieceAt(out, q.x, q.y));
    if (!p) break;
    out = grab(out, p.x, p.y);
    out = tick(out, 0.5);
    const to = { x: 300, y: 185 };
    out = release(drag(out, to.x, to.y), to.x, to.y);
  }
  return out;
}

function play(s0: LeafSearchState, seed: number): LeafSearchState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  const act = (m: LeafSearchMove) => {
    if (m.kind === 'grab') s = grab(s, m.x, m.y);
    else if (m.kind === 'move') s = drag(s, m.x, m.y);
    else s = release(drag(s, m.x, m.y), m.x, m.y);
  };
  for (let k = 0; k < 120 * 60 && !s.over; k++) {
    s = tick(s, DT);
    const m = leafSearchBot(s, mem, rng);
    if (m) act(m);
  }
  return s;
}

describe('Leaf Search (52, section 4.1; 53, section 16)', () => {
  it('the tier table: time, leaves or stones, decoys and falling cover', () => {
    for (const tier of TIERS) {
      const T = LS.tiers[tier];
      const s = newLeafSearch({ tier }, FOUR, 3);
      expect(s.sec).toBe(T.sec);
      expect(s.cover).toHaveLength(T.leaves);
      expect(newLeafSearch({ tier, skin: 'beachGlass' }, FOUR, 3).cover).toHaveLength(T.stones);
      expect(s.things.filter((t) => t.owner === null)).toHaveLength(T.decoys);
      expect(s.things.filter((t) => t.owner !== null).map((t) => t.owner)).toEqual(FOUR);
      expect(s.fallEvery).toBe(T.fallEvery);
    }
    expect(LS.tiers[1]).toEqual({ sec: 30, leaves: 18, stones: 14, decoys: 0, fallEvery: 0 });
    expect(LS.tiers[5]).toEqual({ sec: 20, leaves: 44, stones: 30, decoys: 6, fallEvery: 2 });
    expect(LS.foundShare).toBe(0.6);
  });

  it('fewer, since they’re bigger: leaves 18 to 44 and stones 14 to 30 by tier', () => {
    expect(TIERS.map((t) => LS.tiers[t].leaves)).toEqual([18, 24, 30, 36, 44]);
    expect(TIERS.map((t) => LS.tiers[t].stones)).toEqual([14, 18, 22, 26, 30]);
    expect(TIERS.map((t) => coverFor(t, 'leaves'))).toEqual([18, 24, 30, 36, 44]);
    expect(TIERS.map((t) => coverFor(t, 'beachGlass'))).toEqual([14, 18, 22, 26, 30]);
  });

  it('big leaves: almonds about 46 long, maples about 44 across, any way round, some nibbled', () => {
    expect(LS.leaf.long).toBe(46);
    expect(LS.leaf.across).toBe(44);
    // An almond lying along: 46 tip to tip, with its stem past that.
    const almond = bigLeafRows('almond', 0);
    expect(almond[0]!.length - 6).toBeGreaterThanOrEqual(46);
    expect(almond[0]!.length - 6).toBeLessThanOrEqual(48);
    // An outline, a lighter half, veins and a midrib with its stem.
    for (const ch of ['a', 'b', 'l', 'v', 'm']) expect(almond.join(''), ch).toContain(ch);
    // A maple: 44 across its middle (where its stem starts), its points reaching past.
    const maple = bigLeafRows('maple', 0);
    const middle = maple.find((r) => r.includes('m'))!;
    const span = middle.lastIndexOf('a') - middle.indexOf('a') + 1;
    expect(Math.abs(span - 44)).toBeLessThanOrEqual(2);
    expect(maple[0]!.length).toBeGreaterThan(44);
    expect(maple[0]!.length).toBeLessThanOrEqual(66);
    // A nibbled one has a bite out of its edge.
    const count = (rows: readonly string[]) => rows.join('').replace(/\./g, '').length;
    expect(count(bigLeafRows('nibbled', 0))).toBeLessThan(count(almond));
    // Turned, a leaf stays the same size, give or take its pixels.
    for (const kind of BIG_LEAF_KINDS)
      for (let turn = 0; turn < LS.leaf.turns; turn++)
        expect(
          Math.abs(count(bigLeafRows(kind, turn)) / count(bigLeafRows(kind, 0)) - 1),
          `${kind} ${turn}`,
        ).toBeLessThan(0.08);
    // The board's leaves come in all three kinds and many turns.
    const cover = newLeafSearch({ tier: 5 }, FOUR, 1).cover;
    expect(new Set(cover.map((c) => c.kind))).toEqual(new Set(BIG_LEAF_KINDS));
    expect(new Set(cover.map((c) => c.turn)).size).toBeGreaterThan(6);
    // Each leaf is as big as its rows, and covers them pixel for pixel.
    for (const c of cover) {
      const rows = bigLeafRows(c.kind as 'almond', c.turn);
      expect([c.w, c.h]).toEqual([rows[0]!.length, rows.length]);
    }
  });

  it('big stones: about 34–58 × 22–34, rounded', () => {
    for (const tier of TIERS) {
      for (const c of newLeafSearch({ tier, skin: 'beachGlass' }, FOUR, tier).cover) {
        expect(c.kind).toBe('stone');
        expect(c.w).toBeGreaterThanOrEqual(34);
        expect(c.w).toBeLessThanOrEqual(58);
        expect(c.h).toBeGreaterThanOrEqual(22);
        expect(c.h).toBeLessThanOrEqual(34);
        // Rounded: its corners are bare.
        expect(coverHas(c, c.x + 0.5, c.y + 0.5)).toBe(false);
        expect(coverHas(c, c.x + c.w / 2, c.y + c.h / 2)).toBe(true);
      }
    }
  });

  it('the mittens and glass are 3× bigger, so they still peek out', () => {
    expect(THING_SCALE).toBe(3);
    const s = newLeafSearch({ tier: 3 }, FOUR, 2);
    for (const t of s.things) expect(thingSize(s, t)).toEqual({ w: 24, h: 24 });
    const glass = newLeafSearch({ tier: 3, skin: 'beachGlass' }, FOUR, 2);
    for (const t of glass.things)
      expect(thingSize(glass, t)).toEqual({ w: 24, h: GLASS_ROWS[0]!.length * 3 });
    // Each pixel of it is 3 units square.
    expect(unitsOf(s, s.things[0]!)).toHaveLength(samplesOf(s, s.things[0]!).length * 9);
  });

  it.each(TIERS.map((t) => [t] as const))(
    'Tier %i: every thing starts fully covered, not a corner showing, apart from the others',
    (tier: Tier) => {
      for (const skin of ['leaves', 'beachGlass'] as const) {
        for (let seed = 1; seed <= 6; seed++) {
          const s = newLeafSearch({ tier, skin }, FOUR, seed);
          for (const t of s.things) {
            expect(shownShare(s, t), `${skin} ${seed}`).toBe(0);
            const bare = unitsOf(s, t).filter((p) => !s.cover.some((c) => coverHas(c, p.x, p.y)));
            expect(bare, `${skin} ${seed}`).toEqual([]);
          }
          for (const c of s.cover) {
            expect(c.x + c.w / 2).toBeGreaterThanOrEqual(LS.field.left - 1);
            expect(c.y + c.h / 2).toBeLessThanOrEqual(LS.field.bottom + 1);
          }
          // Things apart: no two hikers' things touch.
          const mids = s.things.map((t) => middleOf(s, t));
          for (let a = 0; a < mids.length; a++)
            for (let b = a + 1; b < mids.length; b++)
              expect(
                Math.hypot(mids[a]!.x - mids[b]!.x, mids[a]!.y - mids[b]!.y),
                `${skin} ${seed}`,
              ).toBeGreaterThanOrEqual(24);
        }
      }
    },
  );

  it('is seeded: the same seed, the same board', () => {
    expect(newLeafSearch({ tier: 3 }, FOUR, 9)).toEqual(newLeafSearch({ tier: 3 }, FOUR, 9));
    expect(newLeafSearch({ tier: 3 }, FOUR, 9).cover).not.toEqual(
      newLeafSearch({ tier: 3 }, FOUR, 10).cover,
    );
  });

  it('only the topmost piece comes up; it goes on top, follows the pointer and drops', () => {
    let s = newLeafSearch({ tier: 1 }, FOUR, 2);
    const t = thingOf(s, 'finn')!;
    const p = samplesOf(s, t)[0]!;
    const top = pieceAt(s, p.x, p.y)!;
    const under = s.cover.filter((c) => c.id !== top.id && coverHas(c, p.x, p.y));
    s = grab(s, p.x, p.y);
    expect(s.held?.id).toBe(top.id);
    expect(s.cover.at(-1)!.id).toBe(top.id);
    s = tick(s, 0.5);
    s = drag(s, p.x + 40, p.y + 10);
    const moved = s.cover.find((c) => c.id === top.id)!;
    expect(moved.x).toBe(Math.round(top.x + 40));
    s = release(s, p.x + 40, p.y + 10);
    expect(s.held).toBeNull();
    // What was under it is on top there now.
    if (under.length) expect(pieceAt(s, p.x, p.y)?.id).toBe(under.at(-1)!.id);
  });

  it('a quick tap flicks the piece a short way, away from the finger', () => {
    let s = newLeafSearch({ tier: 1 }, FOUR, 4);
    const c = s.cover.at(-1)!;
    const mx = c.x + c.w / 2;
    const my = c.y + c.h / 2;
    // Press on its left side: it goes right.
    const px = [...Array(c.w).keys()].map((i) => c.x + i + 0.5).find((x) => coverHas(c, x, my))!;
    s = grab(s, px, my);
    expect(s.held?.id).toBe(c.id);
    s = release(tick(s, 0.1), px, my);
    const after = s.cover.find((p) => p.id === c.id)!;
    expect(after.x + after.w / 2).toBeGreaterThan(mx);
    expect(Math.hypot(after.x + after.w / 2 - mx, after.y + after.h / 2 - my)).toBeGreaterThan(
      LS.flick / 2,
    );
  });

  it(`found once ${LS.foundShare * 100}% shows; it stays found and ends it when all are found`, () => {
    let s = newLeafSearch({ tier: 1 }, ['finn', 'mom'], 5);
    s = uncover(s, 'finn');
    expect(isFound(s, 'finn')).toBe(true);
    expect(shownShare(s, thingOf(s, 'finn')!)).toBeGreaterThanOrEqual(LS.foundShare);
    expect(s.lastFound?.owner).toBe('finn');
    expect(s.over).toBe(false);
    s = uncover(s, 'mom');
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['finn', 'mom']);
  });

  it('pass and fail per hiker: a thing still hidden at time out fails its hiker', () => {
    let s = newLeafSearch({ tier: 2 }, FOUR, 6);
    s = uncover(s, 'mom');
    for (let k = 0; k < 40 * 60 && !s.over; k++) s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(s.timeLeft).toBe(0);
    const r = result(s);
    expect(r.safe).toEqual(['mom']);
    expect(r.hit.map((h) => h.hikerId)).toEqual(['finn', 'ellie', 'wyatt']);
    expect(r.wording).toBe('passed-failed');
  });

  it('decoys never count: they are never found', () => {
    let s = newLeafSearch({ tier: 3 }, ['finn'], 7);
    for (const t of s.things.filter((x) => x.owner === null)) {
      for (let guard = 0; guard < 60; guard++) {
        const p = samplesOf(s, t).find((q) => pieceAt(s, q.x, q.y));
        if (!p) break;
        s = release(drag(tick(grab(s, p.x, p.y), 0.5), 300, 185), 300, 185);
      }
    }
    expect(s.things.filter((x) => x.foundAt !== null)).toHaveLength(0);
    expect(s.over).toBe(false);
  });

  it('Prepare: FEWER LEAVES starts with fewer (never under the least); +time adds seconds', () => {
    const s = newLeafSearch({ tier: 1, fewer: LS.fewerStep, extraSec: LS.plusSec }, FOUR, 1);
    expect(s.cover).toHaveLength(LS.tiers[1].leaves - LS.fewerStep);
    expect(
      newLeafSearch({ tier: 1, skin: 'beachGlass', fewer: LS.fewerStep }, FOUR, 1).cover,
    ).toHaveLength(LS.tiers[1].stones - LS.fewerStep);
    expect(s.sec).toBe(LS.tiers[1].sec + LS.plusSec);
    expect(newLeafSearch({ tier: 1, cover: 12, fewer: 40 }, FOUR, 1).cover).toHaveLength(
      LS.minCover,
    );
  });

  it('the testing tab: time, cover and decoys by hand; falling cover on and off', () => {
    const s = newLeafSearch({ tier: 1, sec: 50, cover: 40, decoys: 2, falling: 'on' }, FOUR, 1);
    expect(s.sec).toBe(50);
    expect(s.cover).toHaveLength(40);
    expect(s.things.filter((t) => t.owner === null)).toHaveLength(2);
    expect(s.fallEvery).toBe(LS.tiers[4].fallEvery);
    expect(newLeafSearch({ tier: 5, falling: 'off' }, FOUR, 1).nextFall).toBeNull();
  });

  it('Tier IV: a leaf drifts down every few seconds, near a thing still hidden', () => {
    let s = newLeafSearch({ tier: 4 }, FOUR, 2);
    const n = s.cover.length;
    for (let k = 0; k < Math.round((LS.tiers[4].fallEvery * 2 + 0.1) / DT); k++) s = tick(s, DT);
    expect(s.cover).toHaveLength(n + 2);
    const leaf = s.cover.at(-1)!;
    expect(leaf.born).toBeGreaterThan(0);
    const near = s.things.some(
      (t) =>
        Math.abs(leaf.x + leaf.w / 2 - middleOf(s, t).x) <= LS.fallNear + 10 &&
        Math.abs(leaf.y + leaf.h / 2 - middleOf(s, t).y) <= LS.fallNear + 10,
    );
    expect(near).toBe(true);
  });

  it('Beach Glass: stones over sea glass; at Tier IV the waves shift stones, never add them', () => {
    let s = newLeafSearch({ tier: 4, skin: 'beachGlass' }, FOUR, 3);
    expect(s.cover.every((c) => c.kind === 'stone')).toBe(true);
    expect(newLeafSearch({ tier: 1 }, FOUR, 3).cover.every((c) => c.kind !== 'stone')).toBe(true);
    const before = s.cover.map((c) => `${c.x},${c.y}`);
    for (let k = 0; k < Math.round((LS.tiers[4].fallEvery + 0.1) / DT); k++) s = tick(s, DT);
    expect(s.cover).toHaveLength(before.length);
    expect(s.lastFall).not.toBeNull();
    expect(s.cover.filter((c, k) => `${c.x},${c.y}` !== before[k]).length).toBeGreaterThan(0);
  });

  it('a bot can pass Tier I, on both boards', () => {
    for (const skin of ['leaves', 'beachGlass'] as const) {
      for (let seed = 1; seed <= 4; seed++) {
        const s = play(newLeafSearch({ tier: 1, skin }, FOUR, seed), seed);
        expect(s.over).toBe(true);
        expect(result(s).safe, `${skin} ${seed}`).toEqual(FOUR);
      }
    }
  });
});

describe('Leaf Search, after review', () => {
  /** A thing with only one leaf left on it (the leaf on top there). */
  function lastLeafOn(owner: string, seed: number) {
    let s = newLeafSearch({ tier: 1 }, FOUR, seed);
    for (let guard = 0; guard < 200; guard++) {
      const t = thingOf(s, owner)!;
      const on = s.cover.filter((c) => samplesOf(s, t).some((q) => coverHas(c, q.x, q.y)));
      if (on.length <= 1) return { s, leaf: on[0] };
      const top = on.at(-1)!;
      const p = samplesOf(s, t).find((q) => pieceAt(s, q.x, q.y)?.id === top.id)!;
      s = release(drag(tick(grab(s, p.x, p.y), 0.5), 300, 185), 300, 185);
    }
    throw new Error('never got down to one leaf');
  }

  it('pressing the last leaf on a mitten doesn’t find it; moving the leaf away does', () => {
    let tried = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { s: s0, leaf } = lastLeafOn('finn', seed);
      if (!leaf || isFound(s0, 'finn')) continue;
      tried++;
      const t = thingOf(s0, 'finn')!;
      const p = samplesOf(s0, t).find((q) => pieceAt(s0, q.x, q.y)?.id === leaf.id)!;
      let s = grab(s0, p.x, p.y);
      expect(s.held?.id, `${seed}`).toBe(leaf.id);
      expect(isFound(s, 'finn'), `${seed}`).toBe(false);
      // Still in hand, dragged off it: found.
      s = drag(tick(s, 0.2), p.x + 60, p.y + 40);
      expect(s.held, `${seed}`).not.toBeNull();
      expect(isFound(s, 'finn'), `${seed}`).toBe(true);
      // Dropped back on it: it stays found.
      s = release(drag(s, p.x, p.y), p.x, p.y);
      expect(isFound(s, 'finn'), `${seed}`).toBe(true);
    }
    expect(tried).toBeGreaterThanOrEqual(5);
  });

  it('the decoys are gray gloves (fingers), the hikers’ things mittens', () => {
    const s = newLeafSearch({ tier: 3 }, FOUR, 2);
    for (const t of s.things) expect(rowsOf(s, t)).toBe(t.owner ? MITTEN_ROWS : GLOVE_ROWS);
    expect(GLOVE_ROWS[0]).toMatch(/a\.a\.a/);
    // The same size, so they hide the same way.
    expect(GLOVE_ROWS.map((r) => r.length)).toEqual(MITTEN_ROWS.map((r) => r.length));
  });

  it('with the least cover, a thing showing from the start counts at once', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newLeafSearch({ tier: 1, cover: LS.minCover }, FOUR, seed);
      for (const t of s.things.filter((x) => x.owner)) {
        if (shownShare(s, t) >= LS.foundShare) expect(t.foundAt, `${seed}`).toBe(0);
        else expect(t.foundAt, `${seed}`).toBeNull();
      }
      expect(middleOf(s, s.things[0]!).x).toBeGreaterThan(0);
    }
  });
});
