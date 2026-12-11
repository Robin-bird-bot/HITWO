/**
 * The fade-in and the loading mark's wait (63-phone-patch.md, section 8);
 * the components are in `FadeIn.tsx`.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import styles from './FadeIn.module.css';

const S = BALANCE.phone.screens;

/** The fade's class: put it on a screen's own root (with `fadeStyle()`). */
export const FADE_IN: string = styles.fade ?? 'fade';

/** The fade's length, for an element with `FADE_IN` (s; [0.2] unless given). */
export const fadeStyle = (sec: number = S.fadeSec): CSSProperties =>
  ({ '--fade-sec': `${sec}s` }) as CSSProperties;

/**
 * The mark's wait: calls `onLate` once, `ms` after it starts, unless the
 * returned stop comes first (the content got ready, or it closed).
 */
export function lateTimer(ms: number, onLate: () => void): () => void {
  const t = setTimeout(onLate, ms);
  return () => clearTimeout(t);
}

/** True once something has been not ready for [0.4 s] (and while it still isn't). */
export function useLate(ready: boolean, ms: number = S.markAfterSec * 1000): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (ready) return;
    const stop = lateTimer(ms, () => setLate(true));
    return () => {
      stop();
      // Ready (or gone): the next wait starts from nothing.
      setLate(false);
    };
  }, [ready, ms]);
  return late && !ready;
}
