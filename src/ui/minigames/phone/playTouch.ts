/**
 * Small helpers the phone games share (60-phone-controls.md, sections 5, 6
 * and 8.9), on top of the kit:
 *
 * - `usePlayerTouch`: the kit's gestures on the game, only while the
 *   player plays (on the phone layer, not in the pop-up's demo, not while
 *   it counts in).
 * - `usePhoneHintLine`: the game's hint in the phone's words on a phone,
 *   moved to the left strip on the phone layer; whether the scene should
 *   still draw it.
 * - The hold games (section 8.9): holding anywhere on the game, or holding
 *   the strip's button, is the same hold, and lifting the finger lets go.
 *   `holdingNow` and `holdChange` are the plain rule; `useHoldAnywhere`
 *   wires it to the game's fingers and the strip's button.
 */
import {
  useContext,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { useDemoMode } from '../demo';
import { useCountingIn } from '../gameClock';
import type { Way, Way4 } from './gestures';
import { PhoneStoreContext } from './store';
import { useGameGestures, type GameGestures } from './useGameGestures';
import { usePhoneHint, type PhoneInput } from './usePhoneInput';

/** A swipe's way when it's one of the four (games that read four ways only). */
export function way4(way: Way): Way4 | null {
  return way === 'up' || way === 'down' || way === 'left' || way === 'right' ? way : null;
}

/**
 * The kit's gestures on the game while the player plays it on the phone
 * layer (never the demo, nor the count-in). `screen`: a finger on a strip,
 * off its controls, reaches them too (64-touch-reworks.md, section 4).
 * `doubleMs`: the game's own double tap (the ranger stations').
 */
export function usePlayerTouch(
  sceneRef: RefObject<HTMLElement | null>,
  phone: PhoneInput,
  live: boolean,
  gestures: GameGestures,
  ways: 4 | 8 = 4,
  screen = false,
  doubleMs?: number,
): ReturnType<typeof useGameGestures> {
  const demo = useDemoMode();
  const counting = useCountingIn();
  return useGameGestures(sceneRef, gestures, {
    on: phone.on && live && !demo && !counting,
    ways,
    screen,
    ...(doubleMs === undefined ? {} : { doubleMs }),
  });
}

/**
 * The hint line (section 5): the phone's words on a phone (`phoneHint`),
 * else the computer's. On the phone layer it shows at the top of the left
 * strip; `inScene` says whether the scene still draws it (the pop-up's demo
 * and the computer).
 */
export function usePhoneHintLine(
  phone: PhoneInput,
  computerHint: string,
  phoneHint: string,
): { text: string; inScene: boolean } {
  const text = phone.on ? phoneHint : computerHint;
  const moved = usePhoneHint(phone.on ? text : null);
  return { text, inScene: !moved };
}

// --- The hold games (section 8.9) -------------------------------------------

/** Held now: the strip's button, or any finger on the game. */
export function holdingNow(buttonHeld: boolean, fingersOnGame: number): boolean {
  return buttonHeld || fingersOnGame > 0;
}

/** What changed: a press when the first holder comes, a release when the last one goes. */
export function holdChange(was: boolean, now: boolean): 'press' | 'release' | null {
  if (now === was) return null;
  return now ? 'press' : 'release';
}

/** Who started a hold: the strip's button alone, or a finger on the game. */
export function holdFrom(buttonHeld: boolean, fingersOnGame: number): 'button' | 'finger' {
  return buttonHeld && fingersOnGame === 0 ? 'button' : 'finger';
}

/**
 * A hold game on the phone layer: holding anywhere on the game or holding
 * the strip's button (`buttonId`) is one hold, so `onChange(true)` comes
 * when the first finger lands and `onChange(false)` when the last one
 * lifts (or is cancelled). Spread the handlers on the play area. Off (the
 * computer, the demo, `live` false) it gives no handlers and lets go.
 * `onDown` sees every finger that lands on the game (Rock Climb's grab).
 */
export function useHoldAnywhere(
  phone: PhoneInput,
  buttonId: string,
  live: boolean,
  onChange: (held: boolean, from: 'button' | 'finger') => void,
  onDown?: (e: ReactPointerEvent) => void,
): Partial<{
  onPointerDown(e: ReactPointerEvent): void;
  onPointerUp(e: ReactPointerEvent): void;
  onPointerCancel(e: ReactPointerEvent): void;
  onContextMenu(e: ReactPointerEvent | { preventDefault(): void }): void;
}> {
  const store = useContext(PhoneStoreContext);
  const demo = useDemoMode();
  const counting = useCountingIn();
  const on = phone.on && live && !demo && !counting && !!store;
  const fingers = useRef(new Set<number>());
  const was = useRef(false);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  // Re-checks whenever the store changes (the button) or a finger lands or lifts.
  const check = () => {
    const button = !!store?.held(buttonId);
    const now = on && holdingNow(button, fingers.current.size);
    const change = holdChange(was.current, now);
    was.current = now;
    if (change) latest.current(change === 'press', holdFrom(button, fingers.current.size));
  };
  useEffect(() => {
    if (!store || !on) return;
    const stop = store.subscribe(check);
    check();
    return stop;
  });
  // Turned off (the game ended, it went to the next hiker): let go.
  useEffect(() => {
    if (on) return;
    fingers.current.clear();
    if (was.current) {
      was.current = false;
      latest.current(false, 'finger');
    }
  }, [on]);
  if (!on) return {};
  const lift = (e: ReactPointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    check();
  };
  return {
    onPointerDown(e) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      fingers.current.add(e.pointerId);
      onDown?.(e);
      check();
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onContextMenu: (e) => e.preventDefault(),
  };
}
