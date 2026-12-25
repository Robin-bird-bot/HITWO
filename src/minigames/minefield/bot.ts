/**
 * Minefield's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): on their hiker's turn it thinks a
 * moment, then mows a square the numbers say is clear, or else the one least
 * likely to be a pile. It trusts the bags, but takes a wrong one off when
 * nothing else is left.
 */
import { BALANCE } from '../../config/balance';
import { pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { around, canPlay, count, type MinefieldAct, type MinefieldState } from './logic';

const ONLINE = BALANCE.online.minigames.minefield;

/** What the open squares say about the shut ones: surely clear, surely a pile, and else how likely one is. */
function read(s: MinefieldState): { clear: number[]; piles: Set<number>; risk: number[] } {
  const piles = new Set<number>();
  const clear = new Set<number>();
  const risk = s.open.map(() => 0);
  const shut = (n: number) => !s.open[n] && !s.flags[n];
  const numbers = s.open.flatMap((o, i) => (o && !s.holes![i] ? [i] : []));
  for (let before = -1; before !== piles.size + clear.size;) {
    before = piles.size + clear.size;
    for (const i of numbers) {
      const near = around(s, i);
      const known = near.filter((n) => s.flags[n] || piles.has(n) || (s.open[n] && s.holes![n]));
      const open = near.filter((n) => shut(n) && !piles.has(n) && !clear.has(n));
      const left = count(s, i) - known.length;
      if (left <= 0) open.forEach((n) => clear.add(n));
      else if (left >= open.length) open.forEach((n) => piles.add(n));
      else for (const n of open) risk[n] = Math.max(risk[n]!, left / open.length);
    }
  }
  return { clear: [...clear], piles, risk };
}

export function minefieldBot(
  s: MinefieldState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): MinefieldAct | null {
  if (!canPlay(s, seat)) {
    mem.at = undefined;
    return null;
  }
  const at = (mem.at as number | undefined) ?? time + ONLINE.botSec;
  mem.at = at;
  if (time < at) return null;
  mem.at = undefined;
  const shut = s.open.flatMap((o, i) => (o || s.flags[i] ? [] : [i]));
  if (!s.holes || !s.open.some(Boolean))
    return shut.length ? { k: 'mow', cell: pick(rng, shut) } : null;
  const { clear, piles, risk } = read(s);
  if (clear.length) return { k: 'mow', cell: pick(rng, clear) };
  // Away from every number, a pile is as likely as anywhere.
  const far = s.holeCount / s.open.length;
  const odds = (i: number) => risk[i]! || far;
  const maybe = shut.filter((i) => !piles.has(i));
  if (maybe.length) {
    const least = Math.min(...maybe.map(odds));
    return {
      k: 'mow',
      cell: pick(
        rng,
        maybe.filter((i) => odds(i) === least),
      ),
    };
  }
  // A bag on a clear square: the field can't be finished until it's off.
  const wrong = s.flags.findIndex((f, i) => f && !s.holes![i]);
  if (wrong >= 0) return { k: 'bag', cell: wrong };
  return shut.length ? { k: 'mow', cell: pick(rng, shut) } : null;
}
