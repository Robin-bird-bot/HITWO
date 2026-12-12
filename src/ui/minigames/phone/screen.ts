/**
 * The phone's screen for the phone layer (60-phone-controls.md, section 5):
 * its size, and its safe areas (the notch's sides and the home bar), read
 * from CSS's `env(safe-area-inset-*)` (global.css's `--safe-*`, which turn
 * with the page). Dev: `?safe=59,21` in the URL fakes an iPhone's sides and
 * home bar on a computer. Played sideways anyway (63-phone-patch.md, section
 * 16), the screen is the turned box: the window's height wide, its width tall.
 */
import { useEffect, useState } from 'react';
import { subscribeScreenTurn, viewSize } from '../../app/fromScreen';
import { debugEnabled } from '../../debug/debugEnabled';
import { NO_SAFE_AREA, type SafeArea } from './layout';

/** The safe areas now (CSS px). */
export function readSafeArea(): SafeArea {
  if (typeof document === 'undefined') return NO_SAFE_AREA;
  if (debugEnabled()) {
    const fake = new URLSearchParams(window.location.search).get('safe');
    if (fake) {
      const [side = 0, bottom = 0] = fake.split(',').map(Number);
      return { left: side, right: side, top: 0, bottom };
    }
  }
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const px = (v: string) => parseFloat(v) || 0;
  const out = {
    left: px(cs.paddingLeft),
    right: px(cs.paddingRight),
    top: px(cs.paddingTop),
    bottom: px(cs.paddingBottom),
  };
  probe.remove();
  return out;
}

export interface PhoneScreen {
  width: number;
  height: number;
  safe: SafeArea;
}

const measure = (): PhoneScreen => ({
  ...viewSize(),
  safe: readSafeArea(),
});

const sameScreen = (a: PhoneScreen, b: PhoneScreen): boolean =>
  a.width === b.width &&
  a.height === b.height &&
  a.safe.left === b.safe.left &&
  a.safe.right === b.safe.right &&
  a.safe.top === b.safe.top &&
  a.safe.bottom === b.safe.bottom;

/**
 * Tells `set` the screen now and again whenever it turns or resizes. "Now"
 * matters: the page turns in a layout effect (`useSidewaysPage`), which runs
 * before this subscribes, so a layer that mounts with the turn would
 * otherwise keep the upright size until the next resize.
 */
export function watchPhoneScreen(set: (screen: PhoneScreen) => void): () => void {
  const update = () => set(measure());
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
  const unturn = subscribeScreenTurn(update);
  update();
  return () => {
    window.removeEventListener('resize', update);
    window.removeEventListener('orientationchange', update);
    unturn();
  };
}

/** The screen's size and safe areas, again whenever it turns or resizes (or the game turns itself). */
export function usePhoneScreen(): PhoneScreen {
  const [screen, setScreen] = useState(measure);
  useEffect(
    () => watchPhoneScreen((next) => setScreen((was) => (sameScreen(was, next) ? was : next))),
    [],
  );
  return screen;
}
