/**
 * The Safari tip (60-phone-controls.md, section 4): Safari on an iPhone can't
 * go full screen, but a page added to the Home Screen opens without the bars.
 * The tip says how, when Phone mode starts in Safari on iOS (not from the
 * Home Screen), each launch until DON'T SHOW AGAIN (`hitwo.homeTip`).
 */
import { HOME_TIP_SETTING } from '../app/device';
import { debugEnabled } from '../debug/debugEnabled';

/** Safari on an iPhone or iPad (not Chrome, Firefox or Edge on iOS, which name themselves). */
export function isIosSafari(userAgent: string, platform: string, touchPoints: number): boolean {
  // iPadOS says it's a Mac; its touch points give it away.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && touchPoints > 1);
  // Chrome on a Mac with a touch screen (or touch emulation) isn't an iPad.
  return (
    ios && /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Chrome/.test(userAgent)
  );
}

/** Does the tip show: Phone mode, in Safari on iOS, not from the Home Screen, not turned off? */
export function showsHomeTip(at: {
  phone: boolean;
  iosSafari: boolean;
  standalone: boolean;
  never: boolean;
}): boolean {
  return at.phone && at.iosSafari && !at.standalone && !at.never;
}

/** Opened from the Home Screen (no Safari bars)? */
function standalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    !!window.matchMedia?.('(display-mode: standalone)').matches ||
    !!window.matchMedia?.('(display-mode: fullscreen)').matches
  );
}

/**
 * Should the tip show as Phone mode starts (once a launch: the App asks as
 * the pick is made)? Dev: `?homeTip` in the URL shows it in any browser.
 */
export function homeTipDue(phone: boolean): boolean {
  if (!phone || typeof window === 'undefined') return false;
  if (debugEnabled() && new URLSearchParams(window.location.search).has('homeTip')) return true;
  return showsHomeTip({
    phone,
    iosSafari: isIosSafari(navigator.userAgent, navigator.platform, navigator.maxTouchPoints),
    standalone: standalone(),
    never: HOME_TIP_SETTING.get() === 'never',
  });
}
