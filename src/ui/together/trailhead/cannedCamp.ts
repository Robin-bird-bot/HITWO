/** The Trailhead with no link behind it: everyone standing in camp (canned.ts, and the tests). */
import { SPOTS, STUMPS } from '../../../content/trailheadMap';
import { campRoom, type Camp } from '../../../net/campRoom';
import { whoIs } from '../../../net/campLink';
import { boxesOf } from '../../../net/roomSettings';
import type { SessionState } from '../../../net/session';
import { seatOn } from '../../../net/trailhead';

export function cannedCamp(state: SessionState): Camp {
  const now = {
    host: state.role === 'host',
    mySeat: state.mySeat,
    who: state.seats.map((s) => whoIs(s.card)),
    names: state.seats.map((s) => s.card.name),
    colors: state.seats.map((s) => s.card.colorId),
    hikers: state.seats.map((_, i) => (state.board ? boxesOf(state.board.boxes, i) : 1)),
    here: true,
  };
  const camp = campRoom({
    link: { now: () => now, send: () => undefined, toAll: () => undefined, start: () => undefined },
  });
  // The others, each at something: a stump, then two of the spots.
  camp.hikers.forEach((h, i) => {
    if (i === state.mySeat) return;
    h.here = true;
    const spot = SPOTS[i] ?? SPOTS[0]!;
    if (i === 1 && STUMPS.length) Object.assign(h, seatOn(1), { doing: { sit: 1 } });
    else Object.assign(h, { x: spot.x, y: spot.y + 14 });
  });
  return camp;
}
