/**
 * The TrailMate's STOP (49-tutorial-gallery-and-rewards.md, section 2): only
 * in test mode (the Gallery), and only while a game plays. In a hike the side
 * buttons stay decoration.
 */
import { BALANCE } from '../../config/balance';

/** Where the minigame flow is: the pop-up, turning, playing, or turning back. */
export type FlowStage = 'popup' | 'turning' | 'playing' | 'returning';

export function stopFor(
  testMode: boolean,
  stage: FlowStage,
  onStop: (() => void) | undefined,
): { onStop: () => void } | Record<string, never> {
  return testMode && onStop && stage === 'playing' ? { onStop } : {};
}

/** One of the TrailMate's side buttons while a practice plays: its name under it, always showing. */
export interface SideButton {
  label: string;
  /** Null: it's dark, and does nothing. */
  onPress: (() => void) | null;
  /** It pulses: everyone else is READY (97-co-op-changes.md, section 4.1). */
  glow?: boolean;
}

/** Turned sideways, `top` and `bottom` are the device's left and right buttons. */
export interface SideButtons {
  /** Null: that button's dark (watching someone's practice has only BACK). */
  top: SideButton | null;
  bottom: SideButton;
  /** Practices left, for a phone's line above the hint; null is no limit. */
  left: number | null;
  /** Online: who watches, or whose practice this is. */
  says?: PracticeSays | undefined;
}

/** A player's name, in their color. */
export interface NamedPlayer {
  name: string;
  /** Their color's still shade. */
  color: string;
}

/** What an online practice's strip says besides (97-co-op-changes.md, section 4.2). */
export interface PracticeSays {
  /** Who's watching this practice. */
  watchers?: readonly NamedPlayer[];
  /** This one is theirs: this player's only watching. */
  watching?: NamedPlayer;
  /** The game has started for everyone. */
  starting?: boolean;
}

/**
 * PLAY and the game's end (63-phone-patch.md, section 8). On a computer, PLAY
 * turns the TrailMate (`turning` for [0.7 s]) before the game plays, and the
 * end turns it back (`returning`, [0.5 s]). A phone has no TrailMate to turn,
 * so it goes straight to `playing`, and straight back to the pop-up: nothing
 * waits on an empty layer or a dimmed sheet.
 */
export function flowSteps(phone: boolean): {
  /** Where PLAY goes now, and after how long (ms) it's `playing` (0: it already is). */
  play: FlowStage;
  playingAfterMs: number;
  /** Where the end goes now, and after how long (ms) the pop-up is back (0: it already is). */
  end: FlowStage;
  popupAfterMs: number;
} {
  const G = BALANCE.minigames.gps;
  return phone
    ? { play: 'playing', playingAfterMs: 0, end: 'popup', popupAfterMs: 0 }
    : { play: 'turning', playingAfterMs: G.turnMs, end: 'returning', popupAfterMs: G.returnMs };
}
