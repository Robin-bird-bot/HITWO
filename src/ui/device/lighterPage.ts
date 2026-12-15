/**
 * Lighter effects on the page (68-hike-lag-and-crashes.md, section 3):
 * `<html data-lighter>` while Lighter effects are on, and every looping
 * decoration that repaints has a pause rule beside it,
 * `:global(html[data-lighter]) .x { animation-play-state: paused }`, so it
 * holds still on its first frame. Effects that run once and stop are kept.
 *
 * The exceptions keep moving:
 * - **The Trading Post:** no `data-lighter` while it's up, since players look
 *   at an animated color or cover there before buying.
 * - **Hiker Select's four chosen spots and its lifted card:** their boxes
 *   carry `data-keep-moving`, and the pause rules in the files they draw
 *   (the hiker card's, the player colors') skip what's inside it.
 */
import { useEffect } from 'react';
import { useLighter } from '../app/device';

/** Does the page hold its loops still: Lighter effects on, and not on the Trading Post? */
export const lighterPageOn = (lighter: boolean, tradingPost: boolean): boolean =>
  lighter && !tradingPost;

/** What the mark is set on: the page's `<html>` (a stand-in in tests). */
export interface PageRoot {
  dataset: Record<string, string | undefined>;
}

/** Put `data-lighter` on the page's root, or take it off. */
export function markLighterPage(root: PageRoot, on: boolean): void {
  if (on) root.dataset.lighter = '';
  else delete root.dataset.lighter;
}

/** `<html data-lighter>` while Lighter effects are on, except on the Trading Post. */
export function useLighterPage(tradingPost: boolean): void {
  const on = lighterPageOn(useLighter(), tradingPost);
  useEffect(() => {
    const root = document.documentElement;
    markLighterPage(root, on);
    return () => markLighterPage(root, false);
  }, [on]);
}
