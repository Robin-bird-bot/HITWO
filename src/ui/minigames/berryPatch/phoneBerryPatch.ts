/**
 * Berry Patch on a phone (60-phone-controls.md, section 8): the WALK stick,
 * four ways like the keys (it holds the arrows, the bigger push wins), and
 * HONEY (it holds E). A turn pushed a moment early still counts
 * (63-phone-patch.md, section 9.4).
 */
import { steer, type BerryPatchState, type Dir } from '../../../minigames/berryPatch/logic';
import { earlyWay, type EarlyTurn } from '../phone/earlyTurn';
import type { PhoneScheme } from '../phone/scheme';

export const BERRY_PATCH_PHONE: PhoneScheme = {
  game: 'berryPatch',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [{ kind: 'button', id: 'honey', label: 'HONEY', key: 'e' }],
  hint: 'STICK WALKS · ANY BERRY COUNTS FOR ITS COLOR · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
};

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
