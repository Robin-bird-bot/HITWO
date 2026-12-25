/**
 * Where another player's hiker is drawn (96-online-movement-games.md, section
 * 1): the last few places that came, drawn a little behind, sliding between
 * the two around then (`smooth.ts`), posed as they were at that moment. A new
 * hiker of theirs starts afresh, so nobody slides from the end back to the
 * start. Pure: times are given.
 */
import { BALANCE } from '../config/balance';
import type { Ghost, GhostMsg } from '../minigames/ghosts';
import { addPlace, emptySmooth, placeAt, type Smooth } from './smooth';

const T = BALANCE.together;
const LOST_MS = BALANCE.online.minigames.ghost.lostSec * 1000;

export interface GhostTrail {
  smooth: Smooth;
  /** How they were posed as each place came. */
  poses: readonly { at: number; ghost: Ghost }[];
}

const seqOf = (t: GhostTrail | undefined): number => t?.smooth.samples.at(-1)?.seq ?? -Infinity;

/** What came at `at` (ms) added to a player's trail. Null: nobody's there now. */
export function followGhost(
  trail: GhostTrail | undefined,
  msg: GhostMsg,
  at: number,
): GhostTrail | null | undefined {
  if (msg.seq <= seqOf(trail)) return trail;
  if ('off' in msg) return null;
  const { seq, ...ghost } = msg;
  const same = trail?.poses.at(-1)?.ghost.id === ghost.id;
  const was = same ? trail! : { smooth: emptySmooth(), poses: [] };
  return {
    smooth: addPlace(was.smooth, { x: ghost.x, y: ghost.y, moving: !!ghost.moving, seq }, at),
    poses: [...was.poses, { at, ghost }].slice(-T.smoothKeep),
  };
}

/** Where to draw them at `now` (ms), or null when nothing's come for a while. */
export function ghostNow(trail: GhostTrail, now: number): Ghost | null {
  const place = placeAt(trail.smooth, now);
  const last = trail.poses.at(-1);
  if (!place || !last || now - last.at > LOST_MS) return null;
  const when = now - T.smoothBehindMs;
  const pose = trail.poses.findLast((p) => p.at <= when) ?? trail.poses[0]!;
  return { ...pose.ghost, x: place.x, y: place.y };
}
