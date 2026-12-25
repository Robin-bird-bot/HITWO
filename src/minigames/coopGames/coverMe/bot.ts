/**
 * Cover Me!'s bot (89-co-op-games.md, sections 2 and 11): it plays for a
 * player who's gone, and for everyone in the pop-up's demo. A picker goes to
 * the nearest bush with berries on it and steps out of a dive's way; a
 * slingshot leads the wasp that's nearest to stinging, and doesn't always hit.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import { toward8, type Spot, type Way } from '../walk';
import {
  pickerAt,
  ready,
  shooterAt,
  type CoverAct,
  type CoverState,
  type Picker,
  type Wasp,
} from './logic';

const CM = BALANCE.coopGames.coverMe;
const far = (a: Spot, b: Spot): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** Out of a dive's way: across it, to the side they're already on. */
function dodge(s: CoverState, p: Picker, me: number): Way[] | null {
  for (const w of s.wasps) {
    if (w.mode !== 'dive' || w.after !== me || far(w, p) > 44) continue;
    const speed = Math.sqrt(w.vx * w.vx + w.vy * w.vy) || 1;
    const [ux, uy] = [w.vx / speed, w.vy / speed];
    const [dx, dy] = [p.x - w.x, p.y - w.y];
    if (dx * ux + dy * uy < 0) continue;
    const across = dx * -uy + dy * ux;
    if (Math.abs(across) > 14) continue;
    const side = across >= 0 ? 1 : -1;
    return toward8(p, { x: p.x - uy * side * 20, y: p.y + ux * side * 20 });
  }
  return null;
}

export const coverBot: CoopBot<CoverState, CoverAct> = (s, place, memory, rng, time) => {
  const mem = memory as { next?: number; bush?: number; seen?: number; quick?: boolean };
  if (s.end || time < (mem.next ?? 0.4)) return null;

  const shooter = shooterAt(place);
  if (shooter !== null) {
    if (!ready(s, shooter)) return null;
    const me = s.shooters[shooter]!;
    const near = (w: Wasp) => far(w, s.pickers[w.after]!) - (w.mode === 'dive' ? 30 : 0);
    const [w] = s.wasps
      .filter((o) => o.mode !== 'away' && o.y > 24 && o.x > 4 && o.x < 316)
      .filter((o) => !s.cones.some((c) => far(c.to, o) < 16 && o.left < 2))
      .sort((a, b) => near(a) - near(b));
    if (!w) return null;
    mem.next = time + CM.bot.fireSec + nextFloat(rng) * CM.bot.fireMore;
    // Ahead of it, as far as it goes while the pinecone flies.
    const sec = far(me, w) / CM.coneSpeed;
    const miss = () => (nextFloat(rng) - 0.5) * 2 * CM.bot.miss;
    return { k: 'fire', x: w.x + w.vx * sec + miss(), y: w.y + w.vy * sec + miss() };
  }

  const i = pickerAt(place)!;
  const p = s.pickers[i]!;
  mem.next = time + 0.1;
  const hold = (ways: Way[]): CoverAct | null =>
    ways.join() === p.held.join() ? null : { k: 'hold', ways };
  // They notice most dives, not all.
  const dive = s.wasps.find((w) => w.mode === 'dive' && w.after === i);
  if (dive && mem.seen !== dive.id * 1000 + Math.round(dive.since * 10)) {
    mem.seen = dive.id * 1000 + Math.round(dive.since * 10);
    mem.quick = nextFloat(rng) < CM.bot.dodges;
  }
  const out = dive && mem.quick ? dodge(s, p, i) : null;
  if (out) return hold(out);

  // Two at one bush: the first of them stays.
  const taken = s.pickers.flatMap((o, k) =>
    k !== i && o.bush !== null && (k < i || o.bush !== p.bush) ? [o.bush] : [],
  );
  const now = mem.bush === undefined ? undefined : s.bushes[mem.bush];
  if (!now || now.berries <= 0 || taken.includes(mem.bush!)) {
    const [best] = s.bushes
      .map((b, k) => ({ b, k }))
      .filter(({ b, k }) => b.berries > 0 && !taken.includes(k))
      .sort((a, b) => far(a.b, p) - a.b.berries * 8 - (far(b.b, p) - b.b.berries * 8));
    if (!best) return hold([]);
    mem.bush = best.k;
  }
  const bush = s.bushes[mem.bush!]!;
  return hold(far(p, bush) <= CM.reach - 1.5 ? [] : toward8(p, bush));
};
