/**
 * The fade-in and the loading mark's wait (63-phone-patch.md, section 8);
 * the components are in `FadeIn.tsx`.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { isLoaded, whenLoaded } from './decode';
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

/**
 * Art that would pop in fades in instead (63-phone-patch.md, section 8): an
 * element with `ART_FADE` whose picture isn't in when it mounts is hidden
 * (`data-art-wait`) and shows with one opacity transition once it is. Art
 * that's in already shows at once, with no fade. No timers and no
 * re-render: the refs set the attribute themselves. Reduced motion: no fade.
 */
export const ART_FADE: string = styles.art ?? 'art';
export const ART_WAIT = 'data-art-wait';

/** For an `<img>` with `ART_FADE`: one function for them all. */
export function imgFadeRef(el: HTMLImageElement | null): void {
  if (!el || el.complete) return;
  el.setAttribute(ART_WAIT, '');
  const show = () => el.removeAttribute(ART_WAIT);
  el.addEventListener('load', show, { once: true });
  el.addEventListener('error', show, { once: true });
}

const bgRefs = new Map<string, (el: HTMLElement | null) => void>();

/** For an element with `ART_FADE` whose background is `src`: one function per picture. */
export function bgFadeRef(src: string): (el: HTMLElement | null) => void {
  let ref = bgRefs.get(src);
  if (!ref) {
    ref = (el) => {
      if (!el || isLoaded(src)) return;
      el.setAttribute(ART_WAIT, '');
      void whenLoaded(src).then(() => el.removeAttribute(ART_WAIT));
    };
    bgRefs.set(src, ref);
  }
  return ref;
}
