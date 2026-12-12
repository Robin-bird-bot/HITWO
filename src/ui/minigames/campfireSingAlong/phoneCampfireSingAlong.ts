/**
 * Campfire Sing-Along on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 *
 * Bigger buttons (63-phone-patch.md, section 13): on a phone the game area
 * splits into three equal thirds, one per lane, each with a big pad along
 * the bottom ([30%] of the height) that shows its lane's mark and lights on
 * a tap. The notes still fall where they do.
 */
import { BALANCE } from '../../../config/balance';
import { SCENE } from '../../../minigames/screen';
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'campfireSingAlong',
  onGame: [{ gesture: 'tap', does: 'tap the lane as the note reaches the fire' }],
  // The game's hint names its keys: the phone's way (Claude's words, section 5).
  hint: 'TAP THE LANE AS EACH NOTE REACHES THE LINE.',
};

/** On a computer a click's lane splits at these scene x (round the lanes at 124, 160, 196). */
const SPLITS = [142, 178] as const;

/** The lane a tap or click at scene x plays: equal thirds on a phone. */
export function laneAt(x: number, phone: boolean): 0 | 1 | 2 {
  if (phone) {
    const third = Math.floor((x / SCENE.width) * 3);
    return third <= 0 ? 0 : third >= 2 ? 2 : 1;
  }
  return x < SPLITS[0] ? 0 : x < SPLITS[1] ? 1 : 2;
}

/** A phone's pad for a lane (scene units): its third, along the bottom [30%]. */
export function padFor(lane: number): { x: number; y: number; w: number; h: number } {
  const w = SCENE.width / 3;
  const h = SCENE.height * BALANCE.phone.bigger.singAlongPad;
  return { x: lane * w, y: SCENE.height - h, w, h };
}
