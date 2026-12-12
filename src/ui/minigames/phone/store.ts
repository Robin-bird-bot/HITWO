/**
 * What the phone's controls hold now (60-phone-controls.md, section 6): one
 * store per phone layer (and one for the pop-up's demo), shared by the
 * strips that draw the controls and the game that reads them. No React, no
 * DOM: the controls write it, the game reads it in its frame loop, and the
 * strips re-render when it changes.
 */
import { createContext, useSyncExternalStore, type PointerEvent } from 'react';
import type { MinigameHiker } from '../../../minigames/types';
import { BALANCE } from '../../../config/balance';
import { grab, holding, letGo, NO_FINGERS, type Fingers, type Way } from './gestures';
import type { PhoneScheme } from './scheme';
import { STICK_STILL, type StickVector } from './stickMath';

/** A stick now, and whether it has been touched since the game began. */
export interface StickState extends StickVector {
  used: boolean;
}

/** A button's look set by the game: lit (the thing to press now), or its word changed (HIDE). */
export interface PhoneLook {
  lit?: boolean;
  label?: string;
}

/**
 * The game's own gestures, for a finger on a strip that reaches the game
 * (`screen`, 64-touch-reworks.md, section 4): `useGameGestures` hands them
 * over, and the strips pass such a finger's events on to them.
 */
export interface ScreenTouch {
  onPointerDown?(e: PointerEvent<HTMLElement>): void;
  onPointerMove?(e: PointerEvent<HTMLElement>): void;
  onPointerUp?(e: PointerEvent<HTMLElement>): void;
  onPointerCancel?(e: PointerEvent<HTMLElement>): void;
}

/**
 * What the pop-up's demo shows of the bot's input beyond a knob or a lit
 * button (64-touch-reworks.md, section 13), in scene units: a tap ring
 * where it taps (TAP, a throw), a short swipe arrow where it swipes (SWIPE,
 * a jump in TOUCH).
 */
export type DemoMark =
  { kind: 'tap'; x: number; y: number } | { kind: 'swipe'; x: number; y: number; way: Way };

/** A mark the demo shows, with its own id (each one shows once, then fades). */
export interface ShownMark {
  id: number;
  mark: DemoMark;
}

/** Whose color the sticks' knobs are drawn in. */
export type KnobHiker = Pick<MinigameHiker, 'color' | 'colorId'>;

export interface PhoneStore {
  /** The pop-up's demo: the bot's inputs are shown, never a player's. */
  readonly demo: boolean;
  subscribe(listener: () => void): () => void;
  /** Goes up at every change the strips show. */
  version(): number;

  scheme(): PhoneScheme | null;
  setScheme(scheme: PhoneScheme | null): void;
  active(): KnobHiker | null;
  setActive(hiker: KnobHiker | null): void;
  hint(): string | null;
  setHint(hint: string | null): void;

  stick(id: string): StickState;
  setStick(id: string, v: StickVector): void;
  /** A finger lands on a control: false when another finger has it. */
  grab(pointerId: number, control: string): boolean;
  /** A finger lifts or is cancelled: the control it let go of, if any. */
  letGo(pointerId: number): string | null;
  held(id: string): boolean;
  toggle(id: string): number;
  setToggle(id: string, half: number): void;
  /** A tap on the game used the toggle: its lit half, and it springs back to the top one. */
  takeToggle(id: string): number;
  look(id: string): PhoneLook;
  setLook(id: string, look: PhoneLook): void;
  /** The game's gestures a strip's finger reaches (`screen`), or none. Nothing redraws for it. */
  screen(): ScreenTouch | null;
  setScreen(touch: ScreenTouch | null): void;
  /**
   * Screen px a scene unit, as the phone layer draws the game (1.55 on an
   * iPhone 15; 0 until the layer says). The pieces' lift and pick
   * (64-touch-reworks.md, section 11) turn screen px into scene units with it.
   */
  unitPx(): number;
  /** The layer (or the pop-up, for its demo) says it as it lays the game out. Nothing redraws for it. */
  setUnitPx(px: number): void;
  /** The demo's taps and swipes, the newest last: at most [4], each fading on its own. */
  marks(): readonly ShownMark[];
  addMark(mark: DemoMark): void;
  /** The demo's finger held on the game (DRAG: the rake's head), or none (scene units). */
  finger(): { x: number; y: number } | null;
  setFinger(at: { x: number; y: number } | null): void;
}

