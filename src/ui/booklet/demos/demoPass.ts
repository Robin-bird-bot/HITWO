/**
 * The booklet's made-up trail pass (81-booklet-second-edition.md, section 7,
 * `unlock` and `pass`): built like a new pass and kept in the demo's own
 * state, so a pack opened here changes nothing on a real one.
 */
import { collectRepeat, keepHikers, ripPack, type KeptPack } from '../../../store/packOpening';
import { emptyPassList, makePass, type TrailPass } from '../../../store/passes';
import type { PackKeeper } from '../../shop/opening/PackRip';
import type { ShopApi } from '../../shop/shopContext';

const MADE_UP = '2026-12-01T12:00:00.000Z';

/** A new pass, as Who's Hiking? fills one out. */
export function madeUpPass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Finn', color: 'green', favorite: 'finn' },
    { now: MADE_UP, rand: () => 0.5 },
  );
  if (!made.ok) throw new Error('The booklet’s pass has no name.');
  return made.pass;
}

/** The pack the demo opens, and the made-up pass it's on, with the pure rules that keep it. */
export function packTable(rand: () => number, onKept: (kept: KeptPack) => void) {
  let pass: TrailPass = { ...madeUpPass(), unopened: [{ pack: 'randomHiker' }] };
  const keeper: PackKeeper = {
    ripPack(_, index, inner) {
      const out = ripPack(pass, index, rand, inner);
      if (out) pass = out.pass;
      return out;
    },
    collectRepeat(_, index, id) {
      const out = collectRepeat(pass, index, id);
      if (out) pass = out.pass;
      return out;
    },
    keepHikers(_, index, chosen) {
      const out = keepHikers(pass, index, chosen);
      if (out) {
        pass = out.pass;
        onKept(out);
      }
      return out;
    },
  };
  /** No shop round it: no wallet for a repeat's caps to fly to, and nothing to buy. */
  const shop: ShopApi = {
    pass,
    buy: () => undefined,
    asking: null,
    answer: () => undefined,
    flyKey: () => undefined,
    hold: () => undefined,
    fly: () => undefined,
    opening: 0,
    openPack: () => undefined,
  };
  return { passId: pass.id, keeper, shop };
}
