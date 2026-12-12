/**
 * Floor Is Lava on a phone: its scheme, and MOVE: TOUCH · STICK.
 *
 * TOUCH (64-touch-reworks.md, section 9; mock-up phone-lava-touch.png), the
 * default:
 *
 * - **Run:** a finger held anywhere on the left half of the screen runs
 *   left, on the right half right, from the moment it lands. The halves are
 *   split at the screen's middle (the scene's, x 160) and include the strips
 *   (`screen`). With two fingers down the newest wins; lifting them all stops.
 * - **Jump:** a swipe up, up-left or up-right (of eight ways) jumps. The
 *   hiker leans the swipe's way until they land: up-left holds ←, up-right
 *   holds →; straight up runs by whatever side a finger holds, or none. After
 *   landing, a finger still down runs by its side again. The game's
 *   early-press and just-off-the-ledge help work as for Space (`jump`).
 *   Swipes down or sideways do nothing; a hold carries on.
 * - **Throw (from Tier II):** a double tap on the game throws a rock at that
 *   spot, as a tap does in STICK. Taps on the strips don't throw.
 * - **The strips:** a tall faint pad each side, `◀` and `▶` (the game
 *   text's words, not the mock-up's HOLD), lit while the hiker runs that way.
 *
 * STICK is today's (60-phone-controls.md, sections 8 and 8.7): the RUN stick
 * (left and right: it holds ← and →), JUMP (Space), and from Tier II a tap on
 * the game throws a rock there at once.
 *
 * The TOUCH rules are plain functions of the fingers and the game (no DOM):
 * the component keeps a `LavaTouch` and steers by `touchDir`.
 */
import { BALANCE } from '../../../config/balance';
import { throwsAt, type FloorIsLavaState } from '../../../minigames/floorIsLava/logic';
import { SCENE } from '../../../minigames/screen';
import type { Tier } from '../../../minigames/types';
import type { Way } from '../phone/gestures';
import { inScene } from '../phone/screenTouch';
import type { PhoneScheme } from '../phone/scheme';

export const FLOOR_IS_LAVA_PHONE: PhoneScheme = {
  game: 'floorIsLava',
  left: [
    { kind: 'pad', id: 'padLeft', label: '◀︎', when: 'touch' },
    { kind: 'stick', id: 'run', label: 'RUN', keys: true, mode: 'x', when: 'stick' },
  ],
  right: [
    { kind: 'pad', id: 'padRight', label: '▶︎', when: 'touch' },
    { kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ', when: 'stick' },
  ],
  onGame: [
    { gesture: 'hold', does: 'run that way (either half, the strips too)', when: 'touch' },
    { gesture: 'swipe', does: 'jump that way', when: 'touch' },
    { gesture: 'double tap', does: 'throw a rock there (from Tier II)', when: 'touch' },
    { gesture: 'tap', does: 'throw a rock there (from Tier II)', when: 'stick' },
  ],
  screen: ['touch'],
};

/** The hint on a phone (the game text's), by pick; Tier I has no rocks. */
export const FLOOR_IS_LAVA_HINT = {
  rocks: 'STICK RUNS · JUMP · TAP TO THROW A ROCK',
  noRocks: 'STICK RUNS · JUMP · REACH THE RIM BEFORE THE LAVA CATCHES YOU',
  touch: {
    rocks: 'HOLD A SIDE TO RUN · SWIPE UP TO JUMP THAT WAY · TAP TWICE TO THROW',
    noRocks:
      'HOLD A SIDE TO RUN · SWIPE UP TO JUMP THAT WAY · REACH THE RIM BEFORE THE LAVA CATCHES YOU',
  },
} as const;

/** The phone hint for this pick, with rocks to throw (from Tier II) or not. */
export function lavaHint(choice: string, rocks: boolean): string {
  const words = choice === 'touch' ? FLOOR_IS_LAVA_HINT.touch : FLOOR_IS_LAVA_HINT;
  return rocks ? words.rocks : words.noRocks;
}

// --- TOUCH ------------------------------------------------------------------

/** A finger down, by its pointer id, and where it is now (scene x; a strip's is below 0 or above 320). */
interface LavaFinger {
  id: number;
  x: number;
}

export interface LavaTouch {
  /** The fingers down, oldest first: the newest decides the way. */
  fingers: readonly LavaFinger[];
  /** A jump's lean (up-left ←, up-right →) until the hiker lands, or none. */
  lean: -1 | 1 | null;
}

export const NO_TOUCH: LavaTouch = { fingers: [], lean: null };

/** Which half a point is on: left of the screen's middle runs left (−1), else right (1). */
export const sideOf = (x: number): -1 | 1 => (x < SCENE.width / 2 ? -1 : 1);

/** A finger lands: it runs its way at once. */
export function fingerDown(t: LavaTouch, id: number, x: number): LavaTouch {
  return { ...t, fingers: [...t.fingers.filter((f) => f.id !== id), { id, x }] };
}

/** A finger moves: its half is where it is now. */
export function fingerMove(t: LavaTouch, id: number, x: number): LavaTouch {
  if (!t.fingers.some((f) => f.id === id && f.x !== x)) return t;
  return { ...t, fingers: t.fingers.map((f) => (f.id === id ? { id, x } : f)) };
}

/** A finger lifts (or is cancelled). */
export function fingerUp(t: LavaTouch, id: number): LavaTouch {
  if (!t.fingers.some((f) => f.id === id)) return t;
  return { ...t, fingers: t.fingers.filter((f) => f.id !== id) };
}

/**
 * A swipe: up, up-left or up-right jumps (true), leaning ← or → until the
 * hiker lands; straight up leans no way (a finger's side runs). Down or
 * sideways: nothing.
 */
export function swipeJump(t: LavaTouch, way: Way): { touch: LavaTouch; jump: boolean } {
  if (way === 'up') return { touch: { ...t, lean: null }, jump: true };
  if (way === 'up-left') return { touch: { ...t, lean: -1 }, jump: true };
  if (way === 'up-right') return { touch: { ...t, lean: 1 }, jump: true };
  return { touch: t, jump: false };
}

/** The way the hiker runs now: a jump's lean, else the newest finger's half, else none. */
export function touchDir(t: LavaTouch): -1 | 0 | 1 {
  if (t.lean !== null) return t.lean;
  const newest = t.fingers[t.fingers.length - 1];
  return newest ? sideOf(newest.x) : 0;
}

/**
 * Is a jump still to come? Pressed within the game's early-press time
 * (`bufferSec`), it fires once the hiker can (on a ledge, or just off one).
 */
const jumpWaiting = (s: Pick<FloorIsLavaState, 'turnTime' | 'jumpAt'>): boolean =>
  s.turnTime - s.jumpAt <= BALANCE.minigames.floorIsLava.bufferSec;

/**
 * After each frame: the lean ends once the hiker is on a ledge with no jump
 * waiting (they landed), or the climb ended (the rim, the lava). A swipe on
 * a ledge leaves its jump waiting for the next frame, so the lean lasts
 * through it.
 */
export function landed(
  t: LavaTouch,
  s: Pick<FloorIsLavaState, 'on' | 'turnTime' | 'jumpAt' | 'stage'>,
): LavaTouch {
  if (t.lean === null) return t;
  const down = s.stage !== 'climb' || (s.on >= 0 && !jumpWaiting(s));
  return down ? { ...t, lean: null } : t;
}

/** A double tap throws a rock there: from Tier II, and only on the game (not on a strip). */
export const touchThrows = (tier: Tier, at: { x: number; y: number }): boolean =>
  throwsAt(tier) && inScene(at);
