/**
 * Berry Patch on a phone (60-phone-controls.md, section 8): the WALK stick,
 * four ways like the keys (it holds the arrows, the bigger push wins), and
 * HONEY (it holds E). A turn pushed a moment early still counts
 * (63-phone-patch.md, section 9.4).
 *
 * MOVE: STICK · SWIPE (64-touch-reworks.md, section 7; mock-up
 * `phone-berry-swipe.png`): with SWIPE, a swipe anywhere (the strips too)
 * keeps the hiker walking that way, as a held key does, and a tap stops
 * them at the next tile. A swipe into a hedge is kept (the game's `want`):
 * they carry on and turn at the next opening. HONEY stays a button; the
 * left strip has the hint only.
 */
import {
  steer,
  type BerryMove,
  type BerryPatchState,
  type Dir,
} from '../../../minigames/berryPatch/logic';
import { earlyWay, type EarlyTurn } from '../phone/earlyTurn';
import type { Way } from '../phone/gestures';
import type { PhoneScheme } from '../phone/scheme';

export const BERRY_PATCH_PHONE: PhoneScheme = {
  game: 'berryPatch',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four', when: 'stick' }],
  right: [{ kind: 'button', id: 'honey', label: 'HONEY', key: 'e' }],
  onGame: [
    { gesture: 'swipe', does: 'walk that way', when: 'swipe' },
    { gesture: 'tap', does: 'stop', when: 'swipe' },
  ],
  screen: ['swipe'],
  hint: 'STICK WALKS · ANY BERRY COUNTS FOR ITS COLOR · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
  hints: {
    swipe: 'SWIPE TO WALK · TAP TO STOP · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
  },
};

/** A swipe's way as a maze way (0 up, 1 right, 2 down, 3 left); null for a slant (eight ways only). */
export function swipeDir(way: Way): Dir | null {
  return way === 'up' ? 0 : way === 'right' ? 1 : way === 'down' ? 2 : way === 'left' ? 3 : null;
}

/**
 * SWIPE (64, section 7): a swipe holds its way, as if its key were held
 * (into a hedge it's kept, and the hiker turns at the next opening); a tap
 * lets go, so the hiker stops at the next tile.
 */
export const swipeMove = (way: Way | 'tap'): Exclude<BerryMove, 'drop'> | null =>
  way === 'tap' ? 'stop' : swipeDir(way);

/** The game once a swipe or a tap has done it. */
export function berrySwipe(s: BerryPatchState, way: Way | 'tap'): BerryPatchState {
  const a = swipeMove(way);
  return a === null ? s : steer(s, a === 'stop' ? null : a);
}

/** The way a stick's knob points for a maze way (0 up, 1 right, 2 down, 3 left). */
export const DIR_VECTOR: readonly { x: number; y: number }[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/**
 * Early turns on a phone (63-phone-patch.md, section 9.4): the game is given
 * the way held, or a turn pushed within [0.2 s] (let go, or with the thumb
 * back on the way walked). Berry Patch's own rules then turn the hiker where
 * the path opens, so `canTurn` stays out. Run each frame before the game's
 * tick, and as the stick's ways change.
 */
export function berryEarly(
  s: BerryPatchState,
  turn: EarlyTurn,
  held: Dir | null,
): { state: BerryPatchState; turn: EarlyTurn } {
  const f = earlyWay(turn, held, s.hiker.dir, s.time);
  return { state: f.way === s.want ? s : steer(s, f.way), turn: f.turn };
}
