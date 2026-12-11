/**
 * Cards out of view hold still (found measuring Hiker Select for
 * 63-phone-patch.md, section 4). A card's panel drifts through the hiker's
 * colors and its morale pill shines, with CSS animations that move a
 * background. The browser restyles and repaints those every frame, on every
 * card whether it's seen or not: about 600 on Hiker Select, enough to hold it
 * near 20 frames a second on a slow phone. A card out of view (by
 * `cardAwayMarginPx`) gets `data-away`, and its CSS pauses them, so only the
 * cards on screen move. Every device; nothing on screen looks different.
 *
 * One observer watches every card, and sets the attribute itself (no
 * re-render).
 */
import { useState } from 'react';
import { BALANCE } from '../../config/balance';

type Observer = Pick<IntersectionObserver, 'observe' | 'unobserve'>;
let shared: Observer | null = null;

function observer(): Observer | null {
  if (shared) return shared;
  if (typeof IntersectionObserver === 'undefined') return null;
  shared = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.removeAttribute('data-away');
        else e.target.setAttribute('data-away', '');
      }
    },
    { rootMargin: `${BALANCE.ui.cardAwayMarginPx}px` },
  );
  return shared;
}

/** A callback ref for one card's root: watched while it's mounted. */
export function awayWatcher(): (el: Element | null) => void {
  let last: Element | null = null;
  return (el) => {
    const io = observer();
    if (!io || el === last) return;
    if (last) io.unobserve(last);
    last = el;
    if (el) io.observe(el);
  };
}

/** The card's root ref: it gets `data-away` while it's out of view. */
export function useAwayPause(): (el: Element | null) => void {
  return useState(awayWatcher)[0];
}

/** Tests: forget the shared observer. */
export function resetAwayCards(): void {
  shared = null;
}
