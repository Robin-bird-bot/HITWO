/**
 * Claiming by clicking (59-injuries-slots-and-black-diamond.md, section 8):
 * what a click or tap on a reel or on a hiker's card does, from the rules'
 * state and what's picked. Pure, so it's tested without a screen.
 *
 * - Resources: a lit reel goes to the hiker whose turn it is, at once.
 * - Items, item first: click a reel, then a hiker (as before).
 * - Items, hiker first: click a hiker (a gold ring), then a reel. Clicking
 *   them again, or another hiker, changes the pick.
 * - A hiker with no room can't be picked or given to: their card shakes.
 */
import { canTake, targets, type PackingState } from '../../packing/logic';

/** What's picked and waiting: a reel (item first) or a hiker (hiker first). */
export interface Picks {
  reel: number | null;
  hiker: number | null;
}

export type Claim =
  /** Pack the reel for the hiker now. */
  | { kind: 'take'; reel: number; hiker: number }
  /** Item first: this reel is picked (null: put back). */
  | { kind: 'pickReel'; reel: number | null }
  /** Hiker first: this hiker is picked (null: put back). */
  | { kind: 'pickHiker'; hiker: number | null }
  /** No room in their bag: the card shakes. */
  | { kind: 'full'; hiker: number }
  | { kind: 'none' };

/** The hiker picked first, while they can still take an item (null otherwise). */
export function pickedHiker(s: PackingState, hiker: number | null): number | null {
  return s.step === 'items' && hiker !== null && targets(s).includes(hiker) ? hiker : null;
}

/** A click or tap on a reel (not a drag, not a long-press). */
export function clickReel(s: PackingState, reel: number, picks: Picks): Claim {
  if (!canTake(s, reel)) return { kind: 'none' };
  if (s.step === 'resources') return { kind: 'take', reel, hiker: s.turn };
  const hiker = pickedHiker(s, picks.hiker);
  if (hiker !== null) return { kind: 'take', reel, hiker };
  return { kind: 'pickReel', reel: picks.reel === reel ? null : reel };
}

/** A click or tap on a hiker's card. */
export function clickHiker(s: PackingState, hiker: number, picks: Picks): Claim {
  if (s.step !== 'items' || s.picksLeft <= 0 || !s.seats[hiker]) return { kind: 'none' };
  if (!targets(s).includes(hiker)) return { kind: 'full', hiker };
  if (picks.reel !== null && canTake(s, picks.reel)) {
    return { kind: 'take', reel: picks.reel, hiker };
  }
  return { kind: 'pickHiker', hiker: picks.hiker === hiker ? null : hiker };
}

/** A drag dropped on a hiker who has no room (the card shakes as the item slides back). */
export const dropRefused = (s: PackingState, hiker: number): boolean =>
  s.step === 'items' && s.picksLeft > 0 && !!s.seats[hiker] && !targets(s).includes(hiker);
