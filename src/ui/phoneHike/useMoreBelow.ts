/**
 * Whether a scrolling box has more below what shows (63-phone-patch.md,
 * section 6; 70-phone-hike.md, sections 5–7): checked on a scroll, and when
 * the box or its children change size.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { moreBelow } from '../layout/moreBelow';

export function useMoreBelow<T extends HTMLElement>(): {
  ref: RefObject<T>;
  more: boolean;
  onScroll(): void;
} {
  const ref = useRef<T>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(moreBelow(el.scrollTop, el.clientHeight, el.scrollHeight));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Its first look, and again whenever it or what's in it (one wrapper) changes size.
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [check]);
  return { ref, more, onScroll: check };
}
