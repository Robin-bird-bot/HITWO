/**
 * The stations on a phone (60-phone-controls.md, section 8.2; mock-up
 * phone-station.png): Abandoned Ranger Station (`creepyStation`) and
 * Bountiful Ranger Station (`abandonedStation`).
 *
 * - Walking: the left stick, any way at the walking speed. Pushed all the
 *   way it's running, with its noise, as Shift is (Abandoned only).
 * - Looking: the right stick points the headlamp, and it stays where it
 *   was left. Until the look stick is first used the lamp points where the
 *   hiker walks (Claude's call), as it does with the keys.
 * - Search: next to furniture, a locker, a barrel or a door, SEARCH lights,
 *   and its word is what E does there: SEARCH, HIDE, GET OUT or OPEN. A tap
 *   on the thing works too (the game's own tap).
 *
 * Plain functions: what the sticks do to the game, and the button's word.
 */
import { BALANCE } from '../../../config/balance';
import {
  look,
  pressE,
  steer,
  walkTo,
  type CreepyState,
} from '../../../minigames/creepyStation/logic';
import { areaOf } from '../../../minigames/creepyStation/areas';
import {
  look as bountifulLook,
  nearest,
  steer as bountifulSteer,
  type AbandonedState,
} from '../../../minigames/abandonedStation/logic';
import { playing } from '../../../minigames/quick/turns';
import { distTo } from '../../../minigames/station/plan';
import type { PhoneScheme } from '../phone/scheme';

const ST = BALANCE.minigames.station;

/** Abandoned Ranger Station on a phone (words from 59-60-game-text.md). */
export const PHONE_CREEPY: PhoneScheme = {
  game: 'creepyStation',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', sub: 'ALL THE WAY: RUN' }],
  // E: search, hide, get out (the phone's OPEN too: the game's key handler).
  right: [
    { kind: 'button', id: 'search', label: 'SEARCH', key: 'e' },
    { kind: 'stick', id: 'look', label: 'LOOK' },
  ],
  onGame: [{ gesture: 'tap', does: 'use the furniture or door there' }],
};

/** Bountiful's hint on a phone (59-60-game-text.md, Phone hints). */
export const BOUNTIFUL_HINT = 'LOOK WITH THE RIGHT STICK · SEARCH EVERYTHING BEFORE TIME RUNS OUT';

/**
 * Bountiful Ranger Station on a phone (words from 59-60-game-text.md): as
 * Abandoned, without running (it has none).
 */
export const PHONE_BOUNTIFUL: PhoneScheme = {
  game: 'abandonedStation',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK' }],
  // E searches the nearest piece in reach.
  right: [
    { kind: 'button', id: 'search', label: 'SEARCH', key: 'e' },
    { kind: 'stick', id: 'look', label: 'LOOK' },
  ],
  onGame: [{ gesture: 'tap', does: 'walk there, or search the furniture there' }],
  hint: BOUNTIFUL_HINT,
};

/** A stick now (x and y from −1 to 1, `full` all the way). */
export interface StickNow {
  x: number;
  y: number;
  full: boolean;
}

/** An angle the look stick points, or null while it's in the middle. */
export const lookAngle = (v: { x: number; y: number }): number | null =>
  v.x || v.y ? Math.atan2(v.y, v.x) : null;

/**
 * The sticks this step, on a game whose state has `move` (held keys) and
 * `facing`: the walk stick steers (all the way runs, where the game runs),
 * and the look stick points the lamp. A walk stick let go stops the hiker
 * once; a stick never touched leaves the game as it is (a tap's walk goes on).
 */
export function sticksOn<S extends { move: { x: number; y: number } }>(
  s: S,
  walk: StickNow,
  lookStick: { x: number; y: number },
  fns: { steer(s: S, x: number, y: number, run: boolean): S; look(s: S, angle: number): S },
): S {
  let out = s;
  if (walk.x || walk.y || s.move.x || s.move.y) out = fns.steer(out, walk.x, walk.y, walk.full);
  const angle = lookAngle(lookStick);
  if (angle !== null) out = fns.look(out, angle);
  return out;
}

/** Abandoned Ranger Station's sticks this step. */
export const creepySticks = (s: CreepyState, walk: StickNow, lookStick: { x: number; y: number }) =>
  sticksOn(s, walk, lookStick, { steer, look });

/** The SEARCH button's word: what E (or the phone's OPEN) does here. */
export type StationWord = 'SEARCH' | 'HIDE' | 'GET OUT' | 'OPEN';

export interface StationButton {
  word: StationWord;
  /** Something to do here: the button lights. */
  lit: boolean;
  /** OPEN: the door (its index in the game's doors). */
  door?: number;
}

const IDLE: StationButton = { word: 'SEARCH', lit: false };

/**
 * Abandoned Ranger Station's button now: GET OUT while hiding; HIDE next to
 * a locker or barrel and SEARCH next to furniture not searched yet (the one
 * E picks, the nearest); OPEN next to a door to another area (Claude's call:
 * the stairs are walked into); else SEARCH, dark.
 */
export function creepyButton(s: CreepyState): StationButton {
  if (s.over || s.stage !== 'search' || !playing(s.turns) || s.searching) return IDLE;
  if (s.hidden !== null) return { word: 'GET OUT', lit: true };
  const near = s.plan.furniture
    .filter(
      (f) =>
        distTo(f, s.pos) <= ST.reachCells &&
        (f.kind === 'locker' || f.kind === 'barrel' || !s.searched.includes(f.id)),
    )
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];
  if (near)
    return {
      word: near.kind === 'locker' || near.kind === 'barrel' ? 'HIDE' : 'SEARCH',
      lit: true,
    };
  const area = areaOf(s, s.pos);
  const door = s.doors.findIndex(
    (d) =>
      d.kind === 'door' &&
      d.area === area &&
      Math.hypot(d.x + 0.5 - s.pos.x, d.y + 0.5 - s.pos.y) <= ST.reachCells,
  );
  return door >= 0 ? { word: 'OPEN', lit: true, door } : IDLE;
}

/** The button pressed on a phone: OPEN walks through the door; the rest is E. */
export function creepyPress(s: CreepyState): CreepyState {
  const b = creepyButton(s);
  if (b.word === 'OPEN' && b.door !== undefined) {
    const d = s.doors[b.door]!;
    return walkTo(s, { x: d.x, y: d.y });
  }
  return pressE(s);
}

/** Bountiful Ranger Station's sticks this step (it walks; it doesn't run). */
export const bountifulSticks = (
  s: AbandonedState,
  walk: StickNow,
  lookStick: { x: number; y: number },
) =>
  sticksOn(s, walk, lookStick, {
    steer: (st, x, y) => bountifulSteer(st, x, y),
    look: bountifulLook,
  });

/** Bountiful Ranger Station's button now: SEARCH, lit next to a piece not searched yet (what E searches). */
export function bountifulButton(s: AbandonedState): StationButton {
  if (s.over || !playing(s.turns) || s.searching || s.kicked !== null) return IDLE;
  return nearest(s) ? { word: 'SEARCH', lit: true } : IDLE;
}
