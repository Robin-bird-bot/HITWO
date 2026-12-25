/**
 * Pieces in hand in a shared puzzle (88-minigames-online.md, section 6): each
 * player holds one at a time, and a piece someone's holding is theirs until
 * they let go. Picture Puzzle, Cracked Pots and Pack It Up. Pure.
 */

/** The piece in a player's hand. A game adds where it is, and so on. */
export interface InHand {
  id: number;
}
/** Each player's (their seat) piece in hand, if they have one. */
export type Hands<H extends InHand> = Readonly<Record<number, H>>;

/** Whose hand a piece is in (their seat), or null. */
export function holderOf(hands: Hands<InHand>, id: number): number | null {
  for (const [seat, h] of Object.entries(hands)) if (h.id === id) return Number(seat);
  return null;
}

/** Whether another player is holding a piece. */
export function heldByOther(hands: Hands<InHand>, id: number, seat: number): boolean {
  const who = holderOf(hands, id);
  return who !== null && who !== seat;
}

/** Puts a piece in a player's hand (in place of the one they had), or takes it out. */
export function withHand<H extends InHand>(hands: Hands<H>, seat: number, h: H | null): Hands<H> {
  const out = { ...hands };
  if (h) out[seat] = h;
  else delete out[seat];
  return out;
}