const NO_LOOK: PhoneLook = {};
const STILL: StickState = { ...STICK_STILL, used: false };

export function createPhoneStore(demo = false): PhoneStore {
  let version = 0;
  const listeners = new Set<() => void>();
  let scheme: PhoneScheme | null = null;
  let active: KnobHiker | null = null;
  let hint: string | null = null;
  const sticks = new Map<string, StickState>();
  let fingers: Fingers = NO_FINGERS;
  const toggles = new Map<string, number>();
  const looks = new Map<string, PhoneLook>();
  let screen: ScreenTouch | null = null;
  let marks: readonly ShownMark[] = [];
  let nextMark = 1;
  let finger: { x: number; y: number } | null = null;
  let unitPx = 0;
  const changed = () => {
    version += 1;
    for (const l of listeners) l();
  };
  return {
    demo,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    version: () => version,
    scheme: () => scheme,
    setScheme(next) {
      if (next === scheme) return;
      scheme = next;
      changed();
    },
    active: () => active,
    setActive(next) {
      if (next?.color === active?.color && next?.colorId === active?.colorId) return;
      active = next;
      changed();
    },
    hint: () => hint,
    setHint(next) {
      if (next === hint) return;
      hint = next;
      changed();
    },
    stick: (id) => sticks.get(id) ?? STILL,
    setStick(id, v) {
      const was = sticks.get(id) ?? STILL;
      const used = was.used || v.push > 0;
      if (was.x === v.x && was.y === v.y && was.full === v.full && was.used === used) return;
      sticks.set(id, { ...v, used });
      changed();
    },
    grab(pointerId, control) {
      const next = grab(fingers, pointerId, control);
      if (next === fingers) return false;
      fingers = next;
      changed();
      return true;
    },
    letGo(pointerId) {
      const out = letGo(fingers, pointerId);
      if (out.control === null) return null;
      fingers = out.fingers;
      changed();
      return out.control;
    },
    held: (id) => holding(fingers, id) || (demo && !!looks.get(id)?.lit),
    toggle: (id) => toggles.get(id) ?? 0,
    setToggle(id, half) {
      if ((toggles.get(id) ?? 0) === half) return;
      toggles.set(id, half);
      changed();
    },
    takeToggle(id) {
      const half = toggles.get(id) ?? 0;
      if (half !== 0) {
        toggles.set(id, 0);
        changed();
      }
      return half;
    },
    look: (id) => looks.get(id) ?? NO_LOOK,
    setLook(id, look) {
      const was = looks.get(id) ?? NO_LOOK;
      if (was.lit === look.lit && was.label === look.label) return;
      looks.set(id, look);
      changed();
    },
    screen: () => screen,
    setScreen(touch) {
      screen = touch;
    },
    unitPx: () => unitPx,
    setUnitPx(px) {
      unitPx = px;
    },
    marks: () => marks,
    addMark(mark) {
      marks = [...marks, { id: nextMark++, mark }].slice(-BALANCE.phone.touch.demo.marks);
      changed();
    },
    finger: () => finger,
    setFinger(at) {
      const same =
        at === finger || (at !== null && finger !== null && at.x === finger.x && at.y === finger.y);
      if (same) return;
      finger = at && { x: at.x, y: at.y };
      changed();
    },
  };
}

/** The store of the phone layer (or the pop-up's demo) a game is drawn in; null on a computer. */
export const PhoneStoreContext = createContext<PhoneStore | null>(null);

/** The store's version: re-renders the strips when what they show changes. */
export function useStoreVersion(store: PhoneStore): number {
  return useSyncExternalStore(store.subscribe, store.version, store.version);
}
