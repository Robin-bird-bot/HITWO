/**
 * A callback that keeps one identity for the component's life and always
 * runs the latest `fn` (68-hike-lag-and-crashes.md, section 2): so a
 * memoised child (React.memo) isn't re-rendered just because its parent made
 * a new closure. The latest `fn` is taken after each commit, so call it from
 * events and effects, not while rendering.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';

export function useStableCallback<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}
