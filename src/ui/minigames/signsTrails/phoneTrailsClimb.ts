/**
 * Trails and Rock Climb on a phone (60-phone-controls.md, sections 8 and
 * 8.9; words from 59-60-game-text.md):
 *
 * - Trails: STEER: BUTTONS · STICK (64-touch-reworks.md, section 10).
 *   BUTTONS, the default, is exactly Pile Dive's and Rafting's: a tall
 *   `◀ STEER` in the left strip (it holds ←) and `STEER ▶` in the right (it
 *   holds →). STICK is today's STEER stick, left and right only (it holds
 *   the arrow keys).
 * - Rock Climb: hold anywhere (or the strip's HOLD) to stop the arrow, let
 *   go to jump; during the jump, tap a hold in your color (HOLD then grabs
 *   the closest, as Space does).
 */
import type { PhoneScheme } from '../phone/scheme';

export const TRAILS_PHONE: PhoneScheme = {
  game: 'trails',
  left: [
    {
      kind: 'button',
      id: 'steerLeft',
      label: '◀\uFE0E STEER',
      size: 'tall',
      key: 'ArrowLeft',
      when: 'buttons',
    },
    { kind: 'stick', id: 'steer', label: 'STEER', keys: true, mode: 'x', when: 'stick' },
  ],
  right: [
    {
      kind: 'button',
      id: 'steerRight',
      label: 'STEER ▶\uFE0E',
      size: 'tall',
      key: 'ArrowRight',
      when: 'buttons',
    },
  ],
  // No `hints`: the game passes its hint live (a comeback has its own words).
};

/** Trails' hint on a phone, by pick (the game passes it live: a comeback has its own words). */
export const TRAILS_PHONE_HINT = 'STICK STEERS · STAY ON THE TRAIL';
export const TRAILS_BUTTONS_HINT = 'HOLD A SIDE TO STEER · STAY ON THE TRAIL';

/**
 * The pop-up's demo in BUTTONS (section 13): the bot aims at an x, as the
 * pointer would; the button on that side lights while the aim is at least
 * [3] units from the hiker, neither inside that.
 */
export function trailsLit(aim: number | null, x: number, band: number): -1 | 0 | 1 {
  if (aim === null) return 0;
  return aim <= x - band ? -1 : aim >= x + band ? 1 : 0;
}

export const ROCK_CLIMB_PHONE: PhoneScheme = {
  game: 'rockClimb',
  right: [{ kind: 'button', id: 'hold', label: 'HOLD' }],
  onGame: [
    { gesture: 'hold', does: 'stop the arrow; let go to jump' },
    { gesture: 'tap', does: 'grab a hold in your color, during the jump' },
  ],
  // Its hint names no key: it keeps its own live words, moved to the left strip.
};
