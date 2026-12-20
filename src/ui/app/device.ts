/**
 * Phone mode (60-phone-controls.md, sections 1, 2 and 12): how the game is
 * played on this browser, Computer or Phone. It belongs to the browser, not
 * to a pass (`hitwo.device` in localStorage), and is asked every launch on
 * How are you playing?. `?device=phone` (or `computer`) in the URL wins, for
 * testing, until the player switches in Settings → Controls.
 *
 * It replaces every touch guess (`pointer: coarse`): this is the only file
 * that may still ask the browser about its pointer.
 *
 * Also here: the Controls settings (joysticks fixed or floating, the stick
 * size), the Safari tip's DON'T SHOW AGAIN, and the words that change with
 * the device (`press()`, `tapWords()`, `deviceLine()`: section 12).
 */
import { useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import { deviceSetting, useDeviceSetting } from './deviceSetting';

export type Device = 'computer' | 'phone';
export const DEVICES: readonly Device[] = ['computer', 'phone'];

/** What's stored: a pick, or nothing yet (the very first launch lights neither choice). */
type StoredDevice = Device | 'unset';

export const DEVICE_SETTING = deviceSetting<StoredDevice>(
  'hitwo.device',
  ['computer', 'phone', 'unset'],
  'unset',
);

/** `?device=phone` or `?device=computer` in the page's query, or null. */
export function deviceFromUrl(search: string): Device | null {
  const named = new URLSearchParams(search).get('device');
  return named === 'phone' || named === 'computer' ? named : null;
}

/** The device in play: the URL's when it names one, else the stored pick, else Computer. */
export function resolveDevice(fromUrl: Device | null, stored: StoredDevice): Device {
  return fromUrl ?? (stored === 'phone' ? 'phone' : 'computer');
}

/** The URL's device, read once (null after the player switches in Settings). */
let urlDevice: Device | null | undefined;
const fromUrl = (): Device | null => {
  if (urlDevice === undefined) {
    urlDevice = typeof window === 'undefined' ? null : deviceFromUrl(window.location.search);
  }
  return urlDevice;
};

/** The device in play now. */
export const currentDevice = (): Device => resolveDevice(fromUrl(), DEVICE_SETTING.get());

/** Is Phone mode on? (For code outside React's renders; components use `useDevice`.) */
export const isPhone = (): boolean => currentDevice() === 'phone';

/** Did the URL already say how this launch plays? Then How are you playing? doesn't ask. */
export const deviceFromThisUrl = (): Device | null => fromUrl();

/** The last pick on this browser, or null the very first time (How are you playing?'s gold outline). */
export function lastPick(): Device | null {
  const stored = DEVICE_SETTING.get();
  return stored === 'unset' ? null : stored;
}

/**
 * Phone mode on or off: remembered on this browser, and it beats the URL from
 * now on. Picked by a tap (How are you playing?'s PHONE, Settings → Controls),
 * Phone also goes full screen and sideways where the browser allows it
 * (63-phone-patch.md, section 15).
 */
export function setDevice(device: Device): void {
  urlDevice = null;
  DEVICE_SETTING.set(device);
  if (device === 'phone') fullScreenSideways();
}

/** What going full screen needs from the browser (a fake one in tests). */
export interface FullScreenPage {
  userAgent: string;
  /** How many fingers the screen takes (0: no touch screen). */
  maxTouchPoints: number;
  requestFullscreen?: (() => Promise<void> | void) | undefined;
  lockLandscape?: (() => Promise<void> | void) | undefined;
}

function browserPage(): FullScreenPage | null {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return null;
  const root = document.documentElement;
  const orientation = (
    globalThis.screen as { orientation?: { lock?: (o: string) => Promise<void> } } | undefined
  )?.orientation;
  const lock = orientation?.lock;
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    requestFullscreen:
      typeof root.requestFullscreen === 'function' ? () => root.requestFullscreen() : undefined,
    lockLandscape:
      typeof lock === 'function' ? () => lock.call(orientation, 'landscape') : undefined,
  };
}

/** Each step in its own try/catch: a refusal (or a throw) is silent. */
async function quietly(step: (() => Promise<void> | void) | undefined): Promise<void> {
  try {
    await step?.();
  } catch {
    // Not allowed here: carry on.
  }
}

/**
 * Android (63-phone-patch.md, section 15): `requestFullscreen()` on the page,
 * then `screen.orientation.lock('landscape')`, both failing silently. Nothing
 * on an iPhone (a page can't go full screen there; PLAY SIDEWAYS ANYWAY covers
 * rotation lock), nor on a screen without touch (a computer trying Phone
 * mode: Claude's call). Called inside the tap, as browsers need.
 */
