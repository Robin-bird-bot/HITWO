/** Pack It Up with everyone packing the same pack (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable, type SharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { packItUpSeatBot } from './bot';
import {
  canTake,
  fits,
  handOf,
  newPackItUp,
  PACK_IT_UP_RULES as RULES,
  packer,
  place,
  result,
  takeOut,
  turn,
  type PackItUpAct,
  type PackItUpState,
  type Piece,
} from './logic';

const SEATS = { ana: 0, bo: 1, cy: 2 };
const ORDER = ['ana', 'bo', 'cy'];
const game = (seed = 3, tier: Tier = 1) => newPackItUp({ tier, seats: SEATS }, ORDER, seed);
const pieceOf = (s: PackItUpState, id: number) => s.pieces.find((p) => p.id === id)!;
const same = (t: SharedTable<PackItUpState, PackItUpAct>) => {
  for (const sim of t.sims) expect(sim.now()).toEqual(t.sims[0]!.now());
  return t.sims[0]!.now();
};
/** A piece turned as it was cut, so it fits at home. */
const upright = (s: PackItUpState, p: Piece) => {
  let out = s;
  while (pieceOf(out, p.id).rot !== p.homeRot) out = turn(out, p.id);
  return out;
};

describe('Pack It Up together', () => {
  it('a piece in each hand, moved and turned on every device, into one pack', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    t.run(2);
    const [a, b] = t.sims[0]!.now().pieces as [Piece, Piece];
    // Ana's pack is up, and the others pack it too.
    t.act(1, { k: 'grab', id: a.id, cell: 0, x: 200, y: 60 });
    t.act(2, { k: 'grab', id: b.id, cell: 0, x: 240, y: 60 });
    t.act(1, { k: 'move', id: a.id, x: 90, y: 80 });
    t.act(2, { k: 'turn', id: b.id, by: 1 });
    t.run(14);
    let s = same(t);
    expect(packer(s)).toBe('ana');
    expect(handOf(s, 1)).toEqual({ id: a.id, cell: 0, x: 90, y: 80 });
    expect(pieceOf(s, b.id).rot).toBe((b.rot + 1) % 4);
    for (let k = 0; k < (a.homeRot - a.rot + 4) % 4; k++) t.act(1, { k: 'turn', id: a.id, by: 1 });
    t.act(1, { k: 'put', id: a.id, at: a.home });
    t.act(2, { k: 'put', id: b.id, at: null });
    t.run(14);
    s = same(t);
    expect(pieceOf(s, a.id).at).toEqual(a.home);
    expect(pieceOf(s, b.id).at).toBeNull();
    expect(s.online!.hands).toEqual({});
  });

  it('two grab the same piece: the first has it, and the other can’t move or turn it', () => {
    const t = sharedTable(game(), RULES, [0, 8]);
    t.run(2);
    const a = t.sims[0]!.now().pieces[0]!;
    t.act(1, { k: 'grab', id: a.id, cell: 0, x: 200, y: 60 });
    t.run(3);
    t.act(0, { k: 'grab', id: a.id, cell: 0, x: 210, y: 60 });
    t.act(0, { k: 'turn', id: a.id, by: 1 });
    t.run(20);
    const s = same(t);
    expect([handOf(s, 0), handOf(s, 1)?.id]).toEqual([null, a.id]);
    expect(pieceOf(s, a.id).rot).toBe(a.rot);
    expect(canTake(s, a.id, 0)).toBe(false);
    expect(RULES.act(s, { k: 'put', id: a.id, at: null }, 0)).toBe(s);
    // Someone looking on can't take anything.
    expect(RULES.act(s, { k: 'grab', id: s.pieces[1]!.id, cell: 0, x: 1, y: 1 }, 3)).toBe(s);
  });

  it('one picked up from the pack keeps its place until it’s put down', () => {
    const s0 = game();
    const a = s0.pieces[0]!;
    const packedOne = place(upright(s0, a), a.id, a.home);
    const held = RULES.act(packedOne, { k: 'grab', id: a.id, cell: 0, x: 60, y: 60 }, 1);
    // Nothing else goes there.
    const single = s0.pieces.find((p) => p.id !== a.id)!;
    expect(fits(held, single.id, a.home)).toBe(false);
    // Put down where it can't go, it's back where it was; off the pack, it's in the tray.
    const far = { col: 40, row: 40 };
    const back = RULES.act(held, { k: 'put', id: a.id, at: far }, 1);
    expect([pieceOf(back, a.id).at, handOf(back, 1)]).toEqual([a.home, null]);
    const tray = RULES.act(held, { k: 'put', id: a.id, at: null }, 1);
    expect(pieceOf(tray, a.id).at).toBeNull();
    // On a phone it comes out as it lifts, and goes back too.
    const lifted = RULES.act(held, { k: 'out', id: a.id }, 1);
    expect(pieceOf(lifted, a.id).at).toBeNull();
    expect(handOf(lifted, 1)).toMatchObject({ id: a.id, out: true });
    const again = RULES.act(lifted, { k: 'put', id: a.id, at: far, back: a.home }, 1);
    expect(pieceOf(again, a.id).at).toEqual(a.home);
    expect(RULES.act(held, { k: 'let', id: a.id }, 1).pieces).toBe(held.pieces);
    expect(takeOut(packedOne, a.id).pieces).toEqual(tray.pieces);
  });

  it('the pack’s hiker passes when it’s full, every hand empties, and the next pack comes', () => {
    let s = game();
    const last = s.pieces.at(-1)!;
    for (const p of s.pieces.slice(0, -1)) s = place(upright(s, p), p.id, p.home);
    s = upright(s, last);
    s = RULES.act(s, { k: 'grab', id: s.pieces[0]!.id, cell: 0, x: 9, y: 9 }, 2);
    s = RULES.act(s, { k: 'grab', id: last.id, cell: 0, x: 90, y: 90 }, 1);
    s = RULES.act(s, { k: 'put', id: last.id, at: last.home }, 1);
    expect(s.turns.done).toEqual({ ana: true });
    expect(packer(s)).toBe('bo');
    expect(s.online!.hands).toEqual({});
    // A late move from the pack before does nothing, and nobody starts before the hand-off's over.
    expect(RULES.act(s, { k: 'move', id: 0, x: 1, y: 1 }, 2)).toBe(s);
    expect(RULES.act(s, { k: 'grab', id: 0, cell: 0, x: 1, y: 1 }, 2)).toBe(s);
    const on = RULES.step(s, BALANCE.minigames.quick.handoffSec + 0.1);
    expect(handOf(RULES.act(on, { k: 'grab', id: 0, cell: 0, x: 1, y: 1 }, 2), 2)?.id).toBe(0);
  });

  it('one device has none of it', () => {
    const s = newPackItUp({ tier: 1 }, ORDER, 3);
    expect('online' in s).toBe(false);
    expect(s.pieces).toEqual(game().pieces);
    expect(RULES.act(s, { k: 'grab', id: 0, cell: 0, x: 1, y: 1 }, 0)).toBe(s);
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const tier of [1, 3, 5] as const) {
      const ends = playShared(game(tier, tier), RULES, packItUpSeatBot, { sec: 400, seed: tier });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(result(ends[0]!).safe.length).toBeGreaterThan(0);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
