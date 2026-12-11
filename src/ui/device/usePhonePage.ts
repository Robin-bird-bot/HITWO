/**
 * The page in Phone mode (60-phone-controls.md, section 4):
 *
 * - `<html data-device="phone">`, which global.css reads: no scrolling or
 *   zooming the page, no selection or long-press menu, no double-tap zoom on
 *   buttons, while lists inside windows still scroll.
 * - **Typing:** with the keyboard up (a pass name, the save code), the
 *   focused field scrolls into view above it, and everything it scrolled goes
 *   back when the keyboard closes.
 */
import { useEffect } from 'react';
import { BALANCE } from '../../config/balance';
import { useDevice } from '../app/device';

const TYPED = 'input, textarea, [contenteditable]';

/** The boxes a field's scrollIntoView may move: each one's scroll, to put back. */
function scrolledBoxes(el: Element): [Element, number, number][] {
  const out: [Element, number, number][] = [];
  for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
    out.push([n, n.scrollLeft, n.scrollTop]);
  }
  return out;
}

export function usePhonePage(): void {
  const device = useDevice();
  useEffect(() => {
    document.documentElement.dataset.device = device;
    if (device !== 'phone') return;
    let back: [Element, number, number][] = [];
    let timer = 0;
    const onFocus = (e: FocusEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(TYPED)) return;
      window.clearTimeout(timer);
      // After the keyboard has slid up and the visible part of the page has shrunk.
      timer = window.setTimeout(() => {
        const seen = window.visualViewport?.height ?? window.innerHeight;
        const box = el.getBoundingClientRect();
        if (box.bottom <= seen && box.top >= 0) return;
        back = scrolledBoxes(el);
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
      }, BALANCE.phone.keyboardWaitMs);
    };
    const onBlur = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement) || !e.target.matches(TYPED)) return;
      window.clearTimeout(timer);
      for (const [el, left, top] of back) {
        el.scrollLeft = left;
        el.scrollTop = top;
      }
      back = [];
      window.scrollTo(0, 0);
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
    };
  }, [device]);
}