export function fullScreenSideways(page: FullScreenPage | null = browserPage()): Promise<void> {
  if (!page || /iPhone|iPod/.test(page.userAgent) || !(page.maxTouchPoints > 0)) {
    return Promise.resolve();
  }
  return quietly(page.requestFullscreen).then(() => quietly(page.lockLandscape));
}

/** The device in play, re-rendering when it changes. */
export function useDevice(): Device {
  return useSyncExternalStore(DEVICE_SETTING.subscribe, currentDevice, currentDevice);
}

/** Is Phone mode on? Re-renders when it changes. */
export const useIsPhone = (): boolean => useDevice() === 'phone';

// --- Settings → Controls (section 2) -------------------------------------

/** Joysticks: Fixed (in the corners, the default) or Float (where the thumb lands). */
export type Joysticks = 'fixed' | 'float';
export const JOYSTICKS_SETTING = deviceSetting<Joysticks>(
  'hitwo.joysticks',
  ['fixed', 'float'],
  'fixed',
);
export const useJoysticks = (): Joysticks => useDeviceSetting(JOYSTICKS_SETTING);

/** Stick size: Normal or Big (Claude's call; Big is `BALANCE.phone.bigStick`×). */
export type StickSize = 'normal' | 'big';
export const STICK_SIZE_SETTING = deviceSetting<StickSize>(
  'hitwo.stickSize',
  ['normal', 'big'],
  'normal',
);
export const useStickSize = (): StickSize => useDeviceSetting(STICK_SIZE_SETTING);

/** How much bigger the sticks are drawn at this size. */
export const stickScale = (size: StickSize): number =>
  size === 'big' ? BALANCE.phone.bigStick : 1;

/**
 * Lighter effects (63-phone-patch.md, section 1): AUTO (the default) is on in
 * Phone mode and off on a computer; ON and OFF hold whatever the device. On,
 * the swirl and the Trading Post's rays draw at [30] frames a second and
 * opening a pack draws less (section 3).
 */
export type Lighter = 'auto' | 'on' | 'off';
export const LIGHTER_SETTING = deviceSetting<Lighter>(
  'hitwo.lighter',
  ['auto', 'on', 'off'],
  'auto',
);

/** Is Lighter effects on, for this setting on this device? */
export const lighterOn = (setting: Lighter, device: Device): boolean =>
  setting === 'on' || (setting === 'auto' && device === 'phone');

/** Is Lighter effects on now? (For code outside React's renders; components use `useLighter`.) */
export const lighter = (): boolean => lighterOn(LIGHTER_SETTING.get(), currentDevice());

/** Is Lighter effects on? Re-renders when the setting or the device changes. */
export function useLighter(): boolean {
  const setting = useDeviceSetting(LIGHTER_SETTING);
  return lighterOn(setting, useDevice());
}

/**
 * Simple reels (67-simple-reels.md, section 2): the TrailMate packing
 * machine's reels flick through item icons instead of spinning. Its own
 * switch, like Lighter effects: AUTO (the default) is on in Phone mode and
 * off on a computer; ON and OFF hold whatever the device.
 */
export type SimpleReels = 'auto' | 'on' | 'off';
export const SIMPLE_REELS_SETTING = deviceSetting<SimpleReels>(
  'hitwo.simpleReels',
  ['auto', 'on', 'off'],
  'auto',
);

/** Are simple reels on, for this setting on this device? */
export const simpleReelsOn = (setting: SimpleReels, device: Device): boolean =>
  setting === 'on' || (setting === 'auto' && device === 'phone');

/** Are simple reels on? Re-renders when the setting or the device changes. */
export function useSimpleReels(): boolean {
  const setting = useDeviceSetting(SIMPLE_REELS_SETTING);
  return simpleReelsOn(setting, useDevice());
}

/**
 * Phone layout (70-phone-hike.md, section 13): Settings → Controls, shown
 * only in Phone mode. NEW (the default) lays the hike out on the phone stage;
 * OLD keeps today's 1600 × 1000 stage, to compare, and as a way back if
 * something on the new layout blocks a hike. It belongs to this browser.
 */
export type PhoneLayout = 'new' | 'old';
export const PHONE_LAYOUT_SETTING = deviceSetting<PhoneLayout>(
  'hitwo.phoneLayout',
  ['new', 'old'],
  'new',
);

/** Is the phone layout on, for this setting on this device? Only in Phone mode, on NEW. */
export const phoneLayoutOn = (setting: PhoneLayout, device: Device): boolean =>
  device === 'phone' && setting === 'new';

