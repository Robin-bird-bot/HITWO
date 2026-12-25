/**
 * The stations on a phone: Abandoned Ranger Station (`creepyStation`) and
 * Bountiful Ranger Station (`abandonedStation`). MOVE: TAP · STICKS, TAP
 * first.
 *
 * TAP (64-touch-reworks.md, section 5; mock-up `phone-station-tap.png`):
 * the left strip has the hint only, the right one the LIGHT stick.
 * - A tap picks the thing nearest it within [1.5] cells (a piece of
 *   furniture, a door or stairs, the open back door), or else the floor
 *   (a wall: the free cell nearest it). The hiker walks there, and hides in
 *   or searches the piece on arrival (the logic's `walkTo` and `then`).
 * - A double tap runs there (Abandoned only; in Bountiful it walks).
 * - Searching, a tap elsewhere stops the search and walks; hiding, a tap
 *   only gets out.
 * - LIGHT points the headlamp; let go, it points where the hiker walks
 *   again (`aimed` cleared), and standing still it stays.
 *
 * STICKS (60-phone-controls.md, section 8.2; mock-up phone-station.png),
 * today's:
 * - Walking: the left stick, any way at the walking speed. Pushed all the
 *   way it's running, with its noise, as Shift is (Abandoned only).
 * - Looking: the right stick points the headlamp, and it stays where it
 *   was left. Until the look stick is first used the lamp points where the
 *   hiker walks (Claude's call), as it does with the keys.
 * - Search: next to furniture, a locker, a barrel or a door, SEARCH lights,
 *   and its word is what E does there: SEARCH, HIDE, GET OUT or OPEN. A tap
 *   on the thing works too (the game's own tap).
 *
 * Plain functions: what the sticks and taps do to the game, the button's
 * word and the hints.
 */
import { BALANCE } from '../../../config/balance';
import {
  doAct,
  exitOpen,
  look,
  steer,
  type CreepyAct,
  type CreepyState,
} from '../../../minigames/creepyStation/logic';
import { areaOf } from '../../../minigames/creepyStation/areas';
import {
  look as bountifulLook,
  nearest,
  steer as bountifulSteer,
  walkTo as bountifulWalkTo,
  type AbandonedState,
} from '../../../minigames/abandonedStation/logic';
import { playing } from '../../../minigames/quick/turns';
import { distTo } from '../../../minigames/station/plan';
import type { PhoneControl, PhoneScheme } from '../phone/scheme';

const ST = BALANCE.minigames.station;
const T = BALANCE.phone.touch.station;

type Pt = { x: number; y: number };

/** TAP's one stick, LIGHT (64-game-text.md, The strips): the headlamp; let go, it points ahead. */
const LIGHT: PhoneControl = {
  kind: 'stick',
  id: 'look',
  label: 'LIGHT',
  sub: 'LET GO: POINTS AHEAD',
  when: 'tap',
};

/** Abandoned Ranger Station on a phone (words from 59-60-game-text.md and 64-game-text.md). */
export const PHONE_CREEPY: PhoneScheme = {
  game: 'creepyStation',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', sub: 'ALL THE WAY: RUN', when: 'sticks' }],
  // E: search, hide, get out (the phone's OPEN too: the game's key handler).
  right: [
    { kind: 'button', id: 'search', label: 'SEARCH', key: 'e', when: 'sticks' },
    { kind: 'stick', id: 'look', label: 'LOOK', when: 'sticks' },
    LIGHT,
  ],
  onGame: [
    { gesture: 'tap', does: 'walk there, and search or hide in what’s there', when: 'tap' },
    { gesture: 'double tap', does: 'run there', when: 'tap' },
    { gesture: 'tap', does: 'use the furniture or door there', when: 'sticks' },
  ],
};

/**
 * Abandoned online, searching with only a small light (88-minigames-online.md,
 * section 3): no headlamp to point.
 */
export const PHONE_CREEPY_DARK: PhoneScheme = {
  ...PHONE_CREEPY,
  right: PHONE_CREEPY.right!.filter((c) => c.kind === 'button'),
};

/** Abandoned online, on the cameras: honey or a noise for the room they're looking at, and a camera that's out held right. */
export const PHONE_CAMERAS: PhoneScheme = {
  game: 'creepyStation',
  left: [
    { kind: 'button', id: 'honey', label: 'HONEY', key: 'h' },
    { kind: 'button', id: 'sound', label: 'SOUND', key: 's' },
  ],
  right: [{ kind: 'button', id: 'fix', label: 'FIX', key: 'e' }],
  onGame: [{ gesture: 'tap', does: 'look at that room, or the next area' }],
};

/** Bountiful's hint on a phone (59-60-game-text.md, Phone hints): STICKS's. */
export const BOUNTIFUL_HINT = 'LOOK WITH THE RIGHT STICK · SEARCH EVERYTHING BEFORE TIME RUNS OUT';

