/**
 * The quick Reaction games on a phone (60-phone-controls.md, section 8,
 * "Reaction and rhythm"; words from 59-60-game-text.md):
 *
 * - Incoming Bike! (§8.4): do what the bubble shows, anywhere on the game:
 *   a swipe, a double tap, or swipes in a row.
 * - Fly Swatter: tap to swat.
 * - Size-Match: its own +, − and LOCK IN buttons, as now.
 * - Trail Blazes: TAP in the right strip, or tap anywhere.
 * - Wrong Turn: ◀ TURN and TURN ▶ in the strips; a tap on the left or right
 *   half turns too.
 * - Fallen Branch (§8.8): ◀ SAW and SAW ▶ in turn, or swipe back and forth
 *   anywhere: each change of direction is a stroke (`strokes`).
 */
import { BALANCE } from '../../../config/balance';
import type { PhoneScheme } from '../phone/scheme';

const PR = BALANCE.phone.reaction;

export const INCOMING_BIKE_PHONE: PhoneScheme = {
  game: 'incomingBike',
  onGame: [
    { gesture: 'swipe', does: 'the bubble’s swipe' },
    { gesture: 'double tap', does: 'the bubble’s target' },
  ],
  hint: 'DO WHAT THE BUBBLE SHOWS BEFORE ITS RING CLOSES',
};

export const FLY_SWATTER_PHONE: PhoneScheme = {
  game: 'flySwatter',
  onGame: [{ gesture: 'tap', does: 'swat there' }],
};

export const SIZE_UP_PHONE: PhoneScheme = {
  game: 'sizeUp',
  onGame: [{ gesture: 'tap', does: 'its own +, − and LOCK IN' }],
};

export const TRAIL_BLAZES_PHONE: PhoneScheme = {
  game: 'trailBlazes',
  right: [{ kind: 'button', id: 'tap', label: 'TAP', key: ' ' }],
  onGame: [{ gesture: 'tap', does: 'tap' }],
};

export const WRONG_TURN_PHONE: PhoneScheme = {
  game: 'wrongTurn',
  left: [{ kind: 'button', id: 'left', label: '◀\uFE0E TURN', key: 'a' }],
  right: [{ kind: 'button', id: 'right', label: 'TURN ▶\uFE0E', key: 'd' }],
  onGame: [{ gesture: 'tap', does: 'turn that way' }],
  hint: 'TURN WITH ◀\uFE0E AND ▶\uFE0E',
};

export const FALLEN_BRANCH_PHONE: PhoneScheme = {
  game: 'fallenBranch',
  left: [{ kind: 'button', id: 'left', label: '◀\uFE0E SAW', key: 'a' }],
  right: [{ kind: 'button', id: 'right', label: 'SAW ▶\uFE0E', key: 'd' }],
  onGame: [{ gesture: 'swipe', does: 'back and forth: a stroke at each change of direction' }],
  hint: "SWIPE BACK AND FORTH IN TIME. CUT EVERYONE'S LOG.",
};

/**
 * Fallen Branch by what a player pulls: both ways, or online, two to a saw
 * (88-minigames-online.md, section 2), only one, so only that button shows.
 */
const { left: SAW_LEFT, right: SAW_RIGHT, ...SAW_REST } = FALLEN_BRANCH_PHONE;
export const FALLEN_BRANCH_PHONES: Readonly<Record<'both' | 'a' | 'd', PhoneScheme>> = {
  both: FALLEN_BRANCH_PHONE,
  a: { ...SAW_REST, left: SAW_LEFT! },
  d: { ...SAW_REST, right: SAW_RIGHT! },
};

/**
 * Fallen Branch's back-and-forth swipe (§8.8): the finger's x, with a
 * stroke each time it turns, once it has come back [10] scene units from
 * the farthest it went the other way (a shake isn't a stroke). Its first
 * stroke comes when it has gone that far either way. Going left is A's
 * stroke (◀ SAW), going right D's (SAW ▶). The game itself says whether a
 * stroke is a slip.
 */
export interface SawSwipe {
  /** The farthest x it went the way it's going (where it landed, to begin with). */
  anchor: number;
  /** The way of its last stroke. */
  dir: 'a' | 'd' | null;
  /** Whether it has made a stroke yet (a finger that never did is a tap). */
  moved: boolean;
}

export const sawSwipeAt = (x: number): SawSwipe => ({ anchor: x, dir: null, moved: false });

export function sawSwipe(
  sw: SawSwipe,
  x: number,
  far: number = PR.fallenBranch.strokeTravel,
): { swipe: SawSwipe; stroke: 'a' | 'd' | null } {
  const go = (key: 'a' | 'd') => ({ swipe: { anchor: x, dir: key, moved: true }, stroke: key });
  if (sw.dir === 'd') {
    if (x > sw.anchor) return { swipe: { ...sw, anchor: x }, stroke: null };
    return sw.anchor - x >= far ? go('a') : { swipe: sw, stroke: null };
  }
  if (sw.dir === 'a') {
    if (x < sw.anchor) return { swipe: { ...sw, anchor: x }, stroke: null };
    return x - sw.anchor >= far ? go('d') : { swipe: sw, stroke: null };
  }
  if (x - sw.anchor >= far) return go('d');
  if (sw.anchor - x >= far) return go('a');
  return { swipe: sw, stroke: null };
}
