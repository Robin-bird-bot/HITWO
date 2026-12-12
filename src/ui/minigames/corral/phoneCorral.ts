/**
 * Corral on a phone (60-phone-controls.md, section 8): the WALK stick, four
 * ways like the keys (it holds the arrows, the bigger push wins). A turn
 * pushed a moment early still counts (63-phone-patch.md, section 9.4).
 *
 * MOVE: STICK · SWIPE (64-touch-reworks.md, section 7): with SWIPE, a swipe
 * anywhere (the strips too) keeps the hiker walking that way, as a held key
 * does, and a tap stops them at once. Walking into a corner of the fence
 * they stop there with the way still held; a new swipe moves on. The left
 * strip has the hint only.
 */
import { canStep, hold, type CorralState, type Dir } from '../../../minigames/corral/logic';
import { swipeDir } from '../berryPatch/phoneBerryPatch';
import { earlyWay, NO_TURN, type EarlyTurn } from '../phone/earlyTurn';
import type { Way } from '../phone/gestures';
import type { PhoneScheme } from '../phone/scheme';

export const CORRAL_PHONE: PhoneScheme = {
  game: 'corral',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four', when: 'stick' }],
  onGame: [
    { gesture: 'swipe', does: 'walk that way', when: 'swipe' },
    { gesture: 'tap', does: 'stop', when: 'swipe' },
  ],
  screen: ['swipe'],
  hint: 'STICK WALKS THE FENCE · STEP OFF TO LAY ROPE',
  hints: { swipe: 'SWIPE TO WALK THE FENCE · TAP TO STOP · STEP OFF TO LAY ROPE' },
};

/** SWIPE (64, section 7): a swipe holds its way, as if its key were held; a tap stops at once. */
export function corralSwipe(s: CorralState, way: Way | 'tap'): CorralState {
  if (way === 'tap') return hold(s, null);
  const d: Dir | null = swipeDir(way);
  return d === null ? s : hold(s, d);
}

/** What the phone's input remembers between frames. */
export interface CorralInput {
  turn: EarlyTurn;
  /** The way the hiker walks (the way given, while they can step it), or null. */
  moving: Dir | null;
  /** The way last given to the game: it's given again only when it changes, as a key is. */
  given: Dir | null;
}

export const CORRAL_INPUT: CorralInput = { turn: NO_TURN, moving: null, given: null };

/**
 * Early turns on a phone (63-phone-patch.md, section 9.4): the game is given
 * the way held, or a turn pushed within [0.2 s]. Corral's hiker stands
 * still against a way they can't step, so for a turn that can't be made
 * yet they keep walking (up to [0.2 s] from the push) and turn the moment
 * it opens. Run each frame before the game's tick, and as the stick's ways
 * change.
 */
export function corralEarly(
  s: CorralState,
  input: CorralInput,
  held: Dir | null,
): { state: CorralState; input: CorralInput } {
  const f = earlyWay(input.turn, held, input.moving, s.time, (d) => canStep(s, d));
  const moving = f.way !== null && canStep(s, f.way) ? f.way : null;
  const state = f.way === input.given ? s : hold(s, f.way);
  return { state, input: { turn: f.turn, moving, given: f.way } };
}
