/**
 * Pack It Up's demo bot (23-minigames-final.md, section 8): a simple
 * solver that follows the cut the puzzle was made from. Every second or so
 * it turns the next piece to its fit and drops it in, and now and then it
 * drops one a cell off (which doesn't fit, so it tries again).
 *
 * Online it plays for one player (`packItUpSeatBot`): it picks up a piece
 * whose own place in the cut is still free, turns it and puts it there. It
 * leaves alone what the others hold and what they've packed.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { canTake, fits, handOf, type Cell, type PackItUpAct, type PackItUpState } from './logic';

const HOLD_SEC = BALANCE.online.minigames.botHoldSec;
/** Where the seat bot holds a piece (scene units): between the pack and the tray. */
const BOT_AT = { x: 164, y: 60 };

export type PackAction = { kind: 'turn'; id: number } | { kind: 'place'; id: number; at: Cell };

export function packItUpBot(
  s: PackItUpState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): PackAction | null {
  if (s.over || !playing(s.turns)) return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  const p = s.pieces.find((x) => x.at === null && x.id !== s.sacked);
  if (!p) return null;
  if (p.rot !== p.homeRot) {
    mem.next = time + 0.25;
    return { kind: 'turn', id: p.id };
  }
  mem.next = time + 0.8 + nextFloat(rng) * 0.6;
  const off = nextFloat(rng) < 0.12 ? 1 : 0;
  return { kind: 'place', id: p.id, at: { col: p.home.col + off, row: p.home.row } };
}

/** The bot for a player who's gone, in an online hike (88-minigames-online.md, section 1). */
export function packItUpSeatBot(
  s: PackItUpState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): PackItUpAct | null {
  if (!s.online || s.over || !playing(s.turns)) return null;
  const hand = handOf(s, seat);
  const p = hand && s.pieces.find((x) => x.id === hand.id);
  if (hand && p) {
    // What its player was holding when they left goes back.
    if (mem.id !== hand.id) return { k: 'let', id: hand.id };
    if (time < (mem.next as number)) return null;
    mem.next = time + 0.25;
    if (p.rot !== p.homeRot) return { k: 'turn', id: p.id, by: 1 };
    mem.id = undefined;
    mem.next = time + 0.8 + nextFloat(rng) * 0.6;
    return fits(s, p.id, p.home) ? { k: 'put', id: p.id, at: p.home } : { k: 'let', id: p.id };
  }
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  const next = s.pieces.find(
    (x) => x.at === null && canTake(s, x.id, seat) && fits(s, x.id, x.home, x.homeRot),
  );
  if (!next) return null;
  mem.id = next.id;
  mem.next = time + HOLD_SEC;
  return { k: 'grab', id: next.id, cell: 0, ...BOT_AT };
}
