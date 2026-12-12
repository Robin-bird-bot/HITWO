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

/**
 * A tall faint pad (PhonePad.tsx; 64-touch-reworks.md, section 9): it shows
 * which half of the screen does what (Floor Is Lava's ◀ and ▶). It isn't a
 * button: a finger on it reaches the game like the rest of the strip
 * (`screen`). The game lights it (`phone.show(id, { lit })`) while it runs
 * that way, and the demo too.
 */
export interface PadControl extends When {
  kind: 'pad';
  id: string;
  label: string;
}

export type PhoneControl = StickControl | ButtonControl | ToggleControl | NoteControl | PadControl;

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
  /**
   * The hint with a pick of the pop-up's switch, in place of `hint` (or the
   * game's live one): AIM: STICK's `AIM WITH THE STICK · HOLD THROW`
   * (63-phone-patch.md, sections 11 and 12).
   */
  hints?: Readonly<Record<string, string>>;
  /**
   * Touches beyond the game (64-touch-reworks.md, section 4): a finger on a
   * strip, anywhere but on one of its controls, counts as on the game, at
   * its scene position (x below 0 or above 320). `true` for every pick, or
   * the picks that use it (Berry Patch and Corral's `swipe`, Cocoa
   * Counter's `tap`).
   */
  screen?: true | readonly string[];
}

/** A strip's controls with this pick of the switch. */
export function controlsFor(
  controls: readonly PhoneControl[] | undefined,
  choice: string,
): PhoneControl[] {
  return (controls ?? []).filter((c) => !c.when || c.when === choice);
}

/** What the game itself takes with this pick of the switch. */
export function onGameFor(scheme: PhoneScheme | null | undefined, choice: string): OnGame[] {
  return (scheme?.onGame ?? []).filter((g) => !g.when || g.when === choice);
}

/** Does a finger on a strip reach the game with this pick of the switch (64, section 4)? */
export function screenFor(scheme: PhoneScheme | null | undefined, choice: string): boolean {
  const screen = scheme?.screen;
  return screen === true || (!!screen && screen.includes(choice));
}

/**
 * Float: how far a stick's area reaches into the game, on its strip's side
 * (px): [20%] of the game's width (63-phone-patch.md, section 10), or none
 * when the game takes taps or drags itself with this pick, or a finger on
 * the strip reaches the game (`screen`, 64-touch-reworks.md, section 4).
 */
export function floatReachPx(
  scheme: PhoneScheme | null | undefined,
  choice: string,
  sceneW: number,
): number {
  return onGameFor(scheme, choice).length || screenFor(scheme, choice)
    ? 0
    : Math.round(sceneW * BALANCE.phone.stick.floatReach);
}

/** The scheme's hint with this pick of the switch (undefined: the game's live one). */
export function hintFor(
  scheme: PhoneScheme | null | undefined,
  choice: string,
): string | undefined {
  return scheme?.hints?.[choice] ?? scheme?.hint;
}

/** A button's size (px, before Stick size) by its kind. */
export function buttonSize(size: ButtonControl['size']): { w: number; h: number } {
  const B = BALANCE.phone.button;
  if (size === 'tall') return { w: B.tallPx[0], h: B.tallPx[1] };
  const d = size === 'jump' ? B.jumpPx : size === 'catch' ? B.catchPx : B.roundPx;
  return { w: d, h: d };
}
