/**
 * Taps, swipes, holds and drags on the game itself (60-phone-controls.md,
 * section 6), in scene units: spread what it returns on the game's play
 * area. Each finger is tracked on its own (`setPointerCapture`); a lifted
 * or cancelled finger ends what it was doing. The thresholds are
 * `BALANCE.phone.gesture` (`classifyGesture` and friends in gestures.ts).
 *
 * `screen` (64-touch-reworks.md, section 4): the gestures are handed to the
 * phone layer too, so a finger on a strip (off its controls) reaches them,
 * at its scene position (x below 0 or above 320).
 *
 * Every finger's place goes through `fromScreen` (63-phone-patch.md, section
 * 16): the samples are in the app's frame, so a swipe is the same way round
 * when the game plays sideways anyway.
 */
import {
  useContext,
  useEffect,
  useRef,
  type DOMAttributes,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { BALANCE } from '../../../config/balance';
import { fromScreen } from '../../app/fromScreen';
import { sceneAt, scenePerPx } from '../sceneCoords';
import { classifyGesture, holdNow, isDoubleTap, swipeNow, type Sample, type Way } from './gestures';
import { PhoneStoreContext, type ScreenTouch } from './store';

export interface ScenePoint {
  x: number;
  y: number;
}

export interface GameGestures {
  /** A quick touch (the first of a double tap too). */
  onTap?(at: ScenePoint): void;
  /** A second tap soon after and close to the first (instead of a second onTap). */
  onDoubleTap?(at: ScenePoint): void;
  /** As soon as a finger has swiped: once per finger, where it landed (`finger`: its pointer id). */
  onSwipe?(way: Way, at: ScenePoint, finger: number): void;
  /** Pressed past [150 ms] without moving (`finger`: which one, its pointer id). */
  onHold?(at: ScenePoint, finger: number): void;
  /** A finger came down (before anything above is known). */
  onDown?(at: ScenePoint, finger: number): void;
  /**
   * Every move of a finger: how far it went since its last move, in scene
   * units, where it is, and how far it is from where it came down (screen px).
   */
  onDrag?(by: ScenePoint, at: ScenePoint, far: number, finger: number): void;
  /** A finger lifted or was cancelled. */
  onUp?(at: ScenePoint, finger: number): void;
}

interface Finger {
  samples: Sample[];
  swiped: boolean;
  held: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

type Handlers = Required<
  Pick<
    DOMAttributes<HTMLElement>,
    'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'
  >
>;

/**
 * Pointer handlers for the game's play area; `on` false (a computer, the
 * demo) gives none. `screen`: a strip's finger reaches them too (section 4).
 * `doubleMs`: a game's own double tap, in place of the usual `doubleMs`
 * (the ranger stations', 64 section 5).
 */
export function useGameGestures(
  sceneRef: RefObject<HTMLElement | null>,
  gestures: GameGestures,
  {
    on = true,
    ways = 4,
    screen = false,
    doubleMs,
  }: { on?: boolean; ways?: 4 | 8; screen?: boolean; doubleMs?: number } = {},
): Partial<Handlers> {
  const fingers = useRef(new Map<number, Finger>());
  const lastTap = useRef<Sample | null>(null);
  const latest = useRef(gestures);
  const store = useContext(PhoneStoreContext);
  // The handlers of the last render while on, for a strip's finger (`screen`).
  const mine = useRef<ScreenTouch | null>(null);
  useEffect(() => {
    latest.current = gestures;
  });
  useEffect(() => {
    const all = fingers.current;
    return () => {
      for (const f of all.values()) if (f.timer) clearTimeout(f.timer);
      all.clear();
    };
  }, []);
  // `screen`: the layer passes a strip's finger on to this render's handlers.
  useEffect(() => {
    if (!store || !screen) return;
    const pass: ScreenTouch = {
      onPointerDown: (e) => mine.current?.onPointerDown?.(e),
      onPointerMove: (e) => mine.current?.onPointerMove?.(e),
      onPointerUp: (e) => mine.current?.onPointerUp?.(e),
      onPointerCancel: (e) => mine.current?.onPointerCancel?.(e),
    };
    store.setScreen(pass);
    return () => {
      if (store.screen() === pass) store.setScreen(null);
    };
  }, [store, screen]);

  /** A sample (in the app's frame) on the scene. */
  const at = (p: Sample) => sceneAt(sceneRef.current, p);
  const perPx = () => scenePerPx(sceneRef.current);
  const end = (e: ReactPointerEvent, lifted: boolean) => {
    const f = fingers.current.get(e.pointerId);
    if (!f) return;
    if (f.timer) clearTimeout(f.timer);
    fingers.current.delete(e.pointerId);
    const last = sampleOf(e);
    const p = at(last);
    const g = lifted ? classifyGesture([...f.samples, last], ways) : null;
    if (g?.kind === 'tap' && !f.held) {
      const tap = f.samples[0]!;
      const G = doubleMs === undefined ? undefined : { ...BALANCE.phone.gesture, doubleMs };
      if (lastTap.current && isDoubleTap(lastTap.current, tap, G)) {
        lastTap.current = null;
        latest.current.onDoubleTap?.(p);
      } else {
        lastTap.current = tap;
        latest.current.onTap?.(p);
      }
    }
    latest.current.onUp?.(p, e.pointerId);
  };

  const handlers: Handlers = {
    onPointerDown(e) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const f: Finger = { samples: [sampleOf(e)], swiped: false, held: false, timer: null };
      fingers.current.set(e.pointerId, f);
      const p = at(f.samples[0]!);
      latest.current.onDown?.(p, e.pointerId);
      // A hold, once it's been pressed long enough without moving.
      // real time: a finger's timing, whatever the game's speed.
      f.timer = setTimeout(() => {
        f.timer = null;
        if (fingers.current.get(e.pointerId) !== f) return;
        if (holdNow(f.samples, performance.now())) {
          f.held = true;
          latest.current.onHold?.(p, e.pointerId);
        }
      }, BALANCE.phone.gesture.holdMs + 1);
    },
    onPointerMove(e) {
      const f = fingers.current.get(e.pointerId);
      if (!f) return;
      const last = f.samples[f.samples.length - 1]!;
      const now = sampleOf(e);
      f.samples.push(now);
      const k = perPx();
      const first = f.samples[0]!;
      latest.current.onDrag?.(
        { x: (now.x - last.x) * k, y: (now.y - last.y) * k },
        at(now),
        Math.hypot(now.x - first.x, now.y - first.y),
        e.pointerId,
      );
      if (!f.swiped) {
        const way = swipeNow(f.samples, ways);
        if (way) {
          f.swiped = true;
          latest.current.onSwipe?.(way, at(f.samples[0]!), e.pointerId);
        }
      }
    },
    onPointerUp: (e) => end(e, true),
    onPointerCancel: (e) => end(e, false),
  };
  useEffect(() => {
    mine.current = on ? handlers : null;
  });
  return on ? handlers : {};
}

// real time: when a finger moved (taps, swipes and holds are in real time).
const sampleOf = (e: { clientX: number; clientY: number }): Sample => ({
  ...fromScreen(e.clientX, e.clientY),
  t: performance.now(),
});