/** Is the phone layout on? Re-renders when the setting or the device changes. */
export function usePhoneLayout(): boolean {
  const setting = useDeviceSetting(PHONE_LAYOUT_SETTING);
  return phoneLayoutOn(setting, useDevice());
}

/**
 * Preview side (71-phone-select-and-audit.md, section 9): Settings →
 * Controls, Phone mode only. Which half of the screen a held card's preview
 * fills on a phone: LEFT (the default, away from a right thumb) or RIGHT.
 */
export type PreviewSide = 'left' | 'right';
export const PREVIEW_SIDE_SETTING = deviceSetting<PreviewSide>(
  'hitwo.previewSide',
  ['left', 'right'],
  'left',
);

/** The preview's side, re-rendering when it changes. */
export function usePreviewSide(): PreviewSide {
  return useDeviceSetting(PREVIEW_SIDE_SETTING);
}

/**
 * PLAY SIDEWAYS ANYWAY (63-phone-patch.md, section 16; `ui/device/sideways.ts`):
 * Settings → Controls' Play sideways when the screen won't turn, never used
 * yet (no row), ON or OFF.
 */
export type Sideways = 'unset' | 'on' | 'off';
export const SIDEWAYS_SETTING = deviceSetting<Sideways>(
  'hitwo.sideways',
  ['unset', 'on', 'off'],
  'unset',
);

/** Its turn: follow the phone (motion allowed), or the phone's top to the left or the right. */
export type SidewaysTurn = 'follow' | 'left' | 'right';
export const SIDEWAYS_TURN_SETTING = deviceSetting<SidewaysTurn>(
  'hitwo.sidewaysTurn',
  ['follow', 'left', 'right'],
  'left',
);

/** The Safari tip's DON'T SHOW AGAIN (section 4). */
export const HOME_TIP_SETTING = deviceSetting<'show' | 'never'>(
  'hitwo.homeTip',
  ['show', 'never'],
  'show',
);

// --- The words (section 12) ----------------------------------------------

/** `Click` or `Tap` (or `click` / `tap`). */
export function press(lower = false, phone: boolean = isPhone()): string {
  const word = phone ? 'Tap' : 'Click';
  return lower ? word.toLowerCase() : word;
}

/** A mouse word and its touch word, in the three cases the game writes them in. */
const SWAPS: readonly (readonly [RegExp, string])[] = [
  [/\bRight-click\b/g, 'Long-press'],
  [/\bright-click\b/g, 'long-press'],
  [/\bRIGHT-CLICK\b/g, 'LONG-PRESS'],
  [/\bDouble-click\b/g, 'Double tap'],
  [/\bdouble-click\b/g, 'double tap'],
  [/\bDOUBLE-CLICK\b/g, 'DOUBLE TAP'],
  [/\bClicks\b/g, 'Taps'],
  [/\bclicks\b/g, 'taps'],
  [/\bClicking\b/g, 'Tapping'],
  [/\bclicking\b/g, 'tapping'],
  [/\bClicked\b/g, 'Tapped'],
  [/\bclicked\b/g, 'tapped'],
  [/\bClick\b/g, 'Tap'],
  [/\bclick\b/g, 'tap'],
  [/\bCLICK\b/g, 'TAP'],
];

/** A line with Click made Tap (and right-click a long-press, double-click a double tap). */
export function tapWords(line: string): string {
  return SWAPS.reduce((text, [from, to]) => text.replace(from, to), line);
}

/**
 * A line in Phone mode's words: its own phone version when it has one
 * (lines that drop a key or a hover), else Click made Tap. On a computer,
 * the line as written.
 */
export function deviceLine(line: string, phone: boolean, phoneVersion?: string): string {
  if (!phone) return line;
  return phoneVersion ?? tapWords(line);
}

/**
 * What Phone mode must never say (section 12's test): a click, a hover, the
 * mouse, or a key (Esc, Shift, Ctrl, Space, Enter, Tab, E, a number). Game
 * words that look like keys (a challenge SPACE, Character Keys, a card's
 * tabs) don't count.
 */
export function computerWords(line: string): string[] {
  const found = [
    ...line.matchAll(
      /\b(click|clicks|clicking|clicked|right-click|double-click|hover|hovers|hovering|mouse|backtick)\b/gi,
    ),
    ...line.matchAll(/\b(Esc|ESC|Shift|SHIFT|Ctrl|CTRL)\b/g),
    ...line.matchAll(
      /\b(press|hold|PRESS|HOLD|Press|Hold) (space|Space|SPACE|enter|Enter|ENTER|tab|Tab|TAB|E)\b/g,
    ),
    ...line.matchAll(/\bor press \d/gi),
  ];
  return found.map((m) => m[0]);
}
