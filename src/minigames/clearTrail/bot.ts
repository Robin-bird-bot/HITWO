/**
 * Clear the Trail's bots. The pop-up's demo plays the trail's own answer, a
 * step every [0.25] s. Online the host's plays for a player who's gone: it
 * keeps near the others, stays out of the way, lends a hand with the big
 * boulder and walks out, but leaves the puzzle to them.
 */
import { BALANCE } from '../../config/balance';
import type { RngState } from '../../engine/types';
import { canPlay } from '../bank/run';
import { samePlace, toward, type Spot, type Way } from '../coopGames/walk';
import { answerOf, puzzleOf, type ClearTrailState, type TrailAct, type Walker } from './logic';
import { bigSide, isClear, pathTo, pieceAt } from './trail';

const CT = BALANCE.minigames.clearTrail;

/** The ways the demo holds now, or null for no change. */
export function clearTrailBot(
  s: ClearTrailState,
  mem: { next?: number | undefined },
): readonly Way[] | null {
  const w = s.walkers[0];
  if (!w || !canPlay(s) || w.out) return null;
  if (w.want.length) return [];
  if (w.t < 1 || s.age < (mem.next ?? 0)) return null;
  const way = answerOf(puzzleOf(s))[s.steps];
  if (way === undefined) return null;
  mem.next = s.age + CT.botSec;
  return [way];
}

/** What a gone player's hiker does now, or null for no change. */
export function clearTrailSeatBot(
  s: ClearTrailState,
  seat: number,
  mem: { next?: number | undefined },
  _rng?: RngState,
  time = 0,
): TrailAct | null {
  const me = s.walkers.find((w) => w.seat === seat);
  if (!me || !canPlay(s) || me.out) return null;
  const say = (ways: readonly Way[]): TrailAct | null =>
    ways.join() === me.want.join() ? null : { k: 'go', ways };
  if (me.t < 1) return null;
  const to = wanted(s, me);
  // Pushing goes on as long as their friend does.
  if (to?.push !== undefined) return say([to.push]);
  if (me.want.length) return say([]);
  if (!to || time < (mem.next ?? 0)) return null;
  mem.next = time + CT.botSec;
  return say([to.way]);
}

function wanted(s: ClearTrailState, me: Walker): { way: Way; push?: Way } | null {
  const others = s.walkers.filter((w) => w !== me);
  const shut = (x: number, y: number) => others.some((w) => !w.out && w.x === x && w.y === y);
  const walk = (to: Spot): { way: Way } | null => {
    const path = pathTo(s.trail, s.pieces, me, to, shut) ?? pathTo(s.trail, s.pieces, me, to);
    return path?.length ? { way: path[0]! } : null;
  };
  if (s.clearAt !== null) return walk(s.trail.exit);

  // Someone's at the big boulder: the square next to them, and then push.
  const big = s.pieces.find((p) => p.kind === 'big' && !p.done);
  const friend = others.find((w) => w.lean && s.age - w.lean.at < 1);
  if (big && friend) {
    const side = bigSide(big, friend.lean!.way);
    const free = side.find((sq) => !samePlace(sq, friend));
    if (free && samePlace(me, free)) return { way: friend.lean!.way, push: friend.lean!.way };
    const there = free && walk(free);
    if (there) return there;
  }

  // Where someone's about to push something: they step aside.
  const inWay = others.some((w) => {
    if (w.out) return false;
    const one = toward(w, w.face);
    if (pieceAt(s.pieces, one.x, one.y) < 0) return false;
    return [1, 2, 3].some((n) => {
      let at: Spot = one;
      for (let k = 0; k < n; k++) at = toward(at, w.face);
      return samePlace(at, me);
    });
  });
  const near = others
    .filter((w) => !w.out)
    .map((w) => pathTo(s.trail, s.pieces, me, w)?.length ?? 99)
    .sort((a, b) => a - b)[0];
  if (inWay || near === 0) {
    const aside = ([0, 1, 2, 3] as const).find((d) => {
      const p = toward(me, d);
      return isClear(s.trail, s.pieces, p.x, p.y) && !shut(p.x, p.y);
    });
    return aside === undefined ? null : { way: aside };
  }
  if (near === undefined || near <= 3 || near === 99) return null;
  const closest = others.find((w) => !w.out && pathTo(s.trail, s.pieces, me, w)?.length === near);
  return closest ? walk(closest) : null;
}
