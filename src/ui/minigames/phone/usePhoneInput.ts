/**
 * How a game reads the phone's controls (60-phone-controls.md, section 6):
 * `usePhoneInput(PHONE, { active })` hands the layer the game's scheme (so
 * its strips draw those controls) and returns what they hold now. On a
 * computer it returns `on: false` and stills everywhere, so a game can call
 * it unconditionally.
 */
import { useContext, useEffect, useMemo } from 'react';
import { usePhoneChoice } from './choice';
import type { PhoneScheme } from './scheme';
import {
  PhoneStoreContext,
  type DemoMark,
  type KnobHiker,
  type PhoneLook,
  type StickState,
} from './store';

export interface PhoneInput {
  /** On the phone layer (or the phone pop-up's demo): the strips are there. False on a computer. */
  readonly on: boolean;
  /** The pop-up switch's pick for this game (`stick`, `drag`, `finger`), or '' without a switch. */
  readonly choice: string;
  /** A stick now: x and y from −1 to 1 (0 in the dead middle), `full` all the way, `used` once touched. */
  stick(id: string): StickState;
  /** Is a button held now? */
  held(id: string): boolean;
  /** A toggle's lit half: 0 the top one, 1 the bottom one. */
  toggle(id: string): number;
  /** A tap on the game used the toggle: its lit half, and it springs back to the top one. */
  takeToggle(id: string): number;
  /** Light a button (the thing to press now) or change its word (SEARCH → HIDE). */
  show(id: string, look: PhoneLook): void;
  /** The pop-up's demo: the bot's input moves a stick's knob (a vector) or lights a button (true). */
  mirror(id: string, input: { x: number; y: number } | boolean): void;
  /**
   * The pop-up's demo (64-touch-reworks.md, section 13): a tap ring where the
   * bot taps, or a short swipe arrow where it swipes, in scene units. One
   * call each time: `phone.mark({ kind: 'tap', x, y })`.
   */
  mark(mark: DemoMark): void;
  /** The pop-up's demo: a finger mark held at this point (scene units), or none (null). */
  finger(at: { x: number; y: number } | null): void;
}

const still: StickState = { x: 0, y: 0, push: 0, full: false, used: false };

const OFF: PhoneInput = {
  on: false,
  choice: '',
  stick: () => still,
  held: () => false,
  toggle: () => 0,
  takeToggle: () => 0,
  show: () => undefined,
  mirror: () => undefined,
  mark: () => undefined,
  finger: () => undefined,
};

export function usePhoneInput(
  scheme: PhoneScheme,
  opts: {
    /** The hiker playing now: the knobs are in their color. */
    active?: KnobHiker | undefined;
    /** A live hint for the left strip (else the scheme's). */
    hint?: string | null | undefined;
  } = {},
): PhoneInput {
  const store = useContext(PhoneStoreContext);
  const [choice] = usePhoneChoice(scheme.game);
  const { hint } = opts;
  const color = opts.active?.color;
  const colorId = opts.active?.colorId;

  useEffect(() => {
    if (!store) return;
    store.setScheme(scheme);
    return () => store.setScheme(null);
  }, [store, scheme]);
  useEffect(() => {
    store?.setActive(color === undefined ? null : { color, ...(colorId ? { colorId } : {}) });
  }, [store, color, colorId]);
  useEffect(() => {
    if (hint !== undefined) store?.setHint(hint);
  }, [store, hint]);

  return useMemo<PhoneInput>(() => {
    if (!store) return OFF;
    return {
      on: true,
      choice,
      stick: (id) => store.stick(id),
      held: (id) => store.held(id),
      toggle: (id) => store.toggle(id),
      takeToggle: (id) => store.takeToggle(id),
      show: (id, look) => store.setLook(id, look),
      mirror(id, input) {
        if (!store.demo) return;
        if (typeof input === 'boolean') {
          store.setLook(id, { ...store.look(id), lit: input });
          return;
        }
        const push = Math.min(1, Math.hypot(input.x, input.y));
        const k = push && push / Math.hypot(input.x, input.y);
        store.setStick(id, { x: input.x * k, y: input.y * k, push, full: false });
      },
      mark(mark) {
        if (store.demo) store.addMark(mark);
      },
      finger(at) {
        if (store.demo) store.setFinger(at);
      },
    };
  }, [store, choice]);
}

/**
 * A game's hint line on the phone layer (section 5): it goes to the top of
 * the left strip, and the game hides its own (true). In the pop-up's demo
 * and on a computer the game shows it as before (false).
 */
export function usePhoneHint(hint: string | null | undefined): boolean {
  const store = useContext(PhoneStoreContext);
  const moved = !!store && !store.demo;
  useEffect(() => {
    if (moved) store.setHint(hint ?? null);
  }, [moved, store, hint]);
  return moved;
}