/** Bountiful's hint with TAP (64-game-text.md). */
export const BOUNTIFUL_TAP_HINT =
  'TAP WHERE TO GO · TAP SOMETHING TO SEARCH IT · SEARCH EVERYTHING BEFORE TIME RUNS OUT';

/**
 * Bountiful Ranger Station on a phone (words from 59-60-game-text.md and
 * 64-game-text.md): as Abandoned, without running (it has none).
 */
export const PHONE_BOUNTIFUL: PhoneScheme = {
  game: 'abandonedStation',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', when: 'sticks' }],
  // E searches the nearest piece in reach.
  right: [
    { kind: 'button', id: 'search', label: 'SEARCH', key: 'e', when: 'sticks' },
    { kind: 'stick', id: 'look', label: 'LOOK', when: 'sticks' },
    LIGHT,
  ],
  onGame: [
    { gesture: 'tap', does: 'walk there, and search what’s there', when: 'tap' },
    { gesture: 'tap', does: 'walk there, or search the furniture there', when: 'sticks' },
  ],
  hint: BOUNTIFUL_HINT,
  hints: { tap: BOUNTIFUL_TAP_HINT },
};

/**
 * Abandoned's hint on a phone (64-game-text.md): with TAP, `TAP TO GET OUT`
 * while hiding, `THE EXIT →` once the back door's open (as today), else
 * the keys and the taps. STICKS and a computer keep today's.
 */
export function creepyHint(
  s: Pick<CreepyState, 'hidden' | 'keysFound' | 'keysNeeded'>,
  tapPick: boolean,
): string {
  if (tapPick && s.hidden !== null) return 'TAP TO GET OUT';
  if (exitOpen(s)) return 'THE EXIT →';
  return tapPick
    ? `FIND ${s.keysNeeded} KEYS · TAP WHERE TO GO · TAP TWICE TO RUN · TAP A LOCKER OR BARREL TO HIDE`
    : `FIND ${s.keysNeeded} KEYS. IF A BEAR SEES YOU, HIDE IN A LOCKER OR BARREL. RUNNING IS LOUD.`;
}

// ── TAP (64-touch-reworks.md, section 5) ────────────────────────────────────

/** What a tap picks: a piece, a door or stairs (its index), the open back door, or the floor. */
export type StationTarget =
  | { what: 'piece'; id: number; cell: Pt }
  | { what: 'door'; door: number; cell: Pt }
  | { what: 'exit'; cell: Pt }
  | { what: 'floor'; cell: Pt };

/** How far a point is from a box of cells (0 inside it). */
const fromBox = (p: Pt, x: number, y: number, w: number, h: number) =>
  Math.hypot(Math.max(x - p.x, 0, p.x - (x + w)), Math.max(y - p.y, 0, p.y - (y + h)));

/** The nearest of the things within `reach` of a point, or null. */
function nearestThing(
  p: Pt,
  things: readonly { box: [number, number, number, number]; target: StationTarget }[],
  reach: number,
): StationTarget | null {
  let best: StationTarget | null = null;
  let gap = Infinity;
  for (const t of things) {
    const d = fromBox(p, ...t.box);
    if (d <= reach && d < gap) {
      best = t.target;
      gap = d;
    }
  }
  return best;
}

const pieceThings = (furniture: readonly { id: number; x: number; y: number; w: number }[]) =>
  furniture.map((f) => ({
    box: [f.x, f.y, f.w, 1] as [number, number, number, number],
    target: { what: 'piece' as const, id: f.id, cell: { x: f.x, y: f.y } },
  }));

/**
 * What a tap at `p` (cells, as the scene shows them) picks in Abandoned:
 * the nearest thing within [1.5] cells in the hiker's area (a locker or
 * barrel, furniture not searched yet, a door or stairs, the open back
 * door), else the floor cell. Off the area: nothing.
 */
export function creepyTarget(s: CreepyState, p: Pt, reach: number = T.pick): StationTarget | null {
  const area = areaOf(s, s.pos);
  const x0 = area * ST.cols;
  if (p.x < x0 || p.x >= x0 + ST.cols || p.y < 0 || p.y >= ST.rows) return null;
  const pieces = s.plan.furniture.filter(
    (f) =>
      areaOf(s, f) === area &&
      (f.kind === 'locker' || f.kind === 'barrel' || !s.searched.includes(f.id)),
  );
  const doors = s.doors.flatMap((d, door) =>
    d.area === area
      ? [
          {
            box: [d.x, d.y, 1, 1] as [number, number, number, number],
            target: { what: 'door' as const, door, cell: { x: d.x, y: d.y } },
          },
        ]
      : [],
  );
  const back = s.plan.backDoor;
  const exit =
    back && exitOpen(s) && areaOf(s, back) === area
      ? [
          {
            box: [back.x, back.y, 1, 1] as [number, number, number, number],
            target: { what: 'exit' as const, cell: { x: back.x, y: back.y } },
          },
        ]
      : [];
  return (
    nearestThing(p, [...pieceThings(pieces), ...doors, ...exit], reach) ?? {
      what: 'floor',
      cell: { x: Math.floor(p.x), y: Math.floor(p.y) },
    }
  );
}

