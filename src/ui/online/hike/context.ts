/**
 * What the online hike's pieces on the game screen share (87-online-co-op.md,
 * section 6): who's away, and what a press on the players bar, END and LEAVE
 * HIKE do. None outside an online hike.
 */
import { createContext } from 'react';
import type { PlayerChip } from '../trail';

export interface OnlineHikeView {
  /** The seats whose link is lost. */
  away: readonly number[];
  /** The host: a tap on another player's chip (a nudge, or what to do about a lost one). */
  onChip?(chip: PlayerChip): void;
  /** END: the phase is over once every player has pressed it. */
  onEnd(): void;
  /** A joiner: LEAVE HIKE, in the game menu. */
  onLeave?(): void;
  /** Whole seconds left on the TURN TIMER, or null with none running. */
  secs: number | null;
}

export const OnlineHikeContext = createContext<OnlineHikeView | null>(null);
