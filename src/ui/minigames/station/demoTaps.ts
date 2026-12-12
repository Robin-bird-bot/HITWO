/**
 * The stations' TAP in the pop-up's demo (64-touch-reworks.md, section 13):
 * a tap ring where the bot walks to or clicks, as a player's tap would be.
 * Plain: the bot's action to the scene point the ring goes on, or none.
 * The stations' play doesn't change; the demo only shows it
 * (`phone.mark({ kind: 'tap', x, y })`).
 */
import type { Furniture } from '../../../minigames/station/plan';
import { sx, sy } from './coords';

/** What a station's bot does: walk to a cell, search or hide in a piece, or get out. */
export type StationDemoAction =
  { walk: { x: number; y: number } } | { search: number } | { hide: number } | 'unhide';

/**
 * Where the bot's tap lands (scene units): a walk's cell, or a piece's
 * middle; getting out of hiding, the hiker. `shift` is how far a big
 * station is drawn moved (its camera; none on one screen).
 */
export function demoTapAt(
  a: StationDemoAction,
  furniture: readonly Furniture[],
  pos: { x: number; y: number },
  shift: { x: number; y: number } = { x: 0, y: 0 },
): { x: number; y: number } | null {
  if (a === 'unhide') return { x: sx(pos.x) + shift.x, y: sy(pos.y) + shift.y };
  if ('walk' in a) return { x: sx(a.walk.x + 0.5) + shift.x, y: sy(a.walk.y + 0.5) + shift.y };
  const id = 'search' in a ? a.search : a.hide;
  const f = furniture.find((p) => p.id === id);
  return f ? { x: sx(f.x + f.w / 2) + shift.x, y: sy(f.y + 0.5) + shift.y } : null;
}
