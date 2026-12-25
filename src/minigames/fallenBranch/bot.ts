/**
 * Fallen Branch's demo bot (docs/design/30-quick-minigames.md, section 3): it
 * strokes at the zone's middle tempo, give or take a little, slips now and
 * then, and slows for a knot a moment late.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { knotNow, sawOf, viewOf, zoneNow, type FallenBranchState, type SawKey } from './logic';

const F = BALANCE.minigames.fallenBranch;
const BOT = F.bot;
const ONLINE = BALANCE.online.minigames.fallenBranch;

export function fallenBranchBot(
  s: FallenBranchState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): SawKey | null {
  if (s.over) return null;
  // It notices a knot a moment late.
  const knot = knotNow(s);
  if (knot && mem.knot !== knot.at) {
    mem.knot = knot.at;
    mem.knotSeen = time + BOT.knotLateSec;
  }
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  const [lo, hi] = zoneNow(s);
  const late = knot && time < (mem.knotSeen as number);
  const mid = (lo + hi) / 2 - (late ? F.knot.slowerSec : 0);
  mem.next = time + mid * (1 + (nextFloat(rng) * 2 - 1) * BOT.jitter);
  const other: SawKey = s.lastKey === 'a' ? 'd' : 'a';
  if (s.lastKey && nextFloat(rng) < BOT.slipChance) return s.lastKey;
  return other;
}

/**
 * Online, for a player who's gone: alone at their saw it saws as above. At a
 * saw for two it waits for the other's pull, then pulls back a beat later.
 */
export function fallenBranchSeatBot(
  s: FallenBranchState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): SawKey | null {
  const saw = sawOf(s, seat);
  if (!saw) return null;
  const v = viewOf(s, saw);
  const own = saw.pulls[seat]!;
  if (own === 'both') return fallenBranchBot(v, mem, rng, time);
  if (v.over || v.time < v.boundUntil) return null;
  // The last stroke it has seen, and when it pulls after it.
  const seen = `${v.lastKey}|${v.lastAt}|${v.boundUntil}`;
  if (mem.seen !== seen) {
    mem.seen = seen;
    const [lo, hi] = zoneNow(v);
    const beat = ((lo + hi) / 2) * (1 + (nextFloat(rng) * 2 - 1) * BOT.jitter);
    const slips = nextFloat(rng) < BOT.slipChance;
    if (v.lastKey === null) mem.at = v.time + (own === 'a' ? beat : ONLINE.waitSec);
    // Its own pull was the last: it waits for the other, but for a slip now and then.
    else if (v.lastKey === own) mem.at = slips ? v.time + beat : Infinity;
    else mem.at = v.lastAt! + beat;
  }
  if (v.time < (mem.at as number)) return null;
  mem.at = Infinity;
  return own;
}
