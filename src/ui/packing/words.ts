/** The packing screen's shared words. */
import { BALANCE } from '../../config/balance';
import { picksFor, type KitPicks, type PackType, type PackingState } from '../../packing/logic';

const P = BALANCE.packing;

export const TYPE_LABEL: Readonly<Record<PackType, string>> = {
  tool: 'TOOL',
  food: 'FOOD',
  clothes: 'CLOTHES',
  shelter: 'SHELTER',
};

/** A reel's tier after its type: "TOOL · II", "TOOL · III" (39-phase-12c.md, section 25). */
/** The paytable row of the cap bonus, under the 3 bundle rows (41-phase-12d.md, section 8). */
export const CAP_ROW = 3;

export const TIER_SUFFIX: Readonly<Record<1 | 2 | 3, string>> = { 1: '', 2: ' · II', 3: ' · III' };

/**
 * The plate's sum (54-game-text.md, "The packing machine"): the usual one,
 * Easy's extra item, or Black Diamond's most.
 */
export function picksLine(n: number, kit?: KitPicks): string {
  const sum = `${P.picks.base} + ${P.picks.perHiker} PER HIKER`;
  const total = picksFor(n, 0, kit);
  const level = kit?.level?.toUpperCase() ?? '';
  if (kit?.max != null) return `${sum}, AT MOST ${kit.max} ON ${level} = ${total} ITEMS`;
  if (kit?.add) return `${sum} + ${kit.add} ON ${level} = ${total} ITEMS`;
  return `${sum} = ${total} ITEMS`;
}

/** The plate's words: what's still owed. */
export function owedWords(state: PackingState): { big: string; small: string } {
  const n = state.seats.length;
  if (state.step === 'items') {
    return {
      big: state.picksLeft > 0 ? `TAKE ${state.picksLeft} MORE` : 'ALL PACKED',
      small: picksLine(n, state.kit),
    };
  }
  if (state.step === 'resources') {
    const all = state.packs.every((p) => p.bundles.length >= P.bundlesEach);
    const left = P.bundlesEach - (state.packs[state.turn]?.bundles.length ?? 0);
    return {
      big: all ? 'ALL SET' : `TAKE ${Math.max(0, left)} MORE`,
      small: `${state.seats[state.turn]?.name.toUpperCase() ?? ''} · BUNDLES GO HERE`,
    };
  }
  return { big: 'READY', small: 'HAPPY TRAILS' };
}
