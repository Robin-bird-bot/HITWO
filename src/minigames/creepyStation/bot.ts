/**
 * Abandoned Ranger Station's demo bot: it searches the nearest piece it
 * hasn't searched in the area it's in (away from the bears when it can).
 * When a bear chases it, it runs for the nearest locker or barrel the bear
 * isn't nearer to; with a bear close by, it hides in one in reach. It comes
 * out once no bear in the area could see it and none is close, and the
 * area's bears are back on their routes; after hiding `bot.hideSec`, whatever
 * they're doing. In a station with more areas, once an area has given a key (or
 * has nothing left), it goes through the doors to an area that hasn't. With
 * enough keys found, it heads for the back door.
 */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { cellOf, distTo } from '../station/plan';
import { clearLine } from '../station/sight';
import {
  areaOf,
  doorToward,
  exitCell,
  exitOpen,
  keysByArea,
  sees,
  type AreaDoor,
  type CreepyState,
} from './logic';

const ST = BALANCE.minigames.station;
const CS = BALANCE.minigames.creepyStation;
export type CreepyAction =
  | { walk: { x: number; y: number }; run?: boolean }
  | { search: number }
  | { hide: number }
  | 'unhide';

const hiding = (f: { kind: string }) => f.kind === 'locker' || f.kind === 'barrel';
/** How close (cells) a bear makes the bot hide, keeps it hidden, and keeps it from a piece. */
const CLOSE = 3;
const CALM = 6;
const AWAY = 4;

export function creepyBot(
  s: CreepyState,
  mem: Record<string, unknown>,
  /** Pieces to leave to someone else (online). */
  taken: readonly number[] = [],
): CreepyAction | null {
  if (s.over || !playing(s.turns) || s.stage !== 'search' || s.searching) return null;
  const here = areaOf(s, s.pos);
  const mine = s.bears.filter((b) => areaOf(s, b.pos) === here);
  const chasers = mine.filter((b) => b.mode === 'chase');
  // No bear within `r` cells of a spot (with `seen`: none that could see it from there).
  const clear = (p: { x: number; y: number }, r: number, seen = false) =>
    mine.every(
      (b) => Math.hypot(b.pos.x - p.x, b.pos.y - p.y) > r || (seen && !clearLine(s.plan, b.pos, p)),
    );
  // Out of hiding once no bear in the area could see it and none is close (one
  // behind a wall aside): before `bot.hideSec`, only once they're all back on
  // their routes; after it, whatever they're doing.
  if (s.hidden !== null) {
    mem.hidAt ??= s.turnTime;
    const out = { ...s, hidden: null };
    const settled =
      mine.every((b) => b.mode === 'patrol') ||
      s.turnTime - (mem.hidAt as number) >= CS.bot.hideSec;
    return settled && mine.every((b) => !sees(out, b)) && clear(s.pos, CALM, true)
      ? 'unhide'
      : null;
  }
  mem.hidAt = undefined;
  const spots = s.plan.furniture
    .filter((f) => hiding(f) && areaOf(s, f) === here)
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos));
  // Chased: run for the nearest hiding spot the bears aren't nearer to.
  if (chasers.length) {
    const spot =
      spots.find((f) => chasers.every((b) => distTo(f, b.pos) > distTo(f, s.pos))) ?? spots[0];
    if (spot && distTo(spot, s.pos) <= ST.reachCells) return { hide: spot.id };
    if (spot && mem.fleeing !== spot.id) {
      mem.fleeing = spot.id;
      return { walk: { x: spot.x, y: spot.y }, run: true };
    }
    return null;
  }
  mem.fleeing = undefined;
  // A bear close by: into a hiding spot in reach.
  const spot = spots[0];
  if (!clear(s.pos, CLOSE, true) && spot && distTo(spot, s.pos) <= ST.reachCells)
    return { hide: spot.id };
  // Through a door or stairs: walk into it (once).
  const through = (d: AreaDoor): CreepyAction | null =>
    s.toDoor === s.doors.indexOf(d) ? null : { walk: { x: d.x, y: d.y } };
  // Enough keys found: out the back door, through the doors on the way.
  const exit = exitCell(s);
  if (exit && exitOpen(s)) {
    const way = doorToward(s, here, areaOf(s, exit));
    if (way) return through(way);
    const end = s.path.at(-1);
    const at = cellOf(s.pos);
    if (end && end.x === exit.x && end.y === exit.y) return null;
    if (at.x === exit.x && at.y === exit.y) return null;
    return { walk: { x: exit.x, y: exit.y } };
  }
  const left = s.plan.furniture.filter(
    (f) => !s.searched.includes(f.id) && !hiding(f) && !taken.includes(f.id),
  );
  const areasLeft = [...new Set(left.map((f) => areaOf(s, f)))].sort(
    (a, b) => Math.abs(a - here) - Math.abs(b - here),
  );
  // More areas: once this one's given a key, on to one that hasn't (each has at least one).
  const keys = keysByArea(s);
  const keyless = areasLeft.find((a) => keys[a] === 0);
  const moveOn =
    (keys[here]! > 0 && keyless !== undefined) || !areasLeft.includes(here)
      ? (keyless ?? areasLeft[0])
      : undefined;
  if (moveOn !== undefined && moveOn !== here) {
    const way = doorToward(s, here, moveOn);
    return way ? through(way) : null;
  }
  // The nearest piece left here, away from the bears if it can be.
  const pieces = left
    .filter((f) => areaOf(s, f) === here)
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos));
  const near = pieces.find((f) => clear(f, AWAY)) ?? pieces[0];
  if (!near) return null;
  if (distTo(near, s.pos) <= ST.reachCells) return { search: near.id };
  return s.path.length ? null : { walk: { x: near.x, y: near.y } };
}
