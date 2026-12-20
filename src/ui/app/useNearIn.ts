/**
 * Built only while near (71-phone-select-and-audit.md, section 3): a tile in
 * a scrolling list is built once it's within `near` screens of the list's
 * view, and dropped again past `keep` screens, so a long scroll doesn't keep
 * every picture decoded. Two IntersectionObservers with margins in percent
 * of the list's own size: nothing reads the layout.
 *
 * Tiles that come near wait in one queue and are built a few a frame
 * (`nearBuildsPerFrame`), so a fast scroll doesn't build a whole screen of
 * game stills in one long task. Dropping is at once.
 */
import { useEffect, useState, type RefObject } from 'react';
import { BALANCE } from '../../config/balance';

const N = BALANCE.ui.phoneMemory;

/** The two margins, up and down, for `near` and `keep` screens. */
export const nearMargins = (near: number, keep: number): { near: string; keep: string } => ({
  near: `${Math.round(near * 100)}% 0px`,
  keep: `${Math.round(keep * 100)}% 0px`,
});

/** Builds waiting for a frame, in the order they came near. */
const waiting = new Set<() => void>();
let frame = 0;

const drain = (): void => {
  frame = 0;
  let n = 0;
  for (const build of waiting) {
    if (n >= N.nearBuildsPerFrame) break;
    waiting.delete(build);
    build();
    n++;
  }
  if (waiting.size > 0) frame = requestAnimationFrame(drain);
};

/** Puts a build in the queue; the returned function takes it out again. */
export function queueBuild(build: () => void): () => void {
  waiting.add(build);
  if (!frame) frame = requestAnimationFrame(drain);
  return () => {
    waiting.delete(build);
  };
}

/** How many builds are waiting (for tests). */
export const waitingBuilds = (): number => waiting.size;

/** Whether a tile is built: on within `near` screens, off past `keep`. */
export function useNearIn(
  ref: RefObject<Element | null>,
  root: RefObject<Element | null> | null,
  near: number = N.galleryNearScreens,
  keep: number = N.galleryKeepScreens,
): boolean {
  const [on, setOn] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const m = nearMargins(near, keep);
    const box = root?.current ?? null;
    let unqueue: (() => void) | null = null;
    const build = () => {
      unqueue = null;
      setOn(true);
    };
    const comes = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (!last) return;
        if (last.isIntersecting) {
          if (!unqueue) unqueue = queueBuild(build);
        } else {
          // Flung past before its turn: not built after all.
          unqueue?.();
          unqueue = null;
        }
      },
      { root: box, rootMargin: m.near },
    );
    const goes = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (last && !last.isIntersecting) {
          unqueue?.();
          unqueue = null;
          setOn(false);
        }
      },
      { root: box, rootMargin: m.keep },
    );
    comes.observe(el);
    goes.observe(el);
    return () => {
      unqueue?.();
      comes.disconnect();
      goes.disconnect();
    };
  }, [ref, root, near, keep]);
  return on;
}
