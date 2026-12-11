/**
 * What a game needs on a phone (60-phone-controls.md, sections 6 and 8): its
 * `PHONE: PhoneScheme`, kept next to its component. The left strip, the
 * right strip, what the game itself takes, and the hint.
 */
import { BALANCE } from '../../../config/balance';
import type { StickMode, WayKeys } from './stickMath';

/** Show a control only with this pick of the pop-up's switch (Dodge's `stick`, a flashlight's `finger`). */
interface When {
  when?: string;
}

/** A stick (Stick.tsx). Its id is what the game reads (`input.stick('move')`). */
export interface StickControl extends When {
  kind: 'stick';
  id: string;
  /** Above it: WALK, LOOK, MOVE, RUN, STEER, RAKE, LIGHT, MOVE THE JAR. */
  label: string;
  /** A second line where it helps: ALL THE WAY: RUN. */
  sub?: string;
  /**
   * A game built on keys: the stick holds the game's own keys (arrows when
   * not given), read `eight` ways, `four` ways or left and right (`x`).
   */
  keys?: Partial<WayKeys> | true;
  mode?: StickMode;
}

/** A button (PhoneButton.tsx): words, never key letters. */
export interface ButtonControl extends When {
  kind: 'button';
  id: string;
  /** JUMP, SEARCH, HONEY, MUG, CATCH, LAUNCH, HOLD, ◀ PADDLE… */
  label: string;
  /** Round [66] (the default), JUMP's [78], CATCH's [82], or tall [96 × 150] (Rafting). */
  size?: 'round' | 'jump' | 'catch' | 'tall';
  /** A game built on keys: the key it holds while pressed (JUMP is ' '). */
  key?: string;
}

/** A toggle (PhoneToggle.tsx): what a tap on the game does, under A TAP WILL. */
export interface ToggleControl extends When {
  kind: 'toggle';
  id: string;
  /** The two halves, top first: MOW / BAG IT. The top one is lit to begin with. */
  halves: readonly [string, string];
}

/** A few words in a strip (TAP A MITTEN IN THE LIGHT). */
export interface NoteControl extends When {
  kind: 'note';
  text: string;
}

export type PhoneControl = StickControl | ButtonControl | ToggleControl | NoteControl;

/** What a finger on the game itself does (for the pop-up and the tests; the game handles it). */
export type OnGame = When & {
  gesture: 'tap' | 'double tap' | 'swipe' | 'drag' | 'hold';
  /** What it does, in a few words: hop that way, throw there. */
  does: string;
};

export interface PhoneScheme {
  /** The minigame's id: the pop-up's switch is remembered with it (`hitwo.controls.<id>`). */
  game: string;
  /** Top to bottom; the strip's controls sit at its bottom, a thumb's reach. */
  left?: readonly PhoneControl[];
  right?: readonly PhoneControl[];
  onGame?: readonly OnGame[];
  /**
   * The hint at the top of the left strip, when the game's own names a key
   * (the game text's "Phone hints"). A game can pass a live one to
   * `usePhoneInput` instead.
   */
  hint?: string;
}

/** A strip's controls with this pick of the switch. */
export function controlsFor(
  controls: readonly PhoneControl[] | undefined,
  choice: string,
): PhoneControl[] {
  return (controls ?? []).filter((c) => !c.when || c.when === choice);
}

/** A button's size (px, before Stick size) by its kind. */
export function buttonSize(size: ButtonControl['size']): { w: number; h: number } {
  const B = BALANCE.phone.button;
  if (size === 'tall') return { w: B.tallPx[0], h: B.tallPx[1] };
  const d = size === 'jump' ? B.jumpPx : size === 'catch' ? B.catchPx : B.roundPx;
  return { w: d, h: d };
}
