/**
 * Keys held from the phone's controls (60-phone-controls.md, section 6): a
 * stick in a game built on keys holds that game's own keys, and a button
 * holds its key (JUMP is Space). They reach the game as real key events, so
 * its keyboard code works unchanged.
 */
import { useEffect, useRef } from 'react';
import { codeOf, keyChanges } from './stickMath';

/** The keys the controls hold now. They don't repeat like a keyboard's, so a game that starts late asks. */
const holding = new Set<string>();
export const keysHeld = (): readonly string[] => [...holding];

/** Presses (or lets go of) a key, as the keyboard would. */
export function sendKey(key: string, down: boolean): void {
  if (down) holding.add(key);
  else holding.delete(key);
  if (typeof document === 'undefined') return;
  const event = new KeyboardEvent(down ? 'keydown' : 'keyup', {
    key,
    code: codeOf(key),
    bubbles: true,
    cancelable: true,
  });
  // From the page's body it bubbles to the document and the window, where games listen.
  document.body.dispatchEvent(event);
}

/** Holds these keys while they're in the list; lets go of each when it leaves, and of all at the end. */
export function useVirtualKeys(held: readonly string[]): void {
  const was = useRef<string[]>([]);
  const now = held.join('\n');
  useEffect(() => {
    const next = now ? now.split('\n') : [];
    const { down, up } = keyChanges(was.current, next);
    for (const k of up) sendKey(k, false);
    for (const k of down) sendKey(k, true);
    was.current = next;
  }, [now]);
  useEffect(
    () => () => {
      for (const k of was.current) sendKey(k, false);
      was.current = [];
    },
    [],
  );
}
