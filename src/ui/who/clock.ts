/**
 * The clock Who's Hiking and the white flash run on (ms, like
 * `performance.now()`). With the debug tools on, `window.__hitwSlowmo = 0.05`
 * slows it (to catch a moment for a screenshot) without a jump.
 */
import { debugEnabled } from '../debug/debugEnabled';

let realLast = typeof performance === 'undefined' ? 0 : performance.now();
let virtual = realLast;

const rate = (): number => {
  if (typeof window === 'undefined' || !debugEnabled()) return 1;
  const r = Number((window as { __hitwSlowmo?: number }).__hitwSlowmo ?? 1);
  return Number.isFinite(r) && r >= 0 ? r : 1;
};

export function clock(): number {
  const real = performance.now();
  virtual += (real - realLast) * rate();
  realLast = real;
  return virtual;
}
