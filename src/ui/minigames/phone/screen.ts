/**
 * The phone's screen for the phone layer (60-phone-controls.md, section 5):
 * its size, and its safe areas (the notch's sides and the home bar), read
 * from CSS's `env(safe-area-inset-*)`. Dev: `?safe=59,21` in the URL fakes
 * an iPhone's sides and home bar on a computer.
 */
import { useEffect, useState } from 'react';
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
    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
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
  width: window.innerWidth,
  height: window.innerHeight,
  safe: readSafeArea(),
});

/** The screen's size and safe areas, again whenever it turns or resizes. */
export function usePhoneScreen(): PhoneScreen {
  const [screen, setScreen] = useState(measure);
  useEffect(() => {
    const update = () => setScreen(measure());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return screen;
}
