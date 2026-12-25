/** Leaf Search and Beach Glass with everyone sweeping at once (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { leafSearchSeatBot } from './bot';
import {
  handOf,
  handsOf,
  LEAF_SEARCH_RULES as RULES,
  newLeafSearch,
  pieceAt,
  result,
  shownShare,
  thingOf,
  type LeafSearchState,
  type Skin,
} from './logic';

const SEATS = { ana: 0, bo: 1, cy: 2 };
const ORDER = ['ana', 'bo', 'cy'];
const game = (seed = 3, tier: Tier = 1, skin: Skin = 'leaves') =>
  newLeafSearch({ tier, skin, seats: SEATS }, ORDER, seed);
/** A piece on top at its own middle (`skip`: not this one). */
const topPiece = (s: LeafSearchState, skip?: number) =>
  s.cover
    .map((c) => ({ c, x: c.x + c.w / 2, y: c.y + c.h / 2 }))
    .find((p) => p.c.id !== skip && pieceAt(s, p.x, p.y) === p.c)!;
const pieceOf = (s: LeafSearchState, id: number) => s.cover.find((c) => c.id === id)!;

describe('Leaf Search together', () => {
  it('a piece in each hand, and what one player moves, moves for everyone', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    t.run(2);
    const a = topPiece(t.sims[0]!.now());
    const b = topPiece(t.sims[0]!.now(), a.c.id);
    t.act(0, { kind: 'grab', x: a.x, y: a.y });
    t.act(1, { kind: 'grab', x: b.x, y: b.y });
    t.run(14);
    for (const s of t.sims) {
      expect(handOf(s.now(), 0)?.id).toBe(a.c.id);
      expect(handOf(s.now(), 1)?.id).toBe(b.c.id);
      expect(handOf(s.now(), 2)).toBeNull();
    }
    t.act(1, { kind: 'drop', x: 160, y: 120, id: b.c.id });
    t.run(14);
    for (const s of t.sims) {
      expect(pieceOf(s.now(), b.c.id)).toEqual(pieceOf(t.sims[1]!.now(), b.c.id));
      expect(handsOf(s.now()).map((h) => h.id)).toEqual([a.c.id]);
    }
    expect(t.sims[2]!.now()).toEqual(t.sims[0]!.now());
  });

  it('two grab the same piece: the first has it, and the other’s hand stays empty', () => {
    const t = sharedTable(game(), RULES, [0, 8]);
    t.run(2);
    const a = topPiece(t.sims[0]!.now());
    t.act(1, { kind: 'grab', x: a.x, y: a.y });
    t.run(3);
    t.act(0, { kind: 'grab', x: a.x, y: a.y });
    t.run(20);
    for (const s of t.sims) {
      expect(handOf(s.now(), 1)?.id).toBe(a.c.id);
      expect(handOf(s.now(), 0)).toBeNull();
    }
    // A held piece can't be taken, and a late move never moves another one.
    const s = t.sims[0]!.now();
    expect(RULES.act(s, { kind: 'grab', x: a.x, y: a.y }, 0)).toBe(s);
    expect(RULES.act(s, { kind: 'move', x: 9, y: 200, id: a.c.id + 1 }, 1)).toBe(s);
    expect(RULES.act(s, { kind: 'move', x: 9, y: 200, id: a.c.id }, 0)).toBe(s);
  });

  it('someone looking on can’t take one', () => {
    const s = game();
    const a = topPiece(s);
    expect(RULES.act(s, { kind: 'grab', x: a.x, y: a.y }, 3)).toBe(s);
  });

  it('anyone can find anyone’s, and it’s known who did', () => {
    let s = game();
    // Everything off Cy's mitten but the last leaf, which player 1 takes away.
    const t = thingOf(s, 'cy')!;
    const c = s.cover.find((p) => shownShare({ ...s, cover: [p] }, t) < 0.6)!;
    s = { ...s, cover: [{ ...c }] };
    s = { ...s, things: s.things.map((x) => (x.owner === 'cy' ? x : { ...x, x: 0, y: 0 })) };
    const [x, y] = [c.x + c.w / 2, c.y + c.h / 2];
    s = RULES.act(s, { kind: 'grab', x, y }, 0);
    expect(thingOf(s, 'cy')!.foundAt).toBeNull();
    s = RULES.act(s, { kind: 'move', x: x > 160 ? 20 : 300, y, id: c.id }, 0);
    expect(thingOf(s, 'cy')).toMatchObject({ foundAt: 0, foundBy: 0 });
    expect(s.lastFound?.owner).toBe('cy');
  });

  it('falling leaves and waves leave every piece in hand alone', () => {
    for (const skin of ['leaves', 'beachGlass'] as const) {
      const t = sharedTable(game(3, 4, skin), RULES, [0, 3]);
      t.run(2);
      const a = topPiece(t.sims[0]!.now());
      const b = topPiece(t.sims[0]!.now(), a.c.id);
      t.act(0, { kind: 'grab', x: a.x, y: a.y });
      t.act(1, { kind: 'grab', x: b.x, y: b.y });
      t.run(8);
      const before = t.sims[0]!.now();
      t.run(Math.ceil((before.fallEvery * 1.2) / RULES.sec));
      const after = t.sims[0]!.now();
      expect(after.lastFall).not.toBeNull();
      const ids = [a.c.id, b.c.id];
      for (const id of ids) expect(pieceOf(after, id)).toEqual(pieceOf(before, id));
      expect(
        after.cover
          .slice(-2)
          .map((c) => c.id)
          .sort(),
      ).toEqual([...ids].sort());
      expect(t.sims[1]!.now()).toEqual(after);
    }
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const [tier, skin] of [
      [1, 'leaves'],
      [4, 'beachGlass'],
      [5, 'leaves'],
    ] as const) {
      const ends = playShared(game(tier, tier, skin), RULES, leafSearchSeatBot, {
        sec: 120,
        seed: tier,
      });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(handsOf(ends[0]!)).toEqual([]);
      expect(result(ends[0]!).safe.length).toBeGreaterThan(0);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