/**
 * A tap (or, `run`, a double tap) at `p` in Abandoned: walk or run to what
 * it picks, and hide or search there (`walkTo`). While hiding, any tap gets
 * out; a double tap on the piece they're hiding in leaves them in it (its
 * first tap was the one that hid them).
 */
export function creepyTap(s: CreepyState, p: Pt, run = false): CreepyState {
  const a = creepyTapAct(s, p, run);
  return a ? doAct(s, a) : s;
}

/** What that tap does, or null. */
export function creepyTapAct(s: CreepyState, p: Pt, run = false): CreepyAct | null {
  const t = creepyTarget(s, p);
  if (s.hidden !== null) return run && t?.what === 'piece' && t.id === s.hidden ? null : 'unhide';
  return t ? { walk: t.cell, run } : null;
}

/**
 * What a tap at `p` (cells) picks in Bountiful: the nearest piece not
 * searched yet within [1.5] cells, else the floor cell. Off the station:
 * nothing.
 */
export function bountifulTarget(
  s: AbandonedState,
  p: Pt,
  reach: number = T.pick,
): StationTarget | null {
  if (p.x < 0 || p.x >= s.plan.cols || p.y < 0 || p.y >= s.plan.rows) return null;
  const pieces = s.plan.furniture.filter((f) => !s.searched.includes(f.id));
  return (
    nearestThing(p, pieceThings(pieces), reach) ?? {
      what: 'floor',
      cell: { x: Math.floor(p.x), y: Math.floor(p.y) },
    }
  );
}

/** A tap at `p` in Bountiful: walk to what it picks, and search it there (`walkTo`). */
export function bountifulTap(s: AbandonedState, p: Pt): AbandonedState {
  const t = bountifulTarget(s, p);
  return t ? bountifulWalkTo(s, t.cell) : s;
}

/**
 * TAP's LIGHT stick this step: pushed, the headlamp points its way (as LOOK
 * does); let go, it points where the hiker walks again (`aimed` cleared),
 * and standing still it stays where it last pointed.
 */
export function tapLight<S extends { aimed: boolean }>(
  s: S,
  lightStick: Pt,
  lookFn: (s: S, angle: number) => S,
): S {
  const angle = lookAngle(lightStick);
  if (angle !== null) return lookFn(s, angle);
  return s.aimed ? { ...s, aimed: false } : s;
}

/** Abandoned's LIGHT this step. */
export const creepyLight = (s: CreepyState, lightStick: Pt) => tapLight(s, lightStick, look);

/** Bountiful's LIGHT this step. */
export const bountifulLight = (s: AbandonedState, lightStick: Pt) =>
  tapLight(s, lightStick, bountifulLook);

/**
 * Where a walk is headed, for the screen (64, section 5): the piece (it
 * blinks [2] times a second), or a floor cell (a small ring) and how far
 * the hiker still is from it; null when not walking to either (or to a
 * door).
 */
export function walkTarget(
  s: Pick<CreepyState, 'path' | 'pos'> & { then: { id: number } | null; toDoor?: number | null },
): { piece: number } | { floor: Pt; left: number } | null {
  if (!s.path.length) return null;
  if (s.then) return { piece: s.then.id };
  if (s.toDoor !== undefined && s.toDoor !== null) return null;
  const end = s.path.at(-1)!;
  return { floor: end, left: Math.hypot(end.x + 0.5 - s.pos.x, end.y + 0.5 - s.pos.y) };
}

/** The floor ring's opacity: full until the last [2] cells, then fading to nothing on arrival. */
export const ringOpacity = (left: number): number =>
  Math.max(0, Math.min(1, left / T.ringFadeCells));

/** Whether the target piece's outline shows now: it blinks [2] times a second (steady under reduced motion). */
export const blinkOn = (time: number, reduced: boolean): boolean =>
  reduced || Math.floor(time * T.blinkHz * 2) % 2 === 0;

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
export const creepyPress = (s: CreepyState): CreepyState => doAct(s, creepyPressAct(s));

/** What that press does. */
export function creepyPressAct(s: CreepyState): CreepyAct {
  const b = creepyButton(s);
  if (b.word === 'OPEN' && b.door !== undefined) {
    const d = s.doors[b.door]!;
    return { walk: { x: d.x, y: d.y } };
  }
  return 'press';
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
