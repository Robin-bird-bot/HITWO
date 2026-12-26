/**
 * What's lost in the maze (97-co-op-changes.md, section 9): each hiker's own
 * things, in their color, and a pale one that's anyone's. Pure, and the same
 * on every device.
 */
import { BALANCE } from '../../../config/balance';
import { int, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import { distances, isPath } from '../grid';
import { samePlace, type Spot } from '../walk';
import type { Garden } from './garden';

const LM = BALANCE.coopGames.lostMaze;

export type FindKind = 'lantern' | 'hat' | 'map';
export const FIND_KINDS: readonly FindKind[] = ['lantern', 'hat', 'map'];
export interface Find extends Spot {
  kind: FindKind;
  /** Whose it is, by place; null: the wild one, anyone's. */
  of: number | null;
  /** Who picked it up, by place, and when (s). */
  by: number | null;
  at: number;
}

/** How many wild ones there are. */
export const wildFor = (players: number): number =>
  players >= LM.finds.moreWildFrom ? LM.finds.wild + 1 : LM.finds.wild;

/**
 * Spread over the paths: a hiker's own are a good way from their gate, the
 * wild ones from everyone's, and none are by the fountain or on a landmark.
 */
export function makeFinds(m: Garden, tier: Tier, rng: RngState): Find[] {
  const cells: Spot[] = [];
  for (let y = 1; y < m.h; y += 2)
    for (let x = 1; x < m.w; x += 2) if (isPath(m, x, y)) cells.push({ x, y });
  const across = (p: Spot, q: Spot) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
  const free = cells.filter(
    (p) => across(p, m.fountain) > 2 && !m.marks.some((k) => samePlace(k, p)),
  );
  const steps = m.gates.map((g) => distances(m, [g]));
  const out: Find[] = [];
  const put = (of: number | null) => {
    const from = of === null ? steps : [steps[of]!];
    const away = (p: Spot) => Math.min(...from.map((d) => d[p.y]![p.x]!));
    // The rules loosen until something fits: a small maze is soon full.
    for (let k = 0; k < 8; k++) {
      const loose = 1 - k / 8;
      const could = free.filter(
        (p) =>
          away(p) >= LM.finds.fromGate * loose &&
          out.every((o) => across(o, p) >= Math.max(1, LM.finds.apart * loose)),
      );
      if (!could.length) continue;
      const at = shuffle(rng, could)[0]!;
      const kind = FIND_KINDS[int(rng, 0, FIND_KINDS.length - 1)]!;
      out.push({ ...at, kind, of, by: null, at: 0 });
      return;
    }
  };
  // A round at a time, so nobody's are all put down last.
  for (let n = 0; n < LM.tiers[tier].finds; n++) m.gates.forEach((_, place) => put(place));
  for (let n = 0; n < wildFor(m.gates.length); n++) put(null);
  return out;
}
