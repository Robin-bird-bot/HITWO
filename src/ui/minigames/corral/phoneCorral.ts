/**
 * Corral on a phone (60-phone-controls.md, section 8): the WALK stick, four
 * ways like the keys (it holds the arrows, the bigger push wins). The game
 * itself takes no finger. A turn pushed a moment early still counts
 * (63-phone-patch.md, section 9.4).
 */
import { canStep, hold, type CorralState, type Dir } from '../../../minigames/corral/logic';
import { earlyWay, NO_TURN, type EarlyTurn } from '../phone/earlyTurn';
import type { PhoneScheme } from '../phone/scheme';

export const CORRAL_PHONE: PhoneScheme = {
  game: 'corral',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  hint: 'STICK WALKS THE FENCE · STEP OFF TO LAY ROPE',
};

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
