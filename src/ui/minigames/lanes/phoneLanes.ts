/**
 * The lane games on a phone (60-phone-controls.md, section 8, "Move"; words
 * from 59-60-game-text.md):
 *
 * - Crossing (all four): a swipe hops that way, a tap hops forward.
 * - Train!: the RUN stick runs left and right; pushed up or down past [0.6]
 *   it hops a track, once per push. A swipe up or down hops too.
 * - Rafting: ◀ PADDLE and PADDLE ▶, tall, in the strips; a tap on the left
 *   or right half is a stroke too.
 */
import { BALANCE } from '../../../config/balance';
import type { Way } from '../phone';
import { way4 } from '../phone/playTouch';
import type { PhoneScheme } from '../phone/scheme';
import type { LaneDir } from './useLaneInput';

const PM = BALANCE.phone.move;

export const CROSSING_PHONE: PhoneScheme = {
  game: 'crossing',
  onGame: [
    { gesture: 'swipe', does: 'hop that way' },
    { gesture: 'tap', does: 'hop forward' },
  ],
  // Claude's call: Crossing isn't in the game text's phone hints; its own names keys.
  hint: 'SWIPE TO HOP THAT WAY · TAP TO HOP FORWARD',
};

export const TRAIN_PHONE: PhoneScheme = {
  game: 'train',
  left: [{ kind: 'stick', id: 'run', label: 'RUN', keys: true, mode: 'x' }],
  onGame: [{ gesture: 'swipe', does: 'up or down hops a track' }],
  hint: 'STICK RUNS · PUSH UP OR DOWN TO HOP · GRAB THE GLOWING GEAR',
};

export const RAFTING_PHONE: PhoneScheme = {
  game: 'rafting',
  left: [{ kind: 'button', id: 'left', label: '◀\uFE0E PADDLE', size: 'tall', key: 'ArrowLeft' }],
  right: [
    { kind: 'button', id: 'right', label: 'PADDLE ▶\uFE0E', size: 'tall', key: 'ArrowRight' },
  ],
  onGame: [{ gesture: 'tap', does: 'a stroke on that side' }],
  hint: 'TAP A PADDLE · THE RAFT KEEPS DRIFTING',
};

/**
 * Rafting online (88-minigames-online.md, section 2): a player's own paddle
 * only pushes one way, so only that way's button shows. A tap anywhere is a
 * stroke of it too.
 */
const { left: PADDLE_LEFT, right: PADDLE_RIGHT, ...RAFTING_REST } = RAFTING_PHONE;
export const RAFTING_PHONES: Readonly<Record<-1 | 0 | 1, PhoneScheme>> = {
  [-1]: { ...RAFTING_REST, left: PADDLE_LEFT! },
  0: RAFTING_PHONE,
  1: { ...RAFTING_REST, right: PADDLE_RIGHT! },
};

/** Crossing: a tap hops forward (toward the goal at the top); a swipe hops its way. */
export function crossingHop(gesture: { kind: 'tap' } | { kind: 'swipe'; way: Way }): LaneDir {
  return gesture.kind === 'tap' ? 'up' : (way4(gesture.way) ?? 'up');
}

/**
 * Train!'s hop from the RUN stick, once per push: pushed up or down past
 * [0.6] hops a track (−1 up, 1 down) and waits; it can hop again once the
 * stick comes back under [0.3].
 */
export function stickHop(
  armed: boolean,
  y: number,
  T: { hopPush: number; rearm: number } = PM.train,
): { hop: -1 | 0 | 1; armed: boolean } {
  if (armed && Math.abs(y) >= T.hopPush) return { hop: y < 0 ? -1 : 1, armed: false };
  if (!armed && Math.abs(y) < T.rearm) return { hop: 0, armed: true };
  return { hop: 0, armed };
}
