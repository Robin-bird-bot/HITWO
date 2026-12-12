/**
 * Early turns (63-phone-patch.md, section 9.4): Berry Patch and Corral
 * remember a way pushed within [0.2 s] before the hiker can turn into it,
 * and turn there. Until now Berry Patch kept only a way still held, so a
 * thumb that pushed a turn a moment early (and came back, or let go) lost
 * it.
 *
 * Plain functions with the time passed in (the game's own seconds). The
 * games' input side runs them on a phone, each frame and as the stick's
 * ways change; their rules (`logic.ts`) don't change. Ways are the games'
 * own 0 up, 1 right, 2 down, 3 left.
 */
import { BALANCE } from '../../../config/balance';

export type Dir4 = 0 | 1 | 2 | 3;

/** The last turn pushed (a way other than the one walked), and when. */
export interface EarlyTurn {
  way: Dir4 | null;
  /** When it was first pushed (game seconds). */
  since: number;
  /** When it was last pushed: now, while it's still held. */
  at: number;
}

export const NO_TURN: EarlyTurn = { way: null, since: -Infinity, at: -Infinity };

export interface EarlyFrame {
  /** The way to give the game now (null: none). */
  way: Dir4 | null;
  /** The turn remembered, for the next frame. */
  turn: EarlyTurn;
}

const opposite = (a: Dir4, b: Dir4) => (a + 2) % 4 === b;

/**
 * One look at the input: the way to give the game, from the way held now
 * (`held`), the way the hiker walks (`moving`, null while standing) and the
 * turn remembered.
 *
 * - A way held other than the one walked is a turn: it's remembered, with
 *   when it was pushed.
 * - A turn pushed a moment ago still counts for [0.2 s] after it was last
 *   pushed: let go, or with the thumb back on the way walked.
 * - A turn the hiker can't make yet (`canTurn` false; a game whose own rules
 *   already wait for the opening leaves it out): they keep walking, for up
 *   to [0.2 s] from the push, and turn the moment it opens. Never for a
 *   turn straight back.
 */
export function earlyWay(
  turn: EarlyTurn,
  held: Dir4 | null,
  moving: Dir4 | null,
  now: number,
  canTurn: (way: Dir4) => boolean = () => true,
  sec: number = BALANCE.phone.stick.earlySec,
): EarlyFrame {
  let t = turn;
  if (held !== null && held !== moving)
    t =
      t.way === held && now - t.at <= sec ? { ...t, at: now } : { way: held, since: now, at: now };
  const fresh = t.way !== null && t.way !== moving && now - t.at <= sec;
  const want = held !== null && held !== moving ? held : fresh ? t.way : held;
  if (
    want !== null &&
    moving !== null &&
    want !== moving &&
    !opposite(want, moving) &&
    now - t.since <= sec &&
    !canTurn(want) &&
    canTurn(moving)
  )
    return { way: moving, turn: t };
  return { way: want, turn: t };
}
