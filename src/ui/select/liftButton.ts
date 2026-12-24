/**
 * ADD TO PARTY on the lifted card (69-hiker-select-tap-and-drag.md, section
 * 2): the big button between ◂ TURN and TURN ▸, so a hiker can be picked with
 * taps alone. Pure, so the rules are easy to test.
 *
 * | When | Button |
 * | --- | --- |
 * | Not in the party, a spot open | ADD TO PARTY: into the first open spot |
 * | In a spot | TAKE OUT, as the spot's × does |
 * | The party full | PARTY’S FULL, dimmed, with "Take someone out first." |
 * | Pass and play: only the other player has them, their spots full | {PLAYER}’S SPOTS ARE FULL, dimmed |
 * | Kept out by no cloning | "{NAME} IS IN", dimmed (the list card's own words) |
 * | Locked or WIP | no button |
 *
 * The words are in 68-69-game-text.md.
 */
import type { HikerLock } from '../../content/hikerLocks';
import {
  add,
  blocker,
  canPlace,
  firstSpotFor,
  spotOf,
  type Fits,
  type IsOpen,
  type Party,
  type Starts,
} from './selection';

export const ADD_TO_PARTY = 'ADD TO PARTY';
export const TAKE_OUT = 'TAKE OUT';
export const PARTY_FULL = 'PARTY’S FULL';
/** PARTY’S FULL's small line (DM Sans). */
export const TAKE_SOMEONE_OUT = 'Take someone out first.';
/** Pass and play (74-game-text.md): the one player who has the hiker has no empty spot. */
export const spotsFullWords = (player: string): string =>
  `${player.toUpperCase()}’S SPOTS ARE FULL`;

/** A variant kept out by no cloning: who's in the way ("FINN IS IN"), on the list card and the button. */
export const inWayWords = (name: string): string => `${name.toUpperCase()} IS IN`;

/** An empty spot's words: a phone can tap a card too (section 2). */
export const emptySpotWords = (phone: boolean): string =>
  phone ? 'TAP A HIKER, OR DRAG ONE HERE' : 'DRAG A HIKER HERE';

/** What the lifted card's button does, or null for none (Locked and WIP hikers). */
export type LiftButton =
  /** Into `spot`, the first open one. */
  | { kind: 'add'; spot: number }
  /** Out of `spot`. */
  | { kind: 'out'; spot: number }
  /** Every spot taken: dimmed. */
  | { kind: 'full' }
  /** Pass and play: an empty spot, but none whose player has them (`player`, who does): dimmed. */
  | { kind: 'spotsFull'; player: string }
  /** Online (87): another player has them, or another version of them: dimmed. */
  | { kind: 'theirs'; player: string }
  /** Kept out by `by` (a variant, or their base hiker): dimmed. */
  | { kind: 'blocked'; by: string }
  | null;

/** The button for a lifted hiker, given the party now. */
export function liftButtonFor(
  party: Party,
  hikerId: string,
  lock: HikerLock,
  isOpen?: IsOpen,
  fits?: Fits,
  /** Pass and play: the player who has this hiker, for {PLAYER}’S SPOTS ARE FULL. */
  holder?: string,
): LiftButton {
  if (lock !== 'open') return null;
  const at = spotOf(party, hikerId);
  if (at >= 0) return { kind: 'out', spot: at };
  const by = blocker(party, hikerId);
  if (by) return { kind: 'blocked', by };
  if (party.indexOf(null) < 0) return { kind: 'full' };
  const spot = firstSpotFor(party, hikerId, fits);
  if (spot < 0) return holder ? { kind: 'spotsFull', player: holder } : { kind: 'full' };
  return canPlace(party, hikerId, spot, isOpen, fits) ? { kind: 'add', spot } : null;
}

/**
 * The path a lifted card adds its hiker with: with ONE CARD PER PATH on, the
 * card's own path; off, the path tab that's open (the hiker's pick, which the
 * lifted card's tabs already set), so nothing new.
 */
export const pathToAdd = (perPath: boolean, cardStart: string | undefined): string | undefined =>
  perPath ? cardStart : undefined;

/**
 * ADD TO PARTY: the hiker in the first open spot, with the path the lifted
 * card shows. Returns the party, the starts and the spot (null: nothing changed).
 */
export function addFromLift(
  party: Party,
  starts: Starts,
  hikerId: string,
  cardStart: string | undefined,
  perPath: boolean,
  isOpen?: IsOpen,
  fits?: Fits,
): { party: Party; starts: Starts; spot: number | null } {
  const next = add(party, hikerId, isOpen, fits);
  if (next === party) return { party, starts, spot: null };
  const start = pathToAdd(perPath, cardStart);
  return {
    party: next,
    starts: start ? { ...starts, [hikerId]: start } : starts,
    spot: spotOf(next, hikerId),
  };
}
