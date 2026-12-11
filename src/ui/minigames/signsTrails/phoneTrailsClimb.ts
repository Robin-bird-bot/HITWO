/**
 * Trails and Rock Climb on a phone (60-phone-controls.md, sections 8 and
 * 8.9; words from 59-60-game-text.md):
 *
 * - Trails: the STEER stick, left and right only (it holds the arrow keys).
 * - Rock Climb: hold anywhere (or the strip's HOLD) to stop the arrow, let
 *   go to jump; during the jump, tap a hold in your color (HOLD then grabs
 *   the closest, as Space does).
 */
import type { PhoneScheme } from '../phone/scheme';

export const TRAILS_PHONE: PhoneScheme = {
  game: 'trails',
  left: [{ kind: 'stick', id: 'steer', label: 'STEER', keys: true, mode: 'x' }],
};

/** Trails' hint on a phone (the game passes it live: a comeback has its own words). */
export const TRAILS_PHONE_HINT = 'STICK STEERS · STAY ON THE TRAIL';

export const ROCK_CLIMB_PHONE: PhoneScheme = {
  game: 'rockClimb',
  right: [{ kind: 'button', id: 'hold', label: 'HOLD' }],
  onGame: [
    { gesture: 'hold', does: 'stop the arrow; let go to jump' },
    { gesture: 'tap', does: 'grab a hold in your color, during the jump' },
  ],
  // Its hint names no key: it keeps its own live words, moved to the left strip.
};
